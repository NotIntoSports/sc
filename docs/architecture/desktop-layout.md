# Desktop package layout (this repository)

This document describes **where code actually lives** in `packages/desktop/`. Older docs still mention a monolithic `process/agent/` tree from upstream AionUi; that layout is **not present in this repo**.

## Data flow

```text
Renderer (React)
    → ipcBridge (common/adapter) — HTTP/WebSocket to backend API
    → preload IPC — Electron-only features (window, tray, Hermes install, updates)
Main process (thin shell)
    → bridge/* — ipcMain handlers
    → services/hermes — managed Hermes CLI runtime (install, resolve, spawn)
    → services/githubSkills — GitHub skill market (search, download, manifest)
    → services/integrations — App connections (OAuth, sync, local vault)
    → backend + @aionui/web-host — start bundled aioncore backend process
Backend (binary, out of tree)
    → conversations, agents, channels, cron, etc.
```

## `packages/desktop/src/process/` (main process shell)

| Directory                 | Role                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `bridge/`                 | IPC handlers grouped by domain (`app/`, `window/`, `product/`)                                                |
| `services/`               | Main-process business logic (`database/`, `i18n/`, `hermes/`, `agentKeys/`, `githubSkills/`, `integrations/`) |
| `backend/`                | Backend binary resolution                                                                                     |
| `startup/`                | Backend launch, quit cleanup                                                                                  |
| `pet/`                    | Desktop pet window                                                                                            |
| `utils/`                  | Shell utilities grouped by concern (`window/`, `chromium/`, `storage/`, …)                                    |
| `feedback/`, `resources/` | Feedback logs, built-in MCP assets                                                                            |

There is **no** `process/agent/` here. Agent protocols are implemented in the **backend**; the UI talks to them via `common/adapter/ipcBridge.ts`.

## `packages/desktop/src/common/`

| Directory                         | Role                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `adapter/ipcBridge.ts`            | Large API surface: REST/WS mapping + Electron `runtime:*` / `github-skills:*` IPC |
| `types/hermesRuntime.ts`          | Shared types for managed Hermes CLI runtime                                       |
| `types/githubSkills.ts`           | GitHub skill market types                                                         |
| `config/productBrand.ts`          | Product display name (`sc`) and local data folder                                 |
| `types/agent/`, `config/`, `api/` | Cross-process types and clients                                                   |

## `packages/desktop/src/renderer/`

UI-only code. Hermes settings UI lives under `pages/settings/`; shared Hermes hook/components under `hooks/settings/hermes/` and `components/settings/hermes/`.

## Repository root tooling

| Path                                                     | Role                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| `scripts/build/`, `scripts/bench/`, `scripts/hermes/`, … | Grouped tooling scripts (see `scripts/README.md`)              |
| `tests/unit/`                                            | Mirrors desktop layout (`process/`, `renderer/`, `common/`, …) |

## Adding features

- **Hermes / managed CLI**: `process/services/hermes/` (including `capabilities/` sync), `process/services/agentKeys/` (sc → Hermes/OpenClaw credential sync), `bridge/product/hermesBridge.ts`, types in `common/types/hermesRuntime.ts` — see [sc-platform-enhancements.md](../features/sc-platform-enhancements.md#hermes--sc-capabilities-mcp-plugins-app-connections-skills)
- **GitHub skill market**: `process/services/githubSkills/`, `bridge/product/githubSkillsBridge.ts`, UI in `renderer/pages/settings/components/skillsMarket/` — see [sc-platform-enhancements.md](../features/sc-platform-enhancements.md)
- **App connections**: `process/services/integrations/`, `bridge/product/integrationsBridge.ts`, UI in `renderer/pages/settings/components/appConnections/` — see [integrations-p0.md](../features/integrations-p0.md)
- **New Electron IPC**: `process/bridge/<domain>/`, register in `bridge/index.ts`, expose in preload + `ipcBridge`
- **New backend API**: extend `common/adapter/ipcBridge.ts` (or split into `common/adapter/ipc/` modules re-exported from `ipcBridge`)
