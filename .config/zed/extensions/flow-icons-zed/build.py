#!/usr/bin/env python3
"""
Converts the installed Flow Icons VS Code extension to Zed icon theme files.
"""

import json
import re
import shutil
from pathlib import Path

ZED_ROOT = Path(__file__).parent
EXTENSION_GLOBS = [
    Path.home() / ".vscode/extensions/thang-nm.flow-icons-*",
    Path.home() / ".vscode-insiders/extensions/thang-nm.flow-icons-*",
    Path.home() / ".cursor/extensions/thang-nm.flow-icons-*",
]


def version_tuple(path: Path) -> tuple[int, ...]:
    match = re.search(r"flow-icons-([0-9][0-9.]*)", path.name)
    if not match:
        return ()
    return tuple(int(part) for part in match.group(1).split(".") if part.isdigit())


def find_source_root() -> Path:
    candidates: list[Path] = []
    for pattern in EXTENSION_GLOBS:
        candidates.extend(path for path in pattern.parent.glob(pattern.name) if path.is_dir())

    if not candidates:
        raise FileNotFoundError("No installed thang-nm.flow-icons VS Code extension found")

    return max(candidates, key=version_tuple)


def icon_themes(src_root: Path) -> list[dict]:
    with open(src_root / "package.json") as f:
        package = json.load(f)

    themes = package.get("contributes", {}).get("iconThemes", [])
    if not themes:
        raise ValueError(f"No iconThemes found in {src_root / 'package.json'}")

    return themes


def appearance_for(key: str) -> str:
    return "light" if key == "dawn" or key.endswith("-light") else "dark"


def case_variants(name: str) -> set[str]:
    variants = {name, name.lower(), name.upper()}

    if "." in name:
        stem, extension = name.rsplit(".", 1)
        stem_parts = stem.split(".")
        variants.update(
            {
                f"{stem.lower()}.{extension.lower()}",
                f"{stem.upper()}.{extension.lower()}",
                f"{stem.capitalize()}.{extension.lower()}",
                f"{'.'.join(part.upper() for part in stem_parts)}.{extension.lower()}",
                f"{'.'.join(part.capitalize() for part in stem_parts)}.{extension.lower()}",
            }
        )
    else:
        variants.add(name.capitalize())
        variants.add(name.title())

    return variants


def convert(src_root: Path, theme_manifest: dict):
    key = Path(theme_manifest["path"]).stem
    label = theme_manifest["label"]
    appearance = appearance_for(key)

    src_json = src_root / theme_manifest["path"]
    dst_icons = ZED_ROOT / "icons" / key
    dst_json = ZED_ROOT / "icon_themes" / f"flow-{key}.json"

    with open(src_json) as f:
        vsc = json.load(f)

    definitions = vsc.get("iconDefinitions", {})

    def source_for(icon_name: str) -> Path | None:
        definition = definitions.get(icon_name) or definitions.get(f"_{icon_name}")
        if definition:
            icon_path = definition.get("iconPath")
            if icon_path:
                return (src_root / icon_path).resolve()

        for suffix in (".svg", ".png"):
            candidate = src_root / key / f"{icon_name}{suffix}"
            if candidate.exists():
                return candidate

        return None

    def zed_icon_path(icon_name: str) -> str:
        source = source_for(icon_name)
        suffix = source.suffix if source else ".svg"
        return f"./icons/{key}/{icon_name}{suffix}"

    needed: set[str] = set()

    default_file_icon = vsc.get("file", "file")
    needed.add(default_file_icon)

    default_folder = vsc.get("folder", "folder_gray")
    default_folder_open = vsc.get("folderExpanded", "folder_gray_open")
    needed.add(default_folder)
    needed.add(default_folder_open)

    file_suffixes: dict[str, str] = {}
    for extension, icon_name in vsc.get("fileExtensions", {}).items():
        for extension_variant in case_variants(extension):
            file_suffixes.setdefault(extension_variant, icon_name)
        needed.add(icon_name)

    file_stems: dict[str, str] = {}
    for filename, icon_name in vsc.get("fileNames", {}).items():
        for filename_variant in case_variants(filename):
            file_stems.setdefault(filename_variant, icon_name)
        needed.add(icon_name)

    named_directory_icons: dict[str, dict] = {}
    folder_names_expanded = vsc.get("folderNamesExpanded", {})
    for folder_name, icon_name in vsc.get("folderNames", {}).items():
        expanded_icon = folder_names_expanded.get(folder_name, f"{icon_name}_open")
        directory_icons = {
            "collapsed": zed_icon_path(icon_name),
            "expanded": zed_icon_path(expanded_icon),
        }
        for folder_name_variant in case_variants(folder_name):
            named_directory_icons.setdefault(folder_name_variant, directory_icons)
        needed.add(icon_name)
        needed.add(expanded_icon)

    file_icons: dict[str, dict] = {
        "default": {"path": zed_icon_path(default_file_icon)},
        default_file_icon: {"path": zed_icon_path(default_file_icon)},
    }
    for icon_name in sorted(needed - {default_file_icon}):
        if source_for(icon_name):
            file_icons[icon_name] = {"path": zed_icon_path(icon_name)}

    if dst_icons.exists():
        shutil.rmtree(dst_icons)
    dst_icons.mkdir(parents=True, exist_ok=True)

    copied = missing = 0
    for icon_name in sorted(needed):
        source = source_for(icon_name)
        if source and source.exists():
            shutil.copy2(source, dst_icons / f"{icon_name}{source.suffix}")
            copied += 1
        else:
            print(f"  [{key}] missing: {icon_name}")
            missing += 1

    theme = {
        "$schema": "https://zed.dev/schema/icon_themes/v0.2.0.json",
        "name": label,
        "author": "thang-nm",
        "themes": [
            {
                "name": label,
                "appearance": appearance,
                "directory_icons": {
                    "collapsed": zed_icon_path(default_folder),
                    "expanded": zed_icon_path(default_folder_open),
                },
                "named_directory_icons": named_directory_icons,
                "file_stems": file_stems,
                "file_suffixes": file_suffixes,
                "file_icons": file_icons,
            }
        ],
    }

    dst_json.parent.mkdir(parents=True, exist_ok=True)
    with open(dst_json, "w") as f:
        json.dump(theme, f, indent=2)
        f.write("\n")

    print(
        f"  {label}: {copied} icons, {len(file_suffixes)} suffixes, "
        f"{len(file_stems)} stems, {len(named_directory_icons)} dirs, {missing} missing → {dst_json.name}"
    )


def write_extension_manifest(themes: list[dict]):
    icon_theme_paths = [f'"icon_themes/flow-{Path(theme["path"]).stem}.json"' for theme in themes]
    manifest = "\n".join(
        [
            'id = "flow-icons"',
            'name = "Flow Icons"',
            'version = "1.0.0"',
            "schema_version = 1",
            'authors = ["thang-nm"]',
            'description = "Flow Icons for Zed"',
            'repository = "https://github.com/thang-nm/Flow-Icons"',
            f"icon_themes = [{', '.join(icon_theme_paths)}]",
            "",
        ]
    )
    (ZED_ROOT / "extension.toml").write_text(manifest)


def main():
    src_root = find_source_root()
    themes = icon_themes(src_root)
    print(f"Using Flow Icons source: {src_root}")

    icons_root = ZED_ROOT / "icons"
    if icons_root.exists():
        shutil.rmtree(icons_root)

    for theme in themes:
        convert(src_root, theme)

    write_extension_manifest(themes)
    print("\nAll variants done.")


if __name__ == "__main__":
    main()
