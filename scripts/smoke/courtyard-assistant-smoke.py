#!/usr/bin/env python3
"""Smoke test for courtyard-assistant builtin skill."""

from __future__ import annotations

import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
FIXTURES = REPO / 'scripts' / 'smoke' / 'courtyard-assistant-fixtures'
SKILL_ROOT = FIXTURES
DEMO_OUT = REPO / 'data' / 'courtyard-assistant-smoke-output'
BACKEND = REPO / 'resources' / 'bundled-aioncore' / 'win32-x64' / 'aioncore.exe'
DATA_DIR = REPO / 'data'
PORT = 25997


def ensure_deployed() -> None:
    deploy = REPO / 'scripts' / 'smoke' / 'deploy-courtyard-assistant.py'
    subprocess.run([sys.executable, str(deploy)], check=True)


def check(name: str, ok: bool, detail: str = '') -> None:
    status = 'PASS' if ok else 'FAIL'
    line = f'[{status}] {name}'
    if detail:
        line += f' — {detail}'
    print(line)
    if not ok:
        raise SystemExit(1)


def main() -> int:
    ensure_deployed()

    required = [
        SKILL_ROOT / 'SKILL.md',
        SKILL_ROOT / 'references' / 'us-regions.json',
        SKILL_ROOT / 'references' / 'us-compliance-template.md',
        SKILL_ROOT / 'references' / 'us-plant-palette.json',
        SKILL_ROOT / 'references' / 'us-material-catalog.json',
        SKILL_ROOT / 'references' / 'maintenance-calendar-template.md',
        SKILL_ROOT / 'scripts' / 'calc_bom.py',
        SKILL_ROOT / 'scripts' / 'gen_preview_html.py',
    ]
    for path in required:
        check(f'file exists: {path.relative_to(REPO)}', path.is_file())

    skill_md = (SKILL_ROOT / 'SKILL.md').read_text(encoding='utf-8')
    check('SKILL frontmatter', skill_md.startswith('---'))
    check('skill name', 'name: courtyard-assistant' in skill_md)
    check('description mentions 庭院助手', '庭院助手' in skill_md)

    for json_path in [
        SKILL_ROOT / 'references' / 'us-regions.json',
        SKILL_ROOT / 'references' / 'us-plant-palette.json',
        SKILL_ROOT / 'references' / 'us-material-catalog.json',
    ]:
        json.loads(json_path.read_text(encoding='utf-8'))

    check('us-regions has Austin', 'Austin, TX' in (SKILL_ROOT / 'references' / 'us-regions.json').read_text(encoding='utf-8'))

    DEMO_OUT.mkdir(parents=True, exist_ok=True)
    bom_csv = DEMO_OUT / 'materials-bom.csv'
    bom_json = DEMO_OUT / 'materials-bom.json'
    preview_html = DEMO_OUT / 'preview.html'

    subprocess.run(
        [
            sys.executable,
            str(SKILL_ROOT / 'scripts' / 'calc_bom.py'),
            '--city',
            'Austin, TX',
            '--sqft',
            '400',
            '--tier',
            'mid',
            '-o',
            str(bom_csv),
            '--json',
            str(bom_json),
        ],
        check=True,
        cwd=str(SKILL_ROOT),
    )
    check('BOM CSV generated', bom_csv.is_file() and bom_csv.stat().st_size > 100)
    payload = json.loads(bom_json.read_text(encoding='utf-8'))
    check('BOM hardiness zone', payload.get('hardinessZone') == '8b')
    check('BOM total > 0', payload['summary']['totalWithContingencyDemo'] > 0)

    subprocess.run(
        [
            sys.executable,
            str(SKILL_ROOT / 'scripts' / 'gen_preview_html.py'),
            '--city',
            'Austin, TX',
            '--width-ft',
            '20',
            '--depth-ft',
            '20',
            '--patio-pct',
            '40',
            '--plant-pct',
            '35',
            '--path-pct',
            '25',
            '--title',
            'Austin Courtyard',
            '--output',
            str(preview_html),
        ],
        check=True,
        cwd=str(SKILL_ROOT),
    )
    html = preview_html.read_text(encoding='utf-8')
    check('preview uses Three.js PBR', 'RGBELoader' in html and 'GLTFLoader' in html)
    check('preview uses photo textures', 'polyhaven.org' in html)
    check('preview avoids canvas-2d engine', 'getContext("2d")' not in html)

    if not BACKEND.is_file():
        print('[SKIP] backend API check — aioncore binary not found')
        print('Smoke test completed (scripts + files only).')
        return 0

    proc = subprocess.Popen(
        [str(BACKEND), '--port', str(PORT), '--data-dir', str(DATA_DIR), '--local', '--app-version', '2.1.7'],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        import time

        found = False
        names: list[str] = []
        for _ in range(30):
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{PORT}/api/skills', timeout=2) as resp:
                    body = json.loads(resp.read().decode('utf-8'))
                skills = body.get('data', body)
                names = [s['name'] for s in skills]
                found = 'courtyard-assistant' in names
                if found:
                    break
            except (urllib.error.URLError, ConnectionError, TimeoutError):
                time.sleep(0.5)

        if not found:
            import urllib.request as ur

            payload = json.dumps({'skill_path': str(FIXTURES)}).encode('utf-8')
            req = ur.Request(
                f'http://127.0.0.1:{PORT}/api/skills/import-symlink',
                data=payload,
                headers={'Content-Type': 'application/json'},
                method='POST',
            )
            with ur.urlopen(req, timeout=10) as resp:
                result = json.loads(resp.read().decode('utf-8'))
            check('import-symlink succeeded', result.get('success') is True, str(result))
            with urllib.request.urlopen(f'http://127.0.0.1:{PORT}/api/skills', timeout=5) as resp:
                body = json.loads(resp.read().decode('utf-8'))
            names = [s['name'] for s in body.get('data', body)]
            found = 'courtyard-assistant' in names

        check('backend lists courtyard-assistant', found, f'source=custom after import; total={len(names)}')

        with urllib.request.urlopen(f'http://127.0.0.1:{PORT}/health', timeout=5) as resp:
            check('backend health', resp.status == 200)
    finally:
        proc.terminate()
        proc.wait(timeout=10)

    print('All courtyard-assistant smoke checks passed.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
