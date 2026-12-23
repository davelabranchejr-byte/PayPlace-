const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const test = require("node:test");
const crypto = require("node:crypto");
const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "docs/PEARL_ASSET_LOSSLESS_MANIFEST.json"), "utf8"));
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
  for(const [,id,asset] of matches) {
    const p=path.join(root, asset);
    const m=manifest.find(m=>m.asset===asset);
    assert(m,`Manifest missing ${asset}`);
    const bytes=fs.readFileSync(p);
    assert.equal(bytes.length,m.new);
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),m.encoded_sha256);
    assert(m.new <= m.old);
    assert(/^[a-f0-9]{64}$/.test(m.rgba_sha256));
    if(asset.endsWith(".webp")) {
      assert.equal(bytes.subarray(0,4).toString(),"RIFF");
      assert.equal(bytes.subarray(8,12).toString(),"WEBP");
      assert(!fs.existsSync(p.replace(/\.webp$/, ".png")),`Duplicate PNG for ${id}`);
    }
  }
});
