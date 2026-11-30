import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "release", Path(__file__).resolve().parents[1] / "verify_release_config.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class AppleReleaseEnvironmentTests(unittest.TestCase):
    def status(self, **overrides):
        return dict(appleEnvironment="Sandbox", billingIsolation="dedicated-sandbox",
                    bundleId="com.p2pfittech.ai", lifecycleReady=True, **overrides)

    def test_sandbox_requires_backend_confirmation(self):
        calls = []
        def fetch(url):
            calls.append(url)
            return self.status()
        self.assertEqual(release.verify_billing_environment(
            "https://sandbox.example.test", "sandbox", fetch), "Sandbox")
        self.assertEqual(calls, ["https://sandbox.example.test/api/v1/iap/apple/environment"])

    def test_known_live_origins_cannot_be_used_for_sandbox(self):
        for host in ["p2pfitechai.com", "www.p2pfitechai.com", "fit-tech-ai.replit.app"]:
            with self.assertRaises(ValueError):
                release.verify_billing_environment("https://" + host, "sandbox",
                                                  lambda _: self.status())

    def test_wrong_environment_bundle_or_unconfigured_backend_is_rejected(self):
        for key, value in [
            ("appleEnvironment", "Production"), ("billingIsolation", "live"),
            ("bundleId", "different.app"), ("lifecycleReady", False),
        ]:
            status = self.status()
            status[key] = value
            with self.assertRaises(ValueError):
                release.verify_billing_environment(
                    "https://sandbox.example.test", "sandbox", lambda _: status)

    def test_production_requires_live_backend(self):
        status = dict(appleEnvironment="Production", billingIsolation="live",
                      bundleId="com.p2pfittech.ai", lifecycleReady=True)
        self.assertEqual(release.verify_billing_environment(
            "https://p2pfitechai.com", "production", lambda _: status), "Production")

    def test_unreachable_backend_does_not_pass(self):
        def fetch(_):
            raise TimeoutError("unavailable")
        with self.assertRaises(TimeoutError):
            release.verify_billing_environment("https://sandbox.example.test", "sandbox", fetch)


if __name__ == "__main__":
    unittest.main()
