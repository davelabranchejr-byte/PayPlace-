#!/usr/bin/env python3
"""Fail closed on archive identity and emit universal size measurements (not app thinning)."""
import hashlib
import json
from pathlib import Path
import plistlib
import re
import sys
import zipfile

def verify_ipa(path, expected_build, expected_version):
    with zipfile.ZipFile(path) as archive:
        members = archive.infolist()
        names = [entry.filename for entry in members]
        if len(names) != len(set(names)):
            raise ValueError("Duplicate paths in IPA")
        if any(name.startswith("/") or ".." in name.split("/") for name in names):
            raise ValueError("Unsafe archive path")
        plists = [name for name in names if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", name)]
        if len(plists) != 1:
            raise ValueError("Expected exactly one main app")
        main = plists[0].removesuffix("Info.plist")
        info = plistlib.loads(archive.read(plists[0]))
        expected = {"CFBundleIdentifier": "com.davelabranchejr.payplace",
                    "CFBundleVersion": expected_build,
                    "CFBundleShortVersionString": expected_version}
        for key, wanted in expected.items():
            if str(info.get(key)) != wanted:
                raise ValueError(f"Wrong {key}: {info.get(key)!r}, expected {wanted!r}")
        sdk = re.fullmatch(r"iphoneos(\d+)(?:\.\d+)*", str(info.get("DTSDKName", "")))
        if not sdk or int(sdk.group(1)) < 27:
            raise ValueError("Expected iOS SDK 27 or later")
        minimum = str(info.get("MinimumOSVersion", ""))
        if not re.fullmatch(r"\d+(?:\.\d+)*", minimum) or tuple(map(int, minimum.split("."))) < (15, 5):
            raise ValueError("Expected iOS deployment floor 15.5 or later")
        for required in ("_CodeSignature/CodeResources", "embedded.mobileprovision", info.get("CFBundleExecutable", "")):
            if not required or main + required not in names:
                raise ValueError(f"Missing signed app file {required!r}")
        forbidden_ocr = ("latinocrresources", "rnmlkit", "googlemlkit", "mlkittextrecognition", "mlkitvision")
        if any(name.startswith(main) and any(token in name.lower() for token in forbidden_ocr) for name in names):
            raise ValueError("Unexpected bundled ML Kit OCR resources in Apple Vision candidate")
        bad_member = archive.testzip()
        if bad_member:
            raise ValueError(f"Corrupt archive member: {bad_member}")
        app_bytes = sum(entry.file_size for entry in members if entry.filename.startswith(main))
        compressed_app_bytes = sum(entry.compress_size for entry in members if entry.filename.startswith(main))
    sha256 = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            sha256.update(chunk)
    return {"version": expected_version, "build": expected_build, "sdk": info["DTSDKName"],
            "ipa_bytes": path.stat().st_size, "app_zip_entry_bytes": compressed_app_bytes,
            "app_uncompressed_bytes": app_bytes, "ipa_sha256": sha256.hexdigest(),
            "measurement_scope": "Universal IPA, not Apple device-specific download/install size"}

if __name__ == "__main__":
    ipa_path, build, output = sys.argv[1:]
    version = json.loads(Path("app.json").read_text())["expo"]["version"]
    report = verify_ipa(Path(ipa_path), build, version)
    Path(output).write_text(json.dumps(report, indent=2) + "\n")
