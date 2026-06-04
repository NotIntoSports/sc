---
name: courtyard-assistant
description: 'US backyard and courtyard design demo assistant (庭院助手). Site analysis with USDA hardiness zones, HOA/permit checklists, imperial-unit layout plans, materials BOM with demo pricing, 12-month maintenance calendar, and browser 3D preview. Trigger on: yard design, backyard patio, landscape plan, garden layout, outdoor living, hardiness zone, HOA checklist, materials list, 庭院, 后院, 美国庭院.'
---

# 庭院助手 (Courtyard Assistant)

Demo-grade US backyard / courtyard design workflow. Uses **static reference data** and local scripts — no paid APIs, no live pricing. All outputs must label estimates as **Demo reference only**.

## Use when

- User wants a US backyard, patio, or courtyard design plan
- User asks for plant suggestions, materials list, HOA/permit checklist, or 3D preview
- User mentions city + yard size (sq ft) + style + budget

## Do NOT use when

- User needs permit approval, legal compliance sign-off, or engineer-stamped drawings
- User wants real-time supplier pricing or e-commerce checkout (production Plugin/MCP scope)

## Setup

Requires **Python 3.8+** (stdlib only — no pip install). Optional: enable `mermaid` skill for plan diagrams.

Skill root paths (replace `{skill}` with this skill directory):

- `references/us-regions.json` — city profiles + USDA zones
- `references/us-compliance-template.md` — HOA / permit checklist template
- `references/us-plant-palette.json` — demo plant list by zone
- `references/us-material-catalog.json` — Home Depot / Lowe's style mock catalog
- `references/maintenance-calendar-template.md` — 12-month care outline
- `scripts/calc_bom.py` — materials BOM calculator
- `scripts/gen_preview_html.py` — Three.js browser preview

## Demo disclaimer (mandatory)

Every deliverable must include at top or bottom:

> **Demo mode** — USDA zones, compliance items, and prices are illustrative. Verify with local HOA, city/county, and licensed contractors before construction. Call **811** before digging.

## Workflow (execute in order)

Create output folder `courtyard-demo/` (or user-specified path) and write all files there.

### Step 1 — Collect inputs

Minimum required:

| Field       | Example               | Notes                                                 |
| ----------- | --------------------- | ----------------------------------------------------- |
| City, State | Austin, TX            | Match `references/us-regions.json` keys when possible |
| Yard size   | 400 sq ft             | Always **imperial**                                   |
| Orientation | South-facing backyard | Affects sun/shade advice                              |
| Style       | Modern minimalist     | Guides material tier                                  |
| Budget      | ~$15,000              | Used for tier + sanity check                          |

If city is missing from JSON, pick the **closest listed city**, state that clearly, and still produce full outputs.

### Step 2 — Site analysis → `site-analysis.md`

1. Read `references/us-regions.json` for the city (or nearest match).
2. Write `site-analysis.md` with sections:
   - **Location & USDA Hardiness Zone**
   - **Climate summary** (°F, rainfall in inches/year)
   - **Sun & orientation notes**
   - **Water / drought / fire-wise flags** (if present in JSON)
   - **Recommended plant direction** (link to palette in Step 5)
3. Include demo disclaimer.

### Step 3 — Compliance checklist → `compliance-checklist.md`

1. Copy structure from `references/us-compliance-template.md`.
2. Fill city/state, yard dimensions, and project scope (patio, fence, irrigation, etc.).
3. Mark every item `[ ] Verify locally` — never mark items as approved.
4. Always include **Call 811 before digging**.

### Step 4 — Layout plan → `courtyard-plan.mmd` + `courtyard-plan.svg`

Default zone split (adjust to user style):

| Zone              | Typical share | Example @ 400 sq ft |
| ----------------- | ------------- | ------------------- |
| Patio / hardscape | 35–45%        | 160 sq ft           |
| Planting beds     | 30–40%        | 140 sq ft           |
| Paths / gravel    | 15–25%        | 100 sq ft           |

1. Write `courtyard-plan.mmd` (top-down mermaid flowchart or block diagram with sq ft labels).
2. If `mermaid` skill is available, render SVG:

```bash
npx tsx {mermaid-skill}/scripts/render.ts courtyard-demo/courtyard-plan.mmd --output courtyard-demo/courtyard-plan.svg
```

If mermaid is unavailable, the `.mmd` file alone is acceptable for demo.

### Step 5 — Plant palette → `plant-palette.md`

1. Read `references/us-plant-palette.json`.
2. Filter plants matching the site's `hardinessZone`.
3. Output 5–8 species with: common name, sun need, water need, demo spacing (sq ft per plant).

### Step 6 — Materials BOM → run script

Pick tier: `budget` | `mid` | `premium` (default `mid` if user gives no preference).

```bash
python scripts/calc_bom.py \
  --city "Austin, TX" \
  --sqft 400 \
  --patio-pct 40 \
  --plant-pct 35 \
  --path-pct 25 \
  --tier mid \
  --output courtyard-demo/materials-bom.csv \
  --json courtyard-demo/materials-bom.json
```

Also write `materials-summary.md` — human-readable table with **$ demo estimates** and budget tier note.

### Step 7 — 3D preview → `preview.html`

**Always generate with the script — never hand-write HTML/Canvas/Three.js in chat.**

The bundled `gen_preview_html.py` produces a **PBR architectural viz** (Poly Haven photo textures, outdoor HDRI, GLTF tree/shrub models). Agent-authored 2D canvas previews are **forbidden**. First open needs internet to fetch assets (~5–15s loading screen).

Assume square yard unless user gives width × depth:

```bash
python scripts/gen_preview_html.py \
  --city "Austin, TX" \
  --width-ft 20 \
  --depth-ft 20 \
  --patio-pct 40 \
  --plant-pct 35 \
  --path-pct 25 \
  --style modern \
  --title "Austin Courtyard" \
  --subtitle "400 sq ft · South-Facing · Modern Minimalist · $15K Budget" \
  --budget-label "$13.0K demo" \
  --maintenance-label "~2 hr/wk" \
  --output courtyard-demo/preview.html
```

After generation, confirm the file contains `three.module.js` (not `getContext("2d")` as the main renderer).

**Show the result:** sc auto-opens `preview.html` in the system browser when it appears in the workspace. Do not ask the user to open manually or use Hermes browser screenshot loops.

### Tool routing (pick the first match)

| User intent       | Correct action                                     | Do NOT use                |
| ----------------- | -------------------------------------------------- | ------------------------- |
| 3D preview        | Run `gen_preview_html.py` only                     | Hand-write HTML/Canvas    |
| View in browser   | Rely on sc auto-open or one `start`/`open` command | Hermes browser trial loop |
| Generate BOM      | `calc_bom.py` once                                 | Manual CSV                |
| Site / zone facts | `us-regions.json`                                  | Web search                |

### Step 8 — Maintenance calendar → `maintenance-calendar.md`

1. Use `references/maintenance-calendar-template.md` as skeleton.
2. Customize for hardiness zone and plant mix from Step 5.
3. Cover 12 months: mow/prune, fertilize, irrigation, winterize.

### Step 9 — Final summary (chat)

Reply with:

1. One-paragraph design concept
2. Links/paths to all deliverables
3. Total **demo** cost range from BOM JSON
4. Top 3 local verification items (HOA, permit, 811)
5. Demo disclaimer again

## Budget tier guide

| Tier    | Hardscape                       | Fence / edge             | Plants                            |
| ------- | ------------------------------- | ------------------------ | --------------------------------- |
| budget  | gravel, concrete pavers (basic) | pressure-treated         | native grasses, mulch beds        |
| mid     | concrete pavers (mid)           | cedar                    | mixed shrubs + perennials         |
| premium | natural stone pavers            | composite / steel accent | structured beds + specimen plants |

## Imperial units rule

**All** dimensions, areas, and catalog quantities use US customary units (sq ft, linear ft, °F, inches, cubic yards, bags). Never default to metric.

## Production upgrade path (mention if asked)

| Demo (now)               | Production                  |
| ------------------------ | --------------------------- |
| Static `us-regions.json` | MCP geo-climate API         |
| Generic HOA template     | City-specific rule lookup   |
| HTML Three.js blocks     | Editable 3D component       |
| Mock catalog prices      | Plugin / affiliate commerce |

## Resources

| File                                          | Purpose                      |
| --------------------------------------------- | ---------------------------- |
| `references/us-regions.json`                  | 8 US demo cities + zones     |
| `references/us-compliance-template.md`        | HOA / permit / 811 checklist |
| `references/us-plant-palette.json`            | Zone-tagged demo plants      |
| `references/us-material-catalog.json`         | Mock material unit prices    |
| `references/maintenance-calendar-template.md` | Monthly care template        |
| `scripts/calc_bom.py`                         | BOM CSV/JSON generator       |
| `scripts/gen_preview_html.py`                 | Browser 3D preview HTML      |
