"""Recompress existing static PNG artwork, preserving pixels and ancillary chunks."""
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from os import cpu_count
from pathlib import Path
from struct import unpack

from PIL import Image

SIGNATURE = b"\x89PNG\r\n\x1a\n"

def chunks(data):
    assert data.startswith(SIGNATURE)
    offset = 8
    while offset < len(data):
        size = unpack(">I", data[offset:offset + 4])[0]
        end = offset + 12 + size
        yield data[offset + 4:offset + 8], data[offset:end]
        offset = end

def optimize(path):
    if Path("assets/branding") in path.parents:
        return 0
    before = path.read_bytes()
    original = list(chunks(before))
    if any(kind in (b"acTL", b"fcTL", b"fdAT", b"PLTE") for kind, _ in original):
        return 0
    with Image.open(BytesIO(before)) as im:
        encoded = BytesIO()
        im.save(encoded, format="PNG", optimize=True)
        candidate = list(chunks(encoded.getvalue()))
        if candidate[0] != original[0]:
            return 0
        output = [SIGNATURE]
        inserted = False
        for kind, chunk in original:
            if kind != b"IDAT":
                output.append(chunk)
            elif not inserted:
                output.extend(c for k, c in candidate if k == b"IDAT")
                inserted = True
        after = b"".join(output)
        if len(after) >= len(before):
            return 0
        with Image.open(BytesIO(after)) as result:
            if im.mode != result.mode or im.size != result.size or im.tobytes() != result.tobytes():
                raise ValueError(f"PNG pixel mismatch: {path}")
    temp = path.with_suffix(".png.tmp")
    temp.write_bytes(after)
    temp.replace(path)
    return len(before) - len(after)

if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=min(4, cpu_count() or 1)) as executor:
        savings = list(executor.map(optimize, sorted(Path("assets").rglob("*.png"))))
    print(f"Optimized {sum(value > 0 for value in savings)} PNG files; saved {sum(savings):,} bytes.")
