"""Check quoted SaySo App button labels in a staged service release (offline)."""
import argparse
import json
from pathlib import Path
import re
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent
QUOTED = re.compile(r"""“([^“”\n]+)”|"([^"\n]+)"|「([^「」\n]+)」|‘([^‘’\n]+)’|(?<!\w)'([^'\n]+)'(?!\w)""")
ACTION = re.compile(
    r"(?:\b(?:tap|press|click|select|choose|open)s?(?: (?:the|on))?(?: SaySo)?(?: button)?"
    r"(?: (?:labeled|named|marked))?|\bdirect the user to|\bbutton(?: reads| says| named| labeled)?"
    r"|(?:点按|点击|轻点|点|长按|选择|打开)(?:下方|下面的|这个)?(?:按钮)?|按钮(?:名为|叫作|叫|上写着)?)\s*$", re.I)
ALTERNATIVE = re.compile(r"^\s*[（(]?\s*(?:or|或|如果显示的是)\s*$", re.I)
BUTTON_SUFFIX = re.compile(r"^\s*(?:(?:in|on) SaySo\b|(?:button|按钮)|creates a new key|会保留原来的请求)", re.I)
# The web confirmation page and ChatGPT model picker have their own labels.
WEB_LABELS = {"确认连接这台 iPhone", "回到 SaySo 完成连接", "回到 SaySo 完成连接 / Return to SaySo to connect"}


def unknown_buttons(text, approved):
    for number, line in enumerate(text.splitlines(), 1):
        line = re.sub(r'^(\s*[\w-]+:\s*)“(.+)”$', r'\1\2', line)
        line = re.sub(r'^(\s*[\w-]+:\s*)"(.+)"$', r'\1\2', line)
        line = re.sub(r"\x60[^\x60]*\x60", "", line)
        previous_button_end = None
        for match in QUOTED.finditer(line):
            label = next(group for group in match.groups() if group is not None)
            prefix, suffix = line[:match.start()], line[match.end():]
            alternative = previous_button_end is not None and ALTERNATIVE.fullmatch(prefix[previous_button_end:])
            button = (ACTION.search(prefix) or alternative or BUTTON_SUFFIX.match(suffix)
                      or prefix.endswith("An expired request needs ")
                      or any(part in approved for part in label.split(" / ")))
            previous_button_end = match.end() if button else None
            if not button or label in approved:
                continue
            if label in WEB_LABELS and ("确认 POST" in line or "verified private confirmation link" in line):
                continue
            if label == "工作" and "模型名" in prefix:
                continue
            yield number, label


def authority_pairs(report):
    section = report.split("## 4. SaySo 按钮名权威清单", 1)[1].split("\n## ", 1)[0]
    pairs = []
    for row in section.splitlines():
        if not row.startswith("| ") or row.startswith("| 中文"):
            continue
        zh, en = (cell.rsplit("→", 1)[-1].strip().strip("*").split(" / ")
                  for cell in row.split("|")[1:3])
        pairs.extend(zip(zh, en, strict=True))
    for supplement in re.findall(r"补充（Claude 裁定）\*\*：漏列“([^”]+)”", section):
        zh, en = supplement.split(" / ")
        pairs.append((zh, en))
    return pairs


def check_package(root, authority=None):
    labels = [tuple(line.split("\t")) for line in (ROOT / "sayso-buttons.tsv").read_text("utf8").splitlines()]
    if authority and labels != authority_pairs(authority.read_text("utf8")):
        yield "sayso-buttons.tsv: differs from authority section 4"
    approved = {item for zh, en in labels for item in (zh, en, f"{zh} / {en}", f"{en} / {zh}")}
    plugin = root / "plugins/sayso"
    guide = root / "INSTALL.md"
    pinned = "v0.13.315-20261211-plugin1.2.68"
    if f"`{pinned}`" not in guide.read_text("utf8").splitlines()[2]:
        yield "INSTALL.md: wrong fixed release"
    for manifest in ("plugin.json", ".codex-plugin/plugin.json"):
        if json.loads((plugin / manifest).read_text("utf8"))["version"] != "1.2.68":
            yield f"{manifest}: wrong plugin version"
    files = sorted((plugin / "skills").rglob("*"))
    if sum(p.name == "SKILL.md" for p in files) != 10:
        yield "expected ten packaged skill entries"
    for path in [guide, *(p for p in files if p.suffix in {".md", ".yaml", ".yml"})]:
        for number, label in unknown_buttons(path.read_text("utf8"), approved):
            yield f"{path.relative_to(root)}:{number}: unknown SaySo button {label!r}"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, default=ROOT, nargs="?")
    parser.add_argument("--authority", type=Path, help="also compare the packaged table to section 4 of the triage report")
    parser.add_argument("--plugin-zip", type=Path, help="write the 1.2.68 plugin archive after checking the staged guide and skills")
    args = parser.parse_args()
    errors = list(check_package(args.package, args.authority))
    if errors:
        raise SystemExit("\n".join(errors))

    if args.plugin_zip:
        plugin = args.package / "plugins/sayso"
        with tempfile.NamedTemporaryFile(dir=args.plugin_zip.parent, delete=False) as temp:
            staged = Path(temp.name)
        try:
            with zipfile.ZipFile(staged, "w") as archive:
                for path in sorted(p for p in plugin.rglob("*") if p.is_file()):
                    member = zipfile.ZipInfo(path.relative_to(plugin).as_posix())
                    member.external_attr = 0o100644 << 16
                    archive.writestr(member, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
            staged.replace(args.plugin_zip)
        finally:
            staged.unlink(missing_ok=True)
