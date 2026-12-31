// OCR is a suggestion, never permission to save or pay a bill.
export function billDate(value = '') {
  let parts;
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) parts = text.split('-').map(Number);
  else {
    const us = text.match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/);
    const named = text.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
    if (us) parts = [+us[4], +us[1], +us[3]];
    else if (named) {
      const month = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(named[1].slice(0,3).toLowerCase()) + 1;
      if (month) parts = [+named[3], month, +named[2]];
    }
  }
  if (!parts) return '';
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 2000 || year > 2199 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

function money(value) {
  const text = String(value ?? '').trim().replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return '';
  const amount = Number(text.replaceAll(',',''));
  return amount > 0 && amount <= 10000000 ? amount.toFixed(2) : '';
}

// Utility statements often place their return address beside the account table.
const tableLabel = /^(?:account (?:number|no\.?)\s*[-–—]\s*customer (?:id|number)|(?:total )?charges due (?:by|after)\b|current charges\b|previous balance\b|penalties\b|payments received(?: since last bill)?\b|amount due\b|bill date\b|statement number\b)/i;
export function billStatementLines(raw) {
  return String(raw ?? '').slice(0,50000)
    .replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F]/g, '')
    .split('\n').flatMap(row => {
      // Split clearly labeled right-hand cells from unrelated left-hand cells
      // when PDF extraction retains tabs/column spacing. Do not split values.
      const cells = row.split(/\t+| {2,}/).map(part=>part.trim()).filter(Boolean);
      const boundary = cells.findIndex((part,index)=>index>0 && tableLabel.test(part));
      if (boundary < 0 || tableLabel.test(cells[0])) return [row.trim()];
      const left=cells.slice(0,boundary).join(' ');
      // Never promote "minimum payment", "past due", etc. to the total due.
      if (!/^(?:p\.?\s*o\.?\s+box\s+\d|\d+\s+.+\b(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd)\b|[\p{L} .'-]+,\s*[A-Z]{2}\s+\d{5}|customer service\b|(?:https?:\/\/|www\.)|[\w.+-]+@[\w.-]+\.[a-z]{2,})/iu.test(left)) return [row.trim()];
      return [left,cells.slice(boundary).join(' ')];
    }).map(line=>line.trim()).filter(Boolean);
}
function readTimedCharge(line,next) {
  // An explicitly labeled before-deadline total is not the penalty-inclusive
  // "after 5 PM" amount. Only accept a complete date, and an explicit amount.
  const label=line.match(/^(?:(total)\s+)?charges due by\s+(?:(?:[1-9]|1[0-2])(?::[0-5]\d)?\s*[ap]\.?m\.?\s*(?:on\s*)?)?:?\s*/i);
  if(!label)return null;
  const tail=line.slice(label[0].length).trim();
  const dateAndAmount=tail.match(/^(\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{2}-\d{2})(?:\s+(.*))?$/);
  const due=billDate(dateAndAmount?.[1] || (!tail ? next : ''));
  if(!due)return null;
  return {due,amount:label[1] && dateAndAmount ? money(dateAndAmount[2] === '$' ? '$'+(next || '') : dateAndAmount[2] || (/^\$?\s*\d[\d,]*\.\d{2}$/.test(next || '')?next:'')) : ''};
}

function readAccountLast4(line, next) {
  // A two-part account/customer-ID row contains two different identifiers.
  // Retain only the suffix of the explicitly first (account) field.
  const combined=line.match(/^account (?:number|no\.?)\s*[-–—]\s*customer (?:id|number)\s*:?\s*(.*)$/i);
  if(combined){
    const pair=(combined[1] || next || '').match(/^(\d{4,30})\s*[-–—]\s*(\d{3,30})$/);
    return pair ? pair[1].slice(-4) : '';
  }
  const label = line.match(/^(?:(?:customer|billing|service)\s+)?(?:account|acct\.?)\s*(?:(?:number|no\.?)(?=\s|:|#|$)|#)?\s*/i);
  if (!label || !/^(?:account|acct)(?=[.\s:#]|$)/i.test(line.replace(/^(?:customer|billing|service)\s+/i,''))) return '';
  let tail = line.slice(label[0].length).trim();
  const separated = /^[:#]/.test(tail);
  tail = tail.replace(/^[:#]\s*/, '');
  const explicit = separated || /(?:number|no\.?|#)\s*$/i.test(label[0]);
  if (!tail && explicit) tail = next || '';
  const masked = tail.match(/^(?:ending(?:\s+in)?\s*[:#]?\s*|(?:[*xX•●▪][\s-]*){2,})(\d{4})$/i);
  if (masked) return masked[1];
  // Never infer an account from an unlabeled string, date, or invoice number.
  if (/^(?:\d{1,2}-\d{1,2}-\d{4}|\d{4}-\d{1,2}-\d{1,2})$/.test(tail.replace(/\s*-\s*/g, '-'))) return '';
  if (!explicit || !/^\d(?:[ -]?\d){3,29}$/.test(tail)) return '';
  return tail.replace(/[ -]/g, '').slice(-4);
}

function cleanBillName(value) {
  const name = String(value || '').trim().replace(/\s+/g, ' ').replace(/\s+ACCOUNT SUMMARY$/i,'');
  return name.length >= 3 && name.length <= 100
    && /^[\p{L}\p{N}][\p{L}\p{N} &'’.,()–-]*$/u.test(name)
    && /\p{L}/u.test(name)
    && !/^(?:\d+\s|(?:p\.?\s*o\.?\s+)?box\s+\d|https?\b|www\.|bill to\b|sold to\b|invoice\b|statement\b|account\b|customer\b|payment\b|due\b|total\b|amount\b|balance\b|pay by\b|service address\b|billing address\b|remit to\b|past due\b|minimum\b|thank you\b)/i.test(name)
    ? name : '';
}

export function parseBillText(raw) {
  const lines = billStatementLines(raw);
  const amounts = [], dates = [], accounts = new Set();
  const amountLabel = /^(total (?:amount )?(?:now )?due|amount (?:now )?due|balance due|current (?:amount|balance) due)\b\s*(?::|[–—-](?=\s))?\s*/i;
  const dateLabel = /^(?:payment due date|due date|payment due(?: on)?|due on|pay(?:ment)? by|due by)\b\s*(?::|[–—-](?=\s))?\s*/i;
  const names = new Map();
  lines.forEach((line, index) => {
    const timed=readTimedCharge(line,lines[index+1]);
    if(timed){dates.push(timed.due);if(timed.amount)amounts.push({value:timed.amount,rank:0});}
    // Separate explicit adjacent labels in the same OCR row, not arbitrary numbers.
    const firstLabel = line.match(amountLabel) || line.match(dateLabel);
    const splitLabels = /\s+(?=(?:payment due date|due date|payment due(?: on)?|due on|pay(?:ment)? by|due by|total (?:amount )?(?:now )?due|amount (?:now )?due|balance due|current (?:amount|balance) due)\b\s*(?::|[–—-](?=\s))?\s*(?=[$\dA-Za-z]))/gi;
    const fields = firstLabel && line.slice(firstLabel[0].length).replace(splitLabels, '\n').split('\n');
    if (fields) {
      if (fields.length > 1) {
        const leading = fields[0].trim();
        const validLeading = amountLabel.test(firstLabel[0])
          ? money(leading.replace(/\s+USD$/i, ''))
          : billDate(leading);
        if (!validLeading) fields.splice(0, fields.length, line.slice(firstLabel[0].length));
      }
      fields[0] = firstLabel[0] + fields[0];
    }
    const vendor = line.match(/^(?:bill from|vendor(?: name)?|company(?: name)?|biller(?: name)?|service provider|payee|issued by)\s*:\s*(.*)$/i);
    const named = vendor && cleanBillName(vendor[1] || lines[index + 1]);
    if (named) names.set(named.toLowerCase(), named);
    for (const field of fields || []) {
      const fallback = fields.length === 1 ? lines[index + 1] : '';
      const amount = field.match(amountLabel);
      if (amount) {
        const suffix = field.slice(amount[0].length).trim();
        const token = suffix === '$' ? '$' + (fallback || '') : suffix || fallback;
        const value = money(token?.replace(/\s+USD$/i, ''));
        if (value) amounts.push({value, rank: /^total/i.test(amount[1]) ? 0 : 1});
      }
      const due = field.match(dateLabel);
      if (due) {
        const value = billDate(field.slice(due[0].length).trim() || fallback);
        if (value) dates.push(value);
      }
    }
    const last4 = readAccountLast4(line, lines[index + 1]);
    if (last4) accounts.add(last4);
  });
  const accountNumberLast4 = accounts.size === 1 ? [...accounts][0] : '';
  const header = lines.slice(0, 4);
  const streetAddress = /^(?:\d+\s+.+\b(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|court|ct|way|place|pl|highway|hwy|parkway|pkwy|circle|cir|terrace|ter|trail|trl)\b|p\.?\s*o\.?\s+box\s+\d+)/i;
  const recipient = /^(?:bill to|sold to|customer name|recipient)\s*:?$/i;
  const companyCue = /\b(?:electric|utility|utilities|power|water|energy|wireless|telecom|internet|communications|bank|credit union|mortgage|insurance|inc|llc|corp|company|services)\b/i;
  const name = names.size === 1 ? [...names.values()][0] : names.size > 1 ? '' :
    header.map((line, index) => {
      const candidate = cleanBillName(line);
      if (!candidate || (index > 0 && recipient.test(lines[index - 1]))) return '';
      // In an unlabeled mailing block, prefer a blank to saving a recipient’s name.
      if (header.some(value => streetAddress.test(value)) && !companyCue.test(candidate)) return '';
      return candidate;
    }).find(Boolean) || '';
  const rank = Math.min(...amounts.map(item => item.rank));
  const uniqueAmounts = [...new Set(amounts.filter(item => item.rank === rank).map(item => item.value))];
  const uniqueDates = [...new Set(dates)];
  return {name, amount: uniqueAmounts.length === 1 ? uniqueAmounts[0] : '', due: uniqueDates.length === 1 ? uniqueDates[0] : '', accountNumberLast4, notes:''};
}

export function reviewedScannedBill(draft) {
  const name = String(draft.name || '').trim().slice(0,100);
  const amount = money(draft.amount);
  const due = billDate(draft.due);
  if (!name || !amount || !due) throw new Error('Check the bill name, a positive amount, and a full due date (YYYY-MM-DD).');
  const last4 = String(draft.accountNumberLast4 || '').trim();
  if (last4 && !/^\d{4}$/.test(last4)) throw new Error('Enter exactly four account digits, or leave that field empty.');
  return {name, amount, due, dueDate:due, accountNumberLast4:last4, notes:String(draft.notes || '').slice(0,1000), paymentMethod:'Manual', source:'Billiam photo scan', confidence:'Reviewed by you'};
}

export function duplicateScannedBill(candidate, bills = []) {
  const key = value => String(value || '').trim().toLowerCase().replace(/\s+/g,' ');
  return bills.some(bill => key(bill.name) === key(candidate.name) && money(bill.amount) === money(candidate.amount) && billDate(bill.dueDate || bill.due) === billDate(candidate.due));
}
