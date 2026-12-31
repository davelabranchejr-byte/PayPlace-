// Vision returns text observations rather than ML Kit's newline-delimited
// string. Recover approximate visual reading order without inventing text.
export function visionBillText(observations) {
  if (!Array.isArray(observations)) throw Error('Billiam could not read that image.');
  const fragments = observations.filter(item => typeof item?.text === 'string' && item.text.trim() &&
    [item.x,item.y,item.width,item.height].every(Number.isFinite) &&
    item.x >= 0 && item.y >= 0 && item.width > 0 && item.height > 0
  ).map(item => ({...item,text:item.text.trim().replace(/[\r\n]+/g,' '),center:item.y+item.height/2}));
  // Fixed row anchor avoids accidentally merging a chain of nearby rows.
  fragments.sort((a,b) => a.center-b.center || a.x-b.x);
  const rows = [];
  for (const fragment of fragments) {
    const row = rows.at(-1);
    if (row && Math.abs(fragment.center-row.anchor.center) <= Math.min(fragment.height,row.anchor.height)*0.35) {
      row.fragments.push(fragment);
    } else {
      rows.push({anchor:fragment,fragments:[fragment]});
    }
  }
  // A row containing fragments from two columns may be ambiguous. The
  // existing parser recognizes explicit labels and excludes ambiguous
  // values. Keep the original fragment boundaries as spaces, not digits.
  const text = rows.map(row => {
    const fragments=row.fragments.sort((a,b)=>a.x-b.x);
    return fragments.map((item,index)=>{
      const previous=fragments[index-1];
      // A visibly separate statement-table heading/label on the right of
      // a mailing block must not become part of the provider name or address.
      const separate=previous && item.x>=.40 && item.x-previous.x-previous.width>=.025 &&
        /^(?:account summary$|account (?:number|no\.?)\s*[-–—]\s*customer (?:id|number)|(?:total )?charges due (?:by|after)\b|current charges\b|previous balance\b|penalties\b|payments received\b|bill date\b|statement number\b)/i.test(item.text);
      return (index ? separate ? '  ' : ' ' : '')+item.text;
    }).join('');
  }).join('\n');
  if (text.length > 50000) throw Error('This bill has too much text. Import a shorter document.');
  return {text};
}

export async function readVisionBillImage(uri,getNativeModule) {
  let module;
  try { module = getNativeModule('PayPlaceBillOCR'); }
  catch { throw Error('Bill reading requires the latest native PayPlace build.'); }
  if (typeof module?.recognize !== 'function') throw Error('Bill reading requires the latest native PayPlace build.');
  return visionBillText(await module.recognize(uri));
}
