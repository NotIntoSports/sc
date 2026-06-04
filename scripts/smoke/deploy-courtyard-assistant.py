#!/usr/bin/env python3
"""Deploy courtyard-assistant fixtures into data/builtin-skills/."""

from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / 'courtyard-assistant-fixtures'
DST_BUILTIN = REPO / 'data' / 'builtin-skills' / 'courtyard-assistant'
DST_CUSTOM = REPO / 'data' / 'skills' / 'courtyard-assistant'
VERSION_FILE = REPO / 'data' / 'builtin-skills' / '.version'


def copy_tree(src: Path, dst: Path) -> None:
    if dst.exists() or os.path.islink(dst):
        if dst.is_file() or os.path.islink(dst):
            dst.unlink()
        else:
            shutil.rmtree(dst)
    shutil.copytree(src, dst)


def main() -> int:
    if not SRC.is_dir():
        print(f'Fixtures missing: {SRC}', file=sys.stderr)
        return 1

    copy_tree(SRC, DST_BUILTIN)
    VERSION_FILE.write_text('0.1.17\n', encoding='utf-8')
    print(f'Deployed fixtures -> {DST_BUILTIN}')
    print('Register in app via: POST /api/skills/import-symlink {"skill_path":"<fixtures path>"}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
