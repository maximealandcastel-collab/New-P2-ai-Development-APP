"""Check the exported Flutter app before TestFlight submission."""
import json
from pathlib import Path
from zipfile import ZipFile

fonts = {300: "Light", 400: "Regular", 700: "Bold"}
expected = {weight: f"assets/fonts/intro/DJ-{name}.ttf" for weight, name in fonts.items()}
packages = list(Path("build/ios/ipa").glob("*.ipa"))
if not packages:
    raise SystemExit("No IPA found for intro verification")
for package in packages:
    with ZipFile(package) as ipa:
        manifest, = [p for p in ipa.namelist()
                     if p.endswith("/App.framework/flutter_assets/FontManifest.json")]
        root = manifest.rsplit("/", 1)[0] + "/"
        registered = {entry["weight"]: entry["asset"]
                      for family in json.loads(ipa.read(manifest))
                      if family["family"] == "P2PIntro"
                      for entry in family["fonts"]}
        if registered != expected:
            raise SystemExit(f"Unexpected intro font mapping: {registered}")
        for path in [*expected.values(), "assets/images/logo.png"]:
            if ipa.read(root + path) != Path(path).read_bytes():
                raise SystemExit(f"IPA asset differs from source: {path}")
        print(f"{package.name}: verified P2PIntro weights 300/400/700 and logo")
