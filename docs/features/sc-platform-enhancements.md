# sc platform enhancements (Agents, API keys, Skills market)

This document describes **sc-branded** desktop UX added on top of the upstream AionUi shell. It complements [desktop-layout.md](../architecture/desktop-layout.md).

## Product branding

| Item                | Value                                                           |
| ------------------- | --------------------------------------------------------------- |
| Display name        | `sc` (see `packages/desktop/src/common/config/productBrand.ts`) |
| Local app data      | `%LocalAppData%\sc` on Windows                                  |
| Sidebar / title bar | Text logo **sc** replaces **AionUi**                            |

Runtime data (Hermes managed venv, GitHub skill cache) lives under the `sc` local folder.

## Agents settings (`/settings/agent`)

### Quick API key setup

- Component: `ApiKeyQuickConfigCard.tsx`
- Lists model providers missing `api_key`
- Inline modal saves via `ipcBridge.mode.updateProvider`
- Link to full **Models** settings (`/settings/model`)

### Uninstalled agents (same card style as detected)

Uninstalled agents (e.g. Hermes) use the same grid card as Cursor / Claude Code (`AgentCard` with `type: 'notInstalled'`):

- Status text: **未安装** / **Not installed**
- **One-click install** button appears on **hover** only (no dashed “special” card)
- `HermesAgentInstallCard.tsx` sits in the detected-agents row alongside other agents

When Hermes is **not** installed (managed or local):

1. **Hermes runtime card** — primary action _One-click install to sc_
2. **Hermes agent install card** in the detected-agents grid — hover to install
3. Install wizard uses existing `ipcBridge.runtime.installHermes` (PyPI + bundled Python)

Managed paths: `%LocalAppData%\sc\runtimes\hermes`.

**Managed install stages (one-click wizard)**

| Stage   | What sc does                                                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------- |
| Python  | Bundled/bootstrapped CPython + isolated venv under `runtimes\hermes\venv`                                      |
| Hermes  | `pip install hermes-agent[acp,mcp]==<version>`                                                                 |
| ACP     | Smoke `hermes acp` — chat/file/terminal tools                                                                  |
| Browser | `hermes acp --setup-browser --yes` — Node + Playwright Chromium under `runtimes\hermes\home` (~400MB download) |

- **Windows terminal:** uses **PowerShell/cmd**; **WSL is not required**.
- **GUI desktop control** (screen capture, clicking arbitrary apps) is **out of scope** for managed Hermes.
- Set `SC_HERMES_SKIP_BROWSER_SETUP=1` to skip the browser stage (E2E defaults to this; smoke tests run the full path unless skipped).
- Manifest fields: `browserToolsReady`, `browserToolsInstalledAt`; marker file `home/.sc-browser-tools-ready`.

### Hermes + sc model providers (Guid / conversations)

Hermes does **not** read model API keys from its own `config.yaml` at conversation time. sc resolves the user’s **Settings → Model** provider when creating a Hermes ACP conversation.

| Layer               | Path / mechanism                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Guid model picker   | `GuidModelSelector.tsx`, `resolveScProviderModel.ts`                                                               |
| Conversation create | `extra.model: { provider_id, model }` via `ipcBridge.ts` → aioncore                                                |
| Hermes ACP label    | `openai-api/<model>` is **OpenAI-compatible protocol**, not OpenAI the vendor                                      |
| Runtime credentials | `process/services/agentKeys/syncScProvidersToAgents.ts` → `hermes/home/.env` (`OPENAI_API_KEY`, `OPENAI_BASE_URL`) |

**Credential sync triggers**

- App startup (`packages/desktop/src/index.ts`)
- Model provider create/update (`ModelModalContent.tsx`)
- Agent API key quick config (`AgentApiConfigModal.tsx`, `ApiKeyQuickConfigCard.tsx`)
- Guid send when backend is `hermes` (`useGuidSend.ts` → `syncScProviderToHermes`, background — does not block navigation)

sc does **not** write Hermes `config.yaml` for provider routing. Only runtime `.env` keys are updated so the managed CLI can reach the correct upstream.

**Managed Hermes home config (since sc sync):** when sc pushes provider credentials, it also writes `HERMES_HOME/config.yaml`:

| Key        | Example         | Purpose                                                                     |
| ---------- | --------------- | --------------------------------------------------------------------------- |
| `provider` | `openai-api`    | Hermes runtime provider (OpenAI-compatible protocol, not OpenAI the vendor) |
| `model`    | `mimo-v2.5-pro` | **Bare** upstream model id sent to MiMo/OpenAI-compatible APIs              |

Do **not** store `model: openai-api/mimo-v2.5-pro` in config — MiMo rejects prefixed ids (`400 Not supported model`).

**Conversation create rules (Hermes ACP)**

- Attach sc provider on `extra.model` (not top-level `model` — aioncore rejects that for ACP).
- Do **not** set `extra.current_model_id` to `openai-api/<model>` on create. Hermes forwards that string to upstream chat APIs; providers such as Xiaomi MiMo expect bare ids like `mimo-v2.5-pro`.
- Use `resolveHermesConversationCreateModelId()` (returns `undefined`); UI may still show `openai-api/...` from Hermes handshake — that is display-only.

**Xiaomi MiMo (Settings → Model → MiMo)**

| Access mode     | Base URL                                  | Key format |
| --------------- | ----------------------------------------- | ---------- |
| 按量 API        | `https://api.xiaomimimo.com/v1`           | `sk-…`     |
| 订阅 Token Plan | `https://token-plan-cn.xiaomimimo.com/v1` | `tp-…`     |

`AddPlatformModal.tsx` auto-selects Token Plan when the API key starts with `tp-`. Mismatch (e.g. `tp-` key + 按量 URL) causes upstream `401 Invalid API Key`.

**Verification (dev)**

```bash
bun run package
bun scripts/hermes/verify-hermes-api-chat.ts
E2E_DEV=1 bun run test:e2e -- tests/e2e/specs/hermes-openclaw-runtime.e2e.ts -g "Hermes chat"
```

Expect Hermes `agent.log`: `base_url=https://token-plan-cn.xiaomimimo.com/v1`, `model=mimo-v2.5-pro`, and a successful `Turn ended`.

### Hermes + sc capabilities (MCP, plugins, app connections, skills)

sc mirrors **Capabilities** settings into managed `HERMES_HOME` so Hermes can use the same tools as other agents.

| sc source                                       | Hermes target                              | Mechanism                                                                                 |
| ----------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Enabled MCP servers (`/capabilities?tab=tools`) | `config.yaml` → `mcp_servers`              | `process/services/hermes/capabilities/syncScCapabilitiesToHermes.ts`                      |
| App connections                                 | `mcp_servers.sc_app_connections` stdio MCP | `process/resources/builtinMcp/scIntegrationsServer.ts` → `builtin-mcp-sc-integrations.js` |
| Google Chrome CDP bootstrap                     | `mcp_servers.sc_browser` stdio MCP         | `process/resources/builtinMcp/scBrowserServer.ts` → `builtin-mcp-sc-browser.js`           |
| Chrome page automation (CDP tools)              | `mcp_servers.sc_chrome_devtools` (npx)     | `chrome-devtools-mcp` with `--browser-url=http://127.0.0.1:9222`                          |

**Tool routing (no per-message prompt injection):**

- sc does **not** prepend `【sc 飞书任务】` or other routing boilerplate to user messages.
- Hermes picks `integrations_*` tools from the synced MCP catalog using each tool's description and the user's natural-language request.
- **Browser / Chrome:** call `sc_browser` `browser_ensure_chrome` first, then **chrome-devtools** MCP (`list_pages`, `navigate_page`, `take_snapshot`, `evaluate_script`, …). Optional `sc-browser-control` skill under `HERMES_HOME/skills/` documents this flow. Port **9222** is the user's Google Chrome; port **9230** is sc Electron UI debugging only.
- Optional `sc-app-connections` skill under `HERMES_HOME/skills/` only points agents at MCP; it is not auto-injected on every message.
- Guid may block send when Feishu is mentioned but not connected (`feishuIntegrationPreflight.ts`); that is a UX guard only.

**Feishu MCP tools (Accio-like, via sc app connections — not `@openclaw/feishu`):**

| Tool                                       | Purpose                                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `integrations_feishu_bitable_and_notify`   | One-shot: create Bitable, write rows, send share link in Feishu IM                        |
| `integrations_send_feishu_message`         | Send text to a Feishu chat (needs `defaultChatId` in OAuth app extra or `receive_id` arg) |
| `integrations_write_feishu_bitable`        | Write agent-organized rows to Feishu Bitable (`records_json`)                             |
| `integrations_list_connectors`             | List connector status before first integration call in a turn                             |
| `integrations_run_taobao_feishu_sync`     | Demo sync: Taobao orders → Bitable                                                        |
| `integrations_start_feishu_oauth`         | Connect Feishu via bundled lark-cli device flow (blocks until authorized)                 |
| `integrations_create_feishu_bitable`      | Create a new Feishu Bitable and write rows                                                |

**Browser MCP tools (Google Chrome via CDP):**

| Tool / server              | Purpose                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| `browser_ensure_chrome`    | Launch or attach to Chrome with `--remote-debugging-port` (default 9222) |
| `browser_get_cdp_status`   | Check whether CDP is reachable before automation                        |
| chrome-devtools MCP tools  | Page automation after CDP is ready (`navigate_page`, `take_snapshot`, …) |

**Email MCP tools (Gmail OAuth or NetEase auth code):**

| Tool                               | Purpose                                                          |
| ---------------------------------- | ---------------------------------------------------------------- |
| `integrations_list_recent_emails`  | List recent message summaries (subject / from)                   |
| `integrations_send_email`          | Send plain-text email (`to`, `subject`, `body`)                  |

Feishu E2E audit log (simulated API): `%LocalAppData%\\sc\\integrations\\feishu-e2e-audit.jsonl`. UI E2E: `tests/e2e/specs/hermes-feishu-agent.e2e.ts` (natural-language prompt, no `【sc 飞书任务】` in chat).

| Skills market / Accio plugins | `HERMES_HOME/skills/sc-*` junctions | `syncScSkillsToHermes.ts` links dirs containing `SKILL.md` |

**Sync triggers**

- App startup (`syncScProvidersToAgents` also calls `syncScCapabilitiesToHermes`)
- MCP create/update/delete/toggle (`useMcpServerCRUD.ts`)
- App connection connect/disconnect (`integrationsBridge.ts`)
- Accio plugin install/uninstall (`accioPluginsService.ts`)
- Guid send when backend is `hermes` (`useGuidSend.ts`, background refresh — navigation is not blocked)

**IPC**

- `runtime.syncScCapabilitiesToHermes` — manual or renderer best-effort refresh

**Verification (dev)**

```bash
node scripts/build/build-mcp-servers.js
bun run test tests/unit/common/feishuIntegrationPreflight.test.ts
bun run test tests/unit/process/services/hermes/syncScCapabilitiesToHermes.test.ts
bun run smoke:integrations
bun scripts/hermes/verify-hermes-capabilities-sync.ts
E2E_DEV=1 bun run test:e2e:integrations
```

After sync, `%LocalAppData%\\sc\\runtimes\\hermes\\home\\config.yaml` should contain `mcp_servers:` with `sc_app_connections` and enabled sc MCP entries. The verify script also runs `hermes mcp test sc_app_connections` — this must pass (requires `hermes-agent[mcp]` in the managed venv). New Hermes conversations pick up MCP after sync (restart the conversation if tools were added mid-session).

**Prerequisites**

- Managed Hermes must include the Python MCP client extra (`hermes-agent[acp,mcp]`). Without it, `config.yaml` sync succeeds but Hermes cannot connect to MCP servers and may incorrectly suggest third-party plugins such as `@openclaw/feishu`.
- Connect platforms in **sc → 能力扩展 → 应用授权** before asking Hermes to send Feishu messages, send email, or run sync jobs.
- A stuck **正在处理中** timer usually means the ACP turn never received an end signal — click **Stop**, then start a **new** Hermes conversation after capabilities sync.

**Note:** Hermes reads MCP from its own config at process start. sc-owned `mcp_servers` entries are rewritten on each sync; manual edits under that block may be overwritten.

### Agent market

The **Install from Market** banner and `AgentHubModal` are enabled in production builds (not dev-only). Hub agents install through the existing backend hub API.

## Capabilities → Skills (`/settings/capabilities?tab=skills`)

### Skills markets (three tabs)

Component: `renderer/pages/settings/components/skillsMarket/SkillsMarketsSection.tsx`

| Tab             | Component                   | Purpose                                                                      |
| --------------- | --------------------------- | ---------------------------------------------------------------------------- |
| **CLI / Local** | `ExternalSkillsSection.tsx` | Original market: scan Codex/Claude/Cursor dirs, import one/all, custom paths |
| **Codex**       | `CodexSkillsMarket.tsx`     | Curated OpenAI/Codex skills from GitHub (`getCodexFeatured`)                 |
| **GitHub**      | `GitHubSkillsMarket.tsx`    | Community featured list + GitHub search                                      |

The GitHub tab does **not** replace the CLI/local market.

### GitHub & Codex pull/update rules

| Layer       | Path                                             |
| ----------- | ------------------------------------------------ |
| IPC         | `common/adapter/ipcBridge.ts` → `githubSkills.*` |
| Main bridge | `process/bridge/product/githubSkillsBridge.ts`   |
| Service     | `process/services/githubSkills/`                 |

**Features**

- Curated **popular** skills (`featuredSkills.ts`, `codexFeaturedSkills.ts`)
- **Search**: local filter on featured lists + GitHub repo search; code search when `GITHUB_TOKEN` / `GH_TOKEN` is set
- After search, UI shows results only (no fallback to featured list)
- **Pull** — enabled only when **not** installed; label becomes “Pulled” when installed
- **Update** — enabled only when **already** pulled (tracked in manifest)
- Cache manifest: `%LocalAppData%\sc\skills-market/manifest.json`

**IPC methods**

- `githubSkills.getFeatured`
- `githubSkills.getCodexFeatured`
- `githubSkills.search({ query })`
- `githubSkills.install(ref)`
- `githubSkills.update(ref)`
- `githubSkills.listInstalled`

## Capabilities → App connections (`/settings/capabilities?tab=connections`)

Cross-platform data connectors (Taobao, Feishu, Douyin, DingTalk, Gmail, …). See [integrations-p0.md](./integrations-p0.md) and [connector-oauth-setup.md](./connector-oauth-setup.md).

| Layer            | Path                                                                     |
| ---------------- | ------------------------------------------------------------------------ |
| UI               | `renderer/pages/settings/components/appConnections/`                     |
| Permission lists | `common/config/connectorOAuthSetup.ts`                                   |
| Main             | `process/services/integrations/`, `bridge/product/integrationsBridge.ts` |
| IPC              | `integrations.*` in `common/adapter/ipcBridge.ts`                        |

**User flow:** Configure app (steps + **Copy sc permission list**) → Save App ID/Secret → **Connect** (browser OAuth) → ask Hermes in natural language (e.g. send Feishu IM, email someone, Taobao → Feishu sync).

## i18n

New keys under `settings.skillsHub.githubMarket`, `settings.apiKeyQuick`, `settings.appConnections.oauthApp`, and updated `settings.runtimeManagement` / `agentManagement` in **zh-CN** and **en-US**.

Run after editing locales:

```bash
bun run i18n:types
node scripts/check-i18n.js
```

## Testing notes

- GitHub search requires network; unauthenticated API rate limits apply.
- Skill pull needs write access to user skills dir (backend import API).
- Hermes install smoke: `bunx tsx scripts/hermes/smoke-hermes-runtime.ts`
- Hermes + sc model API chat: `bun scripts/hermes/verify-hermes-api-chat.ts` (reads MiMo provider from dev DB, no hardcoded provider id)
- Unit: `bun run test tests/unit/common/mapScProvidersToAgentEnv.test.ts`
