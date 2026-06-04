# Connector OAuth setup (app credentials + permissions)

End users configure **their own** open-platform apps in **Settings → Capabilities → App connections**. The UI matches the Accio-style flow: numbered steps, **Copy sc permission list**, then App ID / Secret fields, then **Connect** for browser OAuth.

Source of truth for clipboard text: `packages/desktop/src/common/config/connectorOAuthSetup.ts`.

## Flow

```text
Configure app (modal)
  → Copy permission list → paste in platform console
  → Enter App ID / Secret → Save (local vault)
Connect (card)
  → Browser OAuth → tokens in vault
```

## Per-platform permission lists

### Feishu (`feishu`)

Console: https://open.feishu.cn/app

Paste into **Permission management → Batch enable** (one scope per line):

```text
auth:user.id:read
bitable:app
base:app:create
base:record:create
base:record:read
contact:user.base:readonly
im:message
```

Used for: OAuth sign-in, Bitable create/write, IM messages.

Register redirect URL in **Security settings → Redirect URL**: `http://127.0.0.1:4098/callback` (fixed port — required for browser OAuth).

Optional field in modal: **Bitable app token** (`bitableAppToken`) for target multidimensional table when appending to an existing table only.

### Taobao (`taobao`)

Console: https://open.taobao.com/

API package / permission line:

```text
taobao.trades.sold.get
```

Used for: `taobao.trades.sold.get` in sync P0.

OAuth redirect: `http://127.0.0.1:<port>/callback`.

### Douyin (`douyin`) — one-click creator connect

End users **do not** create open-platform apps. They click **Connect** and authorize their **Douyin creator account** in the browser.

Built-in app credentials: `SC_BUILTIN_DOUYIN_CLIENT_KEY` / `SC_BUILTIN_DOUYIN_CLIENT_SECRET`.

OAuth scopes (requested at connect):

```text
user_info
item.comment
h5.share
```

| Capability      | Scope / API                                           |
| --------------- | ----------------------------------------------------- |
| Account profile | `user_info` → `/oauth/userinfo/`                      |
| Comment stats   | `item.comment` → `/item/comment/list/`                |
| Publish (H5)    | `h5.share` — platform may restrict legacy upload APIs |

Note: Douyin retired **video.create.bind** (代投稿) lab APIs in 2024; prefer H5 publish where direct upload is blocked.

### DingTalk (`dingtalk`)

Console: https://open-dev.dingtalk.com/

OAuth scopes (not Feishu-style API batch permissions):

```text
openid
corpid
```

Used for: OAuth P0 (notify path is log-only in P0).

Register redirect URL in **Dev config → Security settings**: `http://127.0.0.1:<port>/callback`.

App credentials are **AppKey / AppSecret** (OAuth `client_id` / `client_secret`).

### Email (`email`) — one-click connect (no manual Google Cloud setup)

Email uses **Connect email** modal in the app (not the open-platform wizard):

| Provider                | Flow                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Gmail**               | Built-in Google OAuth (`SC_BUILTIN_GOOGLE_CLIENT_ID` / `SECRET` at build time) → browser Google sign-in → list recent mail + send plain-text email |
| **NetEase (163 / 126)** | Click Connect → browser NetEase Mail sign-in → client authorization code → IMAP verify; send via SMTP (Accio-style modal, no OAuth app setup)  |

Gmail OAuth scopes:

```text
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/gmail.send
```

If Gmail was connected before send support shipped, disconnect and reconnect once so the token includes `gmail.send`.

NetEase: IMAP read (`imap.163.com`, `imap.126.com`, …); SMTP send (`smtp.163.com`, `smtp.126.com`, …).

## Redirect URI

OAuth callback: `http://127.0.0.1:<port>/callback` (dynamic port). Register loopback / 127.0.0.1 in each platform app settings where required.

Constant: `OAUTH_LOOPBACK_REDIRECT_URI` in `connectorOAuthSetup.ts`.

## Related docs

- [integrations-p0.md](./integrations-p0.md) — connectors, sync, tests
- [sc-platform-enhancements.md](./sc-platform-enhancements.md) — sc Agents, Skills market, app connections entry

## Tests

```bash
bun run test tests/unit/common/connectorOAuthSetup.test.ts
```
