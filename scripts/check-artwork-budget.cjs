/* Distribution art guard: newly referenced >1 MB artwork needs a documented review. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname,'..');
const limit = 1_000_000;
const manifestPath = path.join(root,'docs/ARTWORK_SIZE_EXCEPTIONS.json');
function referencedArtwork() {
  const files=[];
  function walk(dir) {
    for(const item of fs.readdirSync(dir,{withFileTypes:true})){
      const p=path.join(dir,item.name);
      if(item.isDirectory()) walk(p);
      else if(/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(item.name)) files.push(p);
    }
  }
  walk(path.join(root,'src'));
  for(const filename of ['App.js','PayPlaceFinal.js','index.js']) files.push(path.join(root,filename));
  const refs=new Set();
  for(const filename of files){
    const source=fs.readFileSync(filename,'utf8');
    for(const match of source.matchAll(/(?:require\s*\(\s*|from\s+)[\"']([^\"']*assets\/[^\"']+\.(?:png|jpe?g|webp))[\"']/gi)){
      const absolute=path.resolve(path.dirname(filename),match[1]);
      if(absolute.startsWith(path.join(root,'assets')+path.sep) && fs.existsSync(absolute))refs.add(path.relative(root,absolute));
    }
  }
  return [...refs].sort();
}
function oversizedArtwork() {
  return referencedArtwork().filter(p=>fs.statSync(path.join(root,p)).size>limit).map(asset=>{
    const bytes=fs.readFileSync(path.join(root,asset));
    return {asset,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
  });
}
if(require.main===module){
  const reviewed=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  const failures=oversizedArtwork().filter(row=>!reviewed.some(r=>r.asset===row.asset&&r.sha256===row.sha256&&r.bytes===row.bytes&&typeof r.reason==='string'&&r.reason.length>10));
  if(failures.length){
    console.error('New or changed >1 MB artwork needs optimization/visual review. Preserve the master and document an exception only when quality requires it:',failures);
    process.exitCode=1;
  }else console.log('Artwork size policy passed: all referenced files above 1 MB have a reviewed exception.');
}
module.exports={oversizedArtwork,referencedArtwork};
