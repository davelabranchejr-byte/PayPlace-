const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const test = require("node:test");
const crypto = require("node:crypto");
const root = path.join(__dirname, "..");
const baseline = JSON.parse(fs.readFileSync(path.join(root, "docs/PEARL_ASSET_LOSSLESS_MANIFEST.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "docs/PEARL_ASSET_HIGH_QUALITY_MANIFEST.json"), "utf8"));
const scene = fs.readFileSync(path.join(root,"src/CalmGardenScene.js"),"utf8");

test("all 80 Calm Garden illustrations remain unique, local static image requires", () => {
  const matches = [...scene.matchAll(/"([a-z]+-\d{2})": require\("\.\.\/(assets\/characters\/[a-z]+-pearl-\d{2}\.(?:webp|png))"\)/g)];
  assert.equal(matches.length,80);
  assert.equal(new Set(matches.map(m=>m[2])).size,80);
  const ids = new Set(matches.map(m=>m[1]));
  for (const name of ["together","chapo","westley","tate","bobbie"]) {
    for(let i=1;i<=16;i++) assert(ids.has(name+"-"+String(i).padStart(2,"0")));
  }
  assert.equal(manifest.length,80);
  assert.equal(baseline.length,80);
  for(const [,id,asset] of matches) {
    const p=path.join(root, asset);
    const m=manifest.find(m=>m.asset===asset);
    assert(m,`Manifest missing ${asset}`);
    const bytes=fs.readFileSync(p);
    const original = baseline.find(m=>m.asset===asset);
    assert(original, `Missing baseline for ${asset}`);
    assert.equal(m.original_lossless_sha256, original.encoded_sha256);
    assert.equal(m.original_lossless_bytes, original.new);
    assert.deepEqual(m.dimensions, original.dimensions);
    assert.equal(bytes.length,m.shipped_bytes);
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),m.shipped_sha256);
    assert(m.shipped_bytes <= m.original_lossless_bytes);
    if (m.quality !== null) {
      assert([96,98,100].includes(m.quality));
      assert(m.psnr_db >= 32);
    } else assert.equal(m.shipped_sha256, m.original_lossless_sha256);
    if(asset.endsWith(".webp")) {
      assert.equal(bytes.subarray(0,4).toString(),"RIFF");
      assert.equal(bytes.subarray(8,12).toString(),"WEBP");
      assert(!fs.existsSync(p.replace(/\.webp$/, ".png")),`Duplicate PNG for ${id}`);
    }
  }
});
