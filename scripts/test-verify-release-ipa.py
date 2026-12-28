import importlib.util
from pathlib import Path
import plistlib
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("verifier", Path(__file__).with_name("verify-release-ipa.py"))
verifier = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verifier)

class Verification(unittest.TestCase):
    def archive(self, directory, overrides=None, omit=None):
        path = Path(directory) / "fixture.ipa"
        info = {"CFBundleIdentifier": "com.davelabranchejr.payplace", "CFBundleVersion": "98",
                "CFBundleShortVersionString": "1.0.7", "DTSDKName": "iphoneos27.2",
                "MinimumOSVersion": "15.5", "CFBundleExecutable": "PayPlace"}
        info.update(overrides or {})
        with zipfile.ZipFile(path, "w") as z:
            z.writestr("Payload/PayPlace.app/Info.plist", plistlib.dumps(info))
            for name in ("_CodeSignature/CodeResources", "embedded.mobileprovision", "PayPlace"):
                if name != omit:
                    z.writestr("Payload/PayPlace.app/" + name, b"fixture")
        return path
    def test_identity_and_metrics(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.archive(tmp)
            report = verifier.verify_ipa(path, "98", "1.0.7")
            self.assertEqual(report["ipa_bytes"], path.stat().st_size)
            self.assertEqual(len(report["ipa_sha256"]), 64)
            self.assertIn("not Apple device-specific", report["measurement_scope"])
    def test_reject_old_sdk_or_build_or_other_app(self):
        for overrides in ({"DTSDKName": "iphoneos26.4"}, {"CFBundleVersion": "97"},
                          {"CFBundleIdentifier": "com.example.other"}, {"MinimumOSVersion": "15.0"},
                          {"CFBundleShortVersionString": "1.0.6"}):
            with self.subTest(overrides=overrides), tempfile.TemporaryDirectory() as tmp:
                with self.assertRaises(ValueError):
                    verifier.verify_ipa(self.archive(tmp, overrides), "98", "1.0.7")
    def test_reject_bundled_mlkit_models(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.archive(tmp)
            with zipfile.ZipFile(path, "a") as z:
                z.writestr("Payload/PayPlace.app/LatinOCRResources.bundle/fixture.model", b"model")
            with self.assertRaisesRegex(ValueError, "ML Kit OCR"):
                verifier.verify_ipa(path, "98", "1.0.7")
    def test_require_signing_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                verifier.verify_ipa(self.archive(tmp, omit="_CodeSignature/CodeResources"), "98", "1.0.7")

if __name__ == "__main__":
    unittest.main()
