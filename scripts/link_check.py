#!/usr/bin/env python3
import re
from pathlib import Path

MD_LINK = re.compile(r"\[[^\]]+\]\(([^)]+)\)")


def iter_markdown_files(root: Path):
    for p in root.rglob("*.md"):
        if "/node_modules/" in str(p):
            continue
        yield p


def main() -> int:
    root = Path("docs")
    if not root.exists():
        print("docs/ not found")
        return 1

    broken = []
    for md in iter_markdown_files(root):
        text = md.read_text(encoding="utf-8")
        for link in MD_LINK.findall(text):
            if link.startswith("http://") or link.startswith("https://") or link.startswith("mailto:"):
                continue
            if link.startswith("#"):
                continue
            target = (md.parent / link).resolve()
            # ignore anchors in relative links
            target_path = str(target).split("#", 1)[0]
            if not Path(target_path).exists():
                broken.append((md, link))

    if broken:
        print("Broken links found:")
        for md, link in broken:
            print(f"- {md}: {link}")
        return 2

    print("No broken relative links detected.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
