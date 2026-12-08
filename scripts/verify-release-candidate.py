"""Verify retained service archives and their published source comparisons."""

from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
SERVICE = ROOT / "release/service"


def baseline_manifest(repo, service, label):
    if not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+(?:[.-][a-zA-Z0-9.-]+)?", label):
        raise ValueError(f"Invalid source-diff baseline label: {label}")
    manifest = service / label / "manifest.json"
    if manifest.is_file():
        return json.loads(manifest.read_bytes()), None

    path = manifest.relative_to(repo).as_posix()
    git = ["git", "-C", str(repo)]
    # The deletion is at HEAD. Find the last commit that published the manifest.
    ref = subprocess.check_output(
        [*git, "log", "--first-parent", "-1", "--diff-filter=AM", "--format=%H", "--", path],
        text=True,
    ).strip()
    if not ref:
        raise ValueError(f"Source-diff baseline {label} is absent from the checkout and Git history")
    return json.loads(subprocess.check_output([*git, "show", f"{ref}:{path}"])), ref


def source_inventory(manifest):
    return {
        file["path"]: file["sha256"]
        for file in manifest["files"]
        if file["path"].startswith(("mcp/", "plugins/"))
    }


def verify_source_diff(repo, service, package, manifest):
    diff = json.loads((package / "SOURCE_DIFF.json").read_bytes())
    label = diff["base_package"]
    baseline, ref = baseline_manifest(repo, service, label)
    if baseline["release_label"] != label:
        raise ValueError(f"Source-diff baseline manifest identity mismatch for {label}")
    before, after = source_inventory(baseline), source_inventory(manifest)
    shared = before.keys() & after.keys()
    expected = {
        "same": sorted(name for name in shared if before[name] == after[name]),
        "changed": sorted(name for name in shared if before[name] != after[name]),
        "added": sorted(after.keys() - before.keys()),
        "removed": sorted(before.keys() - after.keys()),
    }
    if any(diff.get(key) != paths for key, paths in expected.items()):
        raise ValueError(f"Source-diff inventory mismatch for {package.name} against {label}")
    origin = f"Git history at {ref}" if ref else "the current checkout"
    print(f"{package.name}: source diff verified against {label} from {origin}.")


def verify_package(package, pin):
    manifest_bytes = (package / "manifest.json").read_bytes()
    archive = package.with_name(package.name + ".zip")
    archive_digest = sha256(archive.read_bytes()).hexdigest()
    if package.name == pin["label"] and (
        sha256(manifest_bytes).hexdigest() != pin["manifest_sha256"]
        or archive_digest != pin["zip_sha256"]
    ):
        raise ValueError(f"Pinned manifest or ZIP digest mismatch for {package.name}")
    if archive.with_name(archive.name + ".sha256").read_text(encoding="utf-8").split()[0] != archive_digest:
        raise ValueError(f"Detached ZIP digest mismatch for {package.name}")

    subprocess.run([sys.executable, str(package / "verify.py"), str(package)], check=True)
    files = {
        f"{package.name}/{path.relative_to(package).as_posix()}": path
        for path in package.rglob("*")
        if path.is_file()
    }
    with ZipFile(archive) as zipped:
        names = zipped.namelist()
        if len(names) != len(files) or set(names) != files.keys():
            raise ValueError(f"ZIP inventory mismatch for {package.name}")
        if any(zipped.read(name) != path.read_bytes() for name, path in files.items()):
            raise ValueError(f"ZIP contents mismatch for {package.name}")
    verify_source_diff(ROOT, SERVICE, package, json.loads(manifest_bytes))


def main():
    manifest = json.loads((ROOT / "SOURCE_MANIFEST.json").read_bytes())
    pin = manifest["installation_release"]
    if not (SERVICE / pin["label"]).is_dir():
        raise ValueError(f"Pinned release is absent: {pin['label']}")
    packages = sorted(path for path in SERVICE.glob("v*") if path.is_dir())
    for package in packages:
        verify_package(package, pin)
    print(f"Verified manifest, ZIP and source diff for {len(packages)} release packages.")


if __name__ == "__main__":
    main()
