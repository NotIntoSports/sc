#!/usr/bin/env python3
"""Generate a self-contained Three.js backyard preview HTML (courtyard-assistant)."""

from __future__ import annotations

import argparse
import json
import math
import random
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
REGIONS_PATH = SCRIPT_DIR.parent / 'references' / 'us-regions.json'

STYLE_PALETTES: dict[str, dict[str, str]] = {
    'modern': {
        'paver': '#9a9590',
        'paverAccent': '#7a7570',
        'gravel': '#c4b5a0',
        'mulch': '#3d3228',
        'grass': '#3d6b3d',
        'grassDark': '#2f5530',
        'wood': '#5c4a3a',
        'woodDark': '#3e3028',
        'fence': '#4a4038',
        'accent': '#6b9080',
    },
    'traditional': {
        'paver': '#a8927a',
        'paverAccent': '#8a7260',
        'gravel': '#d4c4a8',
        'mulch': '#4a3828',
        'grass': '#4a7a4a',
        'grassDark': '#3a623a',
        'wood': '#6b5344',
        'woodDark': '#4a3828',
        'fence': '#5a4838',
        'accent': '#7a9a6a',
    },
}


def load_region(city: str) -> dict[str, Any]:
    if not REGIONS_PATH.is_file():
        return {'hardinessZone': '8b', 'climate': 'Demo climate'}
    regions = json.loads(REGIONS_PATH.read_text(encoding='utf-8'))
    return regions.get(city, regions.get('Austin, TX', {'hardinessZone': '8b'}))


def seeded_rng(seed: str) -> random.Random:
    rng = random.Random()
    rng.seed(abs(hash(seed)) % (2**32))
    return rng


def build_scene_config(args: argparse.Namespace) -> dict[str, Any]:
    region = load_region(args.city)
    palette = STYLE_PALETTES.get(args.style.lower(), STYLE_PALETTES['modern'])
    rng = seeded_rng(f'{args.city}:{args.width_ft}:{args.depth_ft}:{args.style}')

    w, d = args.width_ft, args.depth_ft
    patio_w = w * math.sqrt(args.patio_pct / 100) * 0.92
    patio_d = d * math.sqrt(args.patio_pct / 100) * 0.88
    patio_x = w * 0.52 - patio_w / 2
    patio_z = d * 0.55 - patio_d / 2

    path_w = w * 0.22
    path_x = w * 0.08
    path_z = d * 0.18

    plants: list[dict[str, Any]] = []
    plant_specs = [
        ('tree', 3, 0.55, 1.4, palette['accent']),
        ('shrub', 10, 0.22, 0.45, '#5a9a6f'),
        ('grass', 12, 0.12, 0.28, '#408860'),
        ('succulent', 5, 0.14, 0.22, '#7a9a68'),
    ]
    for kind, count, r_base, h_base, color in plant_specs:
        for _ in range(count):
            for attempt in range(24):
                x = rng.uniform(0.6, w - 0.6)
                z = rng.uniform(0.6, d - 0.6)
                if patio_x <= x <= patio_x + patio_w and patio_z <= z <= patio_z + patio_d:
                    continue
                if path_x <= x <= path_x + path_w and path_z <= z <= path_z + d * 0.75:
                    continue
                plants.append(
                    {
                        'kind': kind,
                        'x': round(x, 2),
                        'z': round(z, 2),
                        'r': round(r_base * rng.uniform(0.85, 1.15), 3),
                        'h': round(h_base * rng.uniform(0.8, 1.2), 3),
                        'color': color,
                    }
                )
                break

    return {
        'title': args.title,
        'subtitle': args.subtitle
        or f'{int(w * d)} sq ft · {args.orientation} · {args.style.title()} · Demo preview',
        'widthFt': w,
        'depthFt': d,
        'palette': palette,
        'patio': {
            'x': round(patio_x, 2),
            'z': round(patio_z, 2),
            'w': round(patio_w, 2),
            'd': round(patio_d, 2),
        },
        'path': {'x': round(path_x, 2), 'z': round(path_z, 2), 'w': round(path_w, 2), 'len': round(d * 0.62, 2)},
        'pergola': {
            'x': round(patio_x + patio_w * 0.08, 2),
            'z': round(patio_z + patio_d * 0.1, 2),
            'w': round(patio_w * 0.72, 2),
            'd': round(patio_d * 0.78, 2),
            'height': 8.5,
        },
        'plants': plants,
        'stats': {
            'zone': region.get('hardinessZone', '8b'),
            'area': int(w * d),
            'plants': len(plants),
            'budget': args.budget_label,
            'maintenance': args.maintenance_label,
        },
        'orientation': args.orientation,
    }


TEMPLATE_PATH = SCRIPT_DIR / 'preview.template.html'


def render_html(config: dict[str, Any]) -> str:
    template = TEMPLATE_PATH.read_text(encoding='utf-8')
    return (
        template.replace('{title}', config['title'])
        .replace('{subtitle}', config['subtitle'])
        .replace('{scene_json}', json.dumps(config, separators=(',', ':')))
    )


def main() -> int:
    parser = argparse.ArgumentParser(description='Generate Three.js courtyard preview HTML')
    parser.add_argument('--width-ft', type=float, default=20.0, dest='width_ft')
    parser.add_argument('--depth-ft', type=float, default=20.0, dest='depth_ft')
    parser.add_argument('--patio-pct', type=float, default=40.0, dest='patio_pct')
    parser.add_argument('--plant-pct', type=float, default=35.0, dest='plant_pct')
    parser.add_argument('--path-pct', type=float, default=25.0, dest='path_pct')
    parser.add_argument('--city', default='Austin, TX')
    parser.add_argument('--style', default='modern', choices=['modern', 'traditional'])
    parser.add_argument('--title', default='Courtyard Preview')
    parser.add_argument('--subtitle', default='')
    parser.add_argument('--orientation', default='South-Facing')
    parser.add_argument('--budget-label', default='$15K demo')
    parser.add_argument('--maintenance-label', default='~2 hr/wk')
    parser.add_argument('--output', '-o', type=Path, required=True)
    args = parser.parse_args()

    if abs(args.patio_pct + args.plant_pct + args.path_pct - 100) > 0.01:
        print('Error: patio + plant + path percentages must sum to 100', file=sys.stderr)
        return 1

    config = build_scene_config(args)
    html = render_html(config)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(html, encoding='utf-8')
    print(json.dumps({'output': str(args.output), 'plants': len(config['plants']), 'engine': 'three.js-pbr'}, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
