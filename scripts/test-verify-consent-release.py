"""Offline regression tests for the read-only consent release check."""
import io
from pathlib import Path
import runpy
import unittest
import zipfile

gate = runpy.run_path(str(Path(__file__).with_name("verify-consent-release.py")))
VERSION = "2026-12-06"


def archive(version):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as output:
        output.writestr("lib/shared/aiConsent.js", f'exports.AI_CONSENT_VERSION = "{version}";')
    return data.getvalue()


class ConsentReleaseTest(unittest.TestCase):
    def setUp(self):
        self.functions = {
            name: {"name": name, "state": "ACTIVE", "labels": {"firebase-functions-hash": "same"},
                   "buildConfig": {"source": {"storageSource": VERSION}}}
            for name in gate["SERVICES"]
        }

    def check_release(self):
        gate["verify"](self.functions.values(), VERSION, archive)

    def test_aligned(self):
        self.check_release()

    def test_stale_writer_or_worker_blocks_release(self):
        for name in ["setAiConsent", "resumeClosetAfterAiConsent", "onClosetItemWriteIndexIntelligence"]:
            with self.subTest(name=name):
                original = self.functions[name]
                self.functions[name] = {"name": name, "state": "ACTIVE",
                                        "buildConfig": {"source": {"storageSource": "2026-10-10"}}}
                with self.assertRaisesRegex(SystemExit, name + " uses 2026-10-10"):
                    self.check_release()
                self.functions[name] = original

    def test_unavailable_service_blocks_release(self):
        self.functions["setAiConsent"]["state"] = "DEPLOYING"
        with self.assertRaisesRegex(SystemExit, "setAiConsent missing or inactive"):
            self.check_release()
        del self.functions["setAiConsent"]
        with self.assertRaisesRegex(SystemExit, "setAiConsent missing or inactive"):
            self.check_release()


if __name__ == "__main__":
    unittest.main()
