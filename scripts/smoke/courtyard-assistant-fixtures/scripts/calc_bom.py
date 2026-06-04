#!/usr/bin/env python3
"""US courtyard materials BOM calculator (demo pricing)."""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
CATALOG_PATH = SCRIPT_DIR.parent / 'references' / 'us-material-catalog.json'
REGIONS_PATH = SCRIPT_DIR.parent / 'references' / 'us-regions.json'


def load_json(path: Path) -> dict[str, Any]:
    with path.open(encoding='utf-8') as f:
        return json.load(f)


def cu_yards_for_area(sq_ft: float, depth_in: float) -> float:
    return (sq_ft * (depth_in / 12.0)) / 27.0


def perimeter_linear_ft(width_ft: float, depth_ft: float) -> float:
    return 2.0 * (width_ft + depth_ft)


def round_qty(value: float, unit: str) -> float:
    if unit == 'cubic yard':
        return math.ceil(value * 100) / 100
    if unit == 'each':
        return math.ceil(value)
    return round(value, 1)


def build_line(item: str, material_key: str, mat: dict[str, Any], qty: float, tier: str) -> dict[str, Any]:
    unit = mat['unit']
    unit_price = mat['prices'][tier]
    qty_r = round_qty(qty, unit)
    subtotal = round(qty_r * unit_price, 2)
    return {
        'item': item,
        'materialKey': material_key,
        'name': mat['name'],
        'quantity': qty_r,
        'unit': unit,
        'unitPriceDemo': unit_price,
        'subtotalDemo': subtotal,
        'category': mat.get('category', ''),
    }


def calc_bom(
    sqft: float,
    patio_pct: float,
    plant_pct: float,
    path_pct: float,
    tier: str,
    width_ft: float | None,
    depth_ft: float | None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    catalog = load_json(CATALOG_PATH)
    materials = catalog['materials']
    zone_map = catalog['zoneMaterialMap']

    total_pct = patio_pct + plant_pct + path_pct
    if abs(total_pct - 100.0) > 0.01:
        raise ValueError(f'Zone percentages must sum to 100, got {total_pct}')

    if width_ft is None or depth_ft is None:
        side = math.sqrt(sqft)
        width_ft = round(side, 1)
        depth_ft = round(side, 1)

    patio_sq = sqft * patio_pct / 100.0
    plant_sq = sqft * plant_pct / 100.0
    path_sq = sqft * path_pct / 100.0
    lines: list[dict[str, Any]] = []

    def add_zone(zone_name: str, zone_sq: float, zone_key: str) -> None:
        mat_key = zone_map[zone_key][tier]
        mat = materials[mat_key]
        waste = 1.0 + mat.get('wasteFactor', 0.0)
        if mat['unit'] == 'sq ft':
            qty = zone_sq * waste
        elif mat['unit'] == 'cubic yard':
            qty = cu_yards_for_area(zone_sq, mat.get('depthIn', 3)) * waste
        else:
            qty = zone_sq * waste
        lines.append(build_line(f'{zone_name} surface', mat_key, mat, qty, tier))

    add_zone('Patio', patio_sq, 'patio')
    add_zone('Planting beds', plant_sq, 'planting')
    add_zone('Paths', path_sq, 'path')

    hardscape_sq = patio_sq + path_sq
    for base_key in ('paver-base', 'sand-bedding', 'landscape-fabric'):
        mat = materials[base_key]
        if mat['unit'] == 'cubic yard':
            qty = cu_yards_for_area(hardscape_sq, mat['depthIn']) * (1 + mat.get('wasteFactor', 0))
        else:
            qty = hardscape_sq * (1 + mat.get('wasteFactor', 0))
        lines.append(build_line('Base / prep', base_key, mat, qty, tier))

    for plant_key in ('topsoil', 'mulch'):
        mat = materials[plant_key]
        qty = cu_yards_for_area(plant_sq, mat['depthIn']) * (1 + mat.get('wasteFactor', 0))
        lines.append(build_line('Planting prep', plant_key, mat, qty, tier))

    edge_key = 'steel-edging' if tier == 'premium' else 'cedar-edging'
    edge_mat = materials[edge_key]
    perimeter = perimeter_linear_ft(width_ft, depth_ft)
    lines.append(build_line('Bed edging', edge_key, edge_mat, perimeter * 0.6, tier))

    drip = materials['drip-irrigation']
    lines.append(build_line('Drip irrigation', 'drip-irrigation', drip, perimeter * 1.2, tier))

    lights = materials['landscape-lighting']
    lines.append(build_line('Path lighting', 'landscape-lighting', lights, lights.get('defaultQty', 6), tier))

    labor = materials['labor-allowance']
    lines.append(build_line('Labor allowance', 'labor-allowance', labor, sqft, tier))

    subtotal = sum(line['subtotalDemo'] for line in lines)
    summary = {
        'disclaimer': catalog['disclaimer'],
        'currency': catalog['currency'],
        'tier': tier,
        'totalSqFt': sqft,
        'dimensionsFt': {'width': width_ft, 'depth': depth_ft},
        'zonesSqFt': {
            'patio': round(patio_sq, 1),
            'planting': round(plant_sq, 1),
            'path': round(path_sq, 1),
        },
        'lineCount': len(lines),
        'subtotalDemo': round(subtotal, 2),
        'contingency10PctDemo': round(subtotal * 0.1, 2),
        'totalWithContingencyDemo': round(subtotal * 1.1, 2),
    }
    return lines, summary


def write_csv(lines: list[dict[str, Any]], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(
            f,
            fieldnames=['item', 'name', 'quantity', 'unit', 'unitPriceDemo', 'subtotalDemo', 'category'],
        )
        writer.writeheader()
        for line in lines:
            writer.writerow({k: line[k] for k in writer.fieldnames})


def main() -> int:
    parser = argparse.ArgumentParser(description='US courtyard demo BOM calculator')
    parser.add_argument('--city', default='Austin, TX')
    parser.add_argument('--sqft', type=float, required=True)
    parser.add_argument('--patio-pct', type=float, default=40.0, dest='patio_pct')
    parser.add_argument('--plant-pct', type=float, default=35.0, dest='plant_pct')
    parser.add_argument('--path-pct', type=float, default=25.0, dest='path_pct')
    parser.add_argument('--tier', choices=['budget', 'mid', 'premium'], default='mid')
    parser.add_argument('--width-ft', type=float, default=None, dest='width_ft')
    parser.add_argument('--depth-ft', type=float, default=None, dest='depth_ft')
    parser.add_argument('--output', '-o', type=Path)
    parser.add_argument('--json', type=Path)
    args = parser.parse_args()

    regions = load_json(REGIONS_PATH)
    region = regions.get(args.city, {})

    try:
        lines, summary = calc_bom(
            sqft=args.sqft,
            patio_pct=args.patio_pct,
            plant_pct=args.plant_pct,
            path_pct=args.path_pct,
            tier=args.tier,
            width_ft=args.width_ft,
            depth_ft=args.depth_ft,
        )
    except ValueError as exc:
        print(f'Error: {exc}', file=sys.stderr)
        return 1

    payload = {
        'city': args.city,
        'hardinessZone': region.get('hardinessZone', 'unknown'),
        'summary': summary,
        'lines': lines,
    }

    if args.output:
        write_csv(lines, args.output)
        print(f'Wrote CSV: {args.output}')

    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(payload, indent=2), encoding='utf-8')
        print(f'Wrote JSON: {args.json}')

    if not args.output and not args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(
            f"Demo total (with 10% contingency): ${summary['totalWithContingencyDemo']:,.2f} — "
            f"{args.city}, tier={args.tier}"
        )

    return 0


if __name__ == '__main__':
    sys.exit(main())
