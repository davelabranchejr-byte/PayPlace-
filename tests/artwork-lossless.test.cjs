const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname,'..');
const rows = JSON.parse(fs.readFileSync(path.join(root,'docs/ARTWORK_LOSSLESS_MANIFEST.json'),'utf8'));
const lighter = JSON.parse(fs.readFileSync(path.join(root,'docs/ARTWORK_HIGH_QUALITY_STATIC_MANIFEST.json'),'utf8'));
const broader = JSON.parse(fs.readFileSync(path.join(root,'docs/ARTWORK_ALL_ELIGIBLE_QUALITY_MANIFEST.json'),'utf8'));
const jpeg = JSON.parse(fs.readFileSync(path.join(root,'docs/ARTWORK_JPEG_FALLBACK_MANIFEST.json'),'utf8'));
test('the optimized static artwork preserves the baseline and approved high-quality copies without duplicate PNGs', () => {
  assert.equal(lighter.length,38);
  assert.equal(new Set(lighter.map(r=>r.asset)).size,38);
  assert.ok(rows.length >= 100);
  const seen=new Set();
  for(const row of rows){
    assert.equal(row.status,'verified');
    assert.ok(row.new < row.baseline);
    assert.ok(row.dimensions.every(v=>Number.isInteger(v)&&v>0));
    assert.ok(!seen.has(row.asset));seen.add(row.asset);
    assert.ok(!fs.existsSync(path.join(root,row.path)));
    const fallback = jpeg.find(r=>r.original_asset===row.asset);
    const bytes=fs.readFileSync(path.join(root,fallback?.asset ?? row.asset));
    if(fallback){
      assert.equal(fallback.original_sha256,row.encoded_sha256);
      assert.equal(fallback.original_bytes,row.new);
      assert.deepEqual(fallback.dimensions,row.dimensions);
      assert.equal(bytes.length,fallback.shipped_bytes);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),fallback.shipped_sha256);
      assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
      assert(!fs.existsSync(path.join(root,row.asset)));
      continue;
    }
    const originalCopy=lighter.find(r=>r.asset===row.asset);
    const newCopy=broader.find(r=>r.original_asset===row.asset);
    const copy=originalCopy ?? (newCopy && {...newCopy, original_lossless_sha256:newCopy.original_sha256, original_lossless_bytes:newCopy.original_bytes});
    if(copy){
      assert.equal(copy.original_lossless_sha256,row.encoded_sha256);
      assert.equal(copy.original_lossless_bytes,row.new);
      assert.deepEqual(copy.dimensions,row.dimensions);
      assert(copy.shipped_bytes<=copy.original_lossless_bytes);
      if(copy.quality!==null){assert([96,98,100].includes(copy.quality));assert(copy.psnr_db>=32);}
      else assert.equal(copy.shipped_sha256,row.encoded_sha256);
    }
    assert.equal(bytes.length,copy?.shipped_bytes ?? row.new);
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),copy?.shipped_sha256 ?? row.encoded_sha256);
    assert.match(row.rgba_sha256,/^[a-f0-9]{64}$/);
  }
  for(const copy of lighter) assert(seen.has(copy.asset),`Unrecognized image: ${copy.asset}`);
});

test('the additional artwork copies retain dimensions, validated alpha, and source provenance', () => {
  assert.equal(broader.length,51);
  assert.equal(new Set(broader.map(r=>r.asset)).size,broader.length);
  for (const row of broader) {
    const bytes=fs.readFileSync(path.join(root,row.asset));
    assert.equal(bytes.length,row.shipped_bytes);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.shipped_sha256);
    assert.match(row.original_sha256,/^[a-f0-9]{64}$/);
    assert.ok(row.dimensions.every(v=>Number.isInteger(v)&&v>0));
    assert.ok(row.shipped_bytes<=row.original_bytes*0.90);
    assert.ok([96,98,100].includes(row.quality));
    assert.ok(row.psnr_db>=32);
    if(row.mode==='RGBA') assert.equal(row.alpha_exact,true);
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    if(row.original_asset!==row.asset) assert.ok(!fs.existsSync(path.join(root,row.original_asset)));
  }
});

test('full-resolution panoramic JPEG fallbacks preserve color detail and provenance',()=>{
 assert.equal(jpeg.length,10);
 assert.equal(new Set(jpeg.map(r=>r.asset)).size,10);
 for(const r of jpeg){
  const bytes=fs.readFileSync(path.join(root,r.asset));
  assert.ok(r.psnr_db>=36); assert.equal(r.chroma_subsampling,'4:4:4'); assert.equal(r.quality,96);
  assert.equal(bytes.length,r.shipped_bytes); assert.ok(r.shipped_bytes<r.original_bytes*0.9);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),r.shipped_sha256);
 }
});
