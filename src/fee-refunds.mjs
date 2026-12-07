// All currency calculations use integer cents. No network or money movement.
export const FEE_TYPES = ['Overdraft','NSF','Maintenance','Late payment','ATM','Other bank fee'];
export const ROUTES = ['Secure message','Email','Letter','Call script'];
export const REQUEST_TEMPLATES = [
  {id:'general', label:'General refund', title:'Fee refund request',
    request:'I’m asking for a courtesy refund of the selected fees.'},
  {id:'overdraft', label:'Overdraft or returned payment', title:'Overdraft or returned-payment fee review',
    request:'Could you review the overdraft or returned-payment fees listed below and consider reversing them? I’d also appreciate information about alerts or settings that could help me avoid these fees in the future.'},
  {id:'late', label:'Late-payment fee', title:'Late-payment fee waiver request',
    request:'Could you consider a courtesy waiver of the listed late-payment fees? Please let me know whether a different due date or a payment reminder is available.'},
  {id:'service', label:'Monthly account fee', title:'Monthly account fee review',
    request:'Could you consider reversing the listed monthly account fees and explain how to avoid them going forward? If there’s a no-fee option, I’d like to know how it compares before making any changes.'},
  {id:'atm', label:'ATM fee', title:'ATM fee reimbursement request',
    request:'Could you review the ATM fees listed below and let me know if any qualify for reimbursement? I’d also appreciate help finding in-network options.'},
  {id:'unexpected', label:'Unexpected or possible duplicate fee', title:'Request to review an unexpected fee',
    request:'Could you explain why each listed fee was charged and check whether any was duplicated or applied in error? If your review finds an error, please correct the charge and confirm what changed.'},
  {id:'hardship', label:'Financial hardship', title:'Request for fee relief',
    request:'I’m asking for a fee review because the charges are making it harder to catch up. If a full reversal isn’t possible, could you consider partial relief or tell me what support options are available?'},
];
export const dollars = cents => '$'+(cents/100).toFixed(2);
export const mask = value => String(value ?? '').replace(/(?:\d[ -]?){5,}\d?/g,'[redacted]').trim();
export const safeShareText = value => String(value ?? '').replace(/\b\d{4}-\d{2}-\d{2}\b|\$\d+(?:,\d{3})*(?:\.\d{2})?|(?:\d[ -]?){5,}\d?/g,part=>/^\d{4}-\d{2}-\d{2}$/.test(part)||part.startsWith('$')?part:'[redacted]');
export const lastFour = value => /^\d{4}$/.test(String(value)) ? String(value) : '';
export function dateKey(value = new Date()) {
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-') : '';
}
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value+'T12:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===value;
}
export function parseCents(value) {
  const s=String(value).trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(s)) return null;
  const cents=Math.round(Number(s)*100);
  return cents>0 ? cents : null;
}
export function addDays(date,days) {
  if (!validDate(date)) return '';
  const d=new Date(date+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function feeType(t) {
  const s=[t.bankDetail,t.merchant,t.category].join(' ').toLowerCase();
  if (/refund|reversal|waiv|credit|reimburse/.test(s)) return null;
  if (/\boverdraft\b|overdraft_fee/.test(s)) return 'Overdraft';
  if (/\bnsf\b|non.sufficient funds|insufficient funds/.test(s)) return 'NSF';
  if (/maintenance fee|monthly service fee|monthly maintenance/.test(s)) return 'Maintenance';
  if (/late (payment )?fee/.test(s)) return 'Late payment';
  if (/atm fee/.test(s)) return 'ATM';
  if (t.bankCategory==='BANK_FEES' || /\bbank fee\b/.test(s)) return 'Other bank fee';
  return null;
}
export function detectedFees(finance={},sample=false) {
  if (!sample && finance.bankActivity?.source==='demo') return [];
  const rows=finance.categorization?.transactions || [];
  return rows.filter(t=>t&&!t.pending&&!t.transfer&&Number.isSafeInteger(t.amountCents)&&t.amountCents>0&&validDate(t.date)&&feeType(t))
    .map(t=>({id:'tx:'+t.id,accountId:t.accountId,date:t.date,type:feeType(t),cents:t.amountCents}));
}
export function summarizeFees(rows=[]) {
  const unique=new Map();
  for(const f of rows) if(f?.id&&validDate(f.date)&&Number.isSafeInteger(f.cents)&&f.cents>0&&!unique.has(f.id)) unique.set(f.id,f);
  const fees=[...unique.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const groups={};
  for(const f of fees){const m=f.date.slice(0,7);if(!groups[m])groups[m]={month:m,count:0,cents:0,fees:[]};groups[m].count++;groups[m].cents+=f.cents;groups[m].fees.push(f);}
  const months=Object.values(groups);
  const heaviest=[...months].sort((a,b)=>b.cents-a.cents||b.count-a.count||a.month.localeCompare(b.month))[0];
  return {fees,months,heaviest,count:fees.length,cents:fees.reduce((n,f)=>n+f.cents,0),start:fees[0]?.date||'',end:fees[fees.length-1]?.date||''};
}
export function requestText({bank,accountType,last4,name,route,hardship,fees,template}) {
  const x=summarizeFees(fees);
  if(!x.count) return '';
  const scenario=REQUEST_TEMPLATES.find(t=>t.id===template)||REQUEST_TEMPLATES[0];
  const account=mask(accountType)||'account', suffix=lastFour(last4)?' ending in '+lastFour(last4):'';
  const equal=x.fees.every(f=>f.cents===x.fees[0].cents);
  const count=x.count===1?'1 fee':x.count+' fees';
  const itemized=x.months.map(m=>m.month+' — '+m.count+(m.count===1?' fee, ':' fees, ')+dollars(m.cents)+'\n'+m.fees.map(f=>f.date+' | '+mask(f.type)+' | '+dollars(f.cents)).join('\n')).join('\n\n');
  const subject=scenario.title+' — '+account+suffix;
  const period=x.start===x.end?'On '+x.start:'Between '+x.start+' and '+x.end;
  const intro=period+', my '+account+suffix+' was charged '+count+(equal&&x.count>1?' of '+dollars(x.fees[0].cents)+' each':'')+', totaling '+dollars(x.cents)+'.';
  const pattern=scenario.id==='general'&&x.months.length>1?'The largest monthly total was '+dollars(x.heaviest.cents)+' in '+x.heaviest.month+'.':'';
  const context=mask(hardship);
  const greeting='Hello '+(mask(bank)||'bank or credit union')+' team,';
  const signature=mask(name)||'[Your name]';
  const list=['Itemized fees ('+count+' = '+dollars(x.cents)+')',itemized];
  const main=[intro,pattern,scenario.request,context];
  if(route==='Call script') return ['Hello, I’m calling to ask you to review fees on my account.',...main,'May I have a reference number and an estimated review date?','Thank you.',...list].filter(Boolean).join('\n\n');
  if(route==='Secure message') return [greeting,...main,'Could you reply here with the result? Thank you.\n'+signature,...list].filter(Boolean).join('\n\n');
  if(route==='Letter') return [greeting,'Re: '+subject,...main,'Please confirm the outcome in writing.','Thank you for your consideration,\n'+signature,...list].filter(Boolean).join('\n\n');
  return ['Subject: '+subject,greeting,...main,'Please reply with the outcome and let me know if you need anything else.','Thank you,\n'+signature,...list].filter(Boolean).join('\n\n');
}
export function followupText(req) {
  return 'Hello, I’m following up on my refund request sent on '+req.sentDate+' regarding '+req.count+' fees totaling '+dollars(req.cents)+' on my '+(mask(req.accountType)||'account')+(lastFour(req.last4)?' ending in '+req.last4:'')+'. I’d appreciate an update on the review and any remaining refund. Thank you.';
}
export function reminderDue(req,today=dateKey()) {
  if(!req.reminders||!['Submitted','Under review','Partially refunded'].includes(req.status))return '';
  return [30,14].find(n=>today>=addDays(req.sentDate,n)&&!(req.followed||[]).includes(n)&&!(n===14&&(req.followed||[]).includes(30)))||'';
}
export function matchingCredits(req,finance={},sample=false) {
  if(!req.accountId||(!sample&&finance.bankActivity?.source==='demo'))return [];
  return (finance.categorization?.transactions||[]).filter(t=>t.accountId===req.accountId&&!t.pending&&!t.transfer&&t.amountCents<0&&t.date>=req.sentDate&&/fee|overdraft|nsf/i.test(t.merchant+' '+t.bankDetail)&&/refund|reversal|waiv|credit|reimburse/i.test(t.merchant+' '+t.bankDetail));
}
