# Integrations P0 (app connections)

## Startup (sc desktop)

- Default UI language: **zh-CN** (`i18n-config.json` `defaultLanguage`).
- Shell window opens while aioncore starts; renderer shows a loading splash instead of a blank page.
- If aioncore is missing (common in dev without `resources/bundled-aioncore`), a dismissible banner explains degraded mode; **App connections** IPC still works.

## User experience (clean install)

1. **Configure app** — Open **Capabilities → App connections**, click **Configure app** on a card.
   - Follow **Connection steps** in the modal.
   - Click **Copy sc permission list** and paste into the platform bulk-permission UI.
   - Enter **App ID / App Key** and **App Secret** from your open-platform console. Saved locally (`vault.dat`).
2. **Connect** — Opens the **system browser** for OAuth. Account tokens stay on this device (no manual session paste).
3. **Sync / actions** — Hermes (and other agents with `sc_app_connections` MCP) can call integration tools after connect, for example:
   - **Feishu** — send IM (`integrations_send_feishu_message`), create/write Bitable, one-shot table + notify
   - **Email** — list recent messages (`integrations_list_recent_emails`), send plain-text mail (`integrations_send_email`)
   - **Taobao → Feishu** — demo order sync to Bitable
   - **Douyin** — publish from a local video file

See [connector-oauth-setup.md](./connector-oauth-setup.md) for per-platform permission lines and console URLs.

## UI components

| Path                                                                             | Role                           |
| -------------------------------------------------------------------------------- | ------------------------------ |
| `renderer/pages/settings/components/appConnections/AppConnectionsTab.tsx`        | Tab layout, connect/disconnect |
| `renderer/pages/settings/components/appConnections/ConnectorCard.tsx`            | Per-platform card              |
| `renderer/pages/settings/components/appConnections/ConnectorOAuthAppModal.tsx`   | App credentials modal          |
| `renderer/pages/settings/components/appConnections/ConnectorOAuthSetupSteps.tsx` | Steps + copy permissions       |
| `common/config/connectorOAuthSetup.ts`                                           | Permission clipboard strings   |
| `process/services/integrations/oauthAppConfig.ts`                                | Save/load user app credentials |
| `process/services/integrations/connect.ts`                                       | Browser OAuth after app config |

## Optional enterprise build

Release builds may inject `SC_BUILTIN_*` env vars; user-local app config takes precedence when both exist.

## Redirect URI

`http://127.0.0.1:<port>/callback` — register loopback in each platform app.

## Tests

```bash
node scripts/ensure-electron.mjs
bun run package
bunx tsx scripts/integrations/smoke-integrations.ts
bun run test tests/unit/process/integrations/integrationsService.test.ts
bun run test tests/unit/process/services/integrations/service.email.test.ts
bun run test tests/unit/common/connectorOAuthSetup.test.ts
E2E_DEV=1 bunx playwright test tests/e2e/specs/app-connections.e2e.ts
E2E_DEV=1 bunx playwright test tests/e2e/specs/hermes-feishu-agent.e2e.ts
```
