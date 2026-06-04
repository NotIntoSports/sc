# Hermes Runtime — 安装包客户端完整验收流程

**受众：** 执行测试的智能体 / QA（按步骤操作并填写报告）  
**目标：** 从源码构建 **Windows 安装包（NSIS）** → 安装 → 在 **已安装的 AionUi 客户端** 中完成 Runtime Manager（Hermes V1.0）验收。  
**规格对照：** `AionUi-Runtime-Manager-SPEC.md` §12（V1.0 验收标准）  
**代码范围：** `packages/desktop/`（Electron 客户端），非后端服务。

> **sc 开发版路径：** UI 品牌为 **sc**，本地数据在 `%LocalAppData%\sc`（托管 Hermes：`...\sc\runtimes\hermes`）。安装包仍可能显示 **AionUi** 可执行文件名，但 dev / 冒烟脚本默认读写 **sc** 目录。详见 [sc-platform-enhancements.md](../features/sc-platform-enhancements.md)。

---

## 0. 执行约定（智能体必读）

| 规则         | 说明                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| **最终形态** | 必须使用 **安装后的客户端**（开始菜单 / 桌面快捷方式启动），不要用 `bun start` 代替最终验收。                   |
| **记录**     | 每一步标注 `PASS` / `FAIL` / `SKIP` + 简短证据（命令输出、路径、截图文件名）。                                  |
| **失败即停** | 阻塞性 `FAIL` 后记录日志，进入 [§9 排错](#9-排错)，不要跳步假装通过。                                           |
| **网络**     | 托管安装/更新需要访问 `pypi.org`、`python.org`（若未预置 bundled-python）。                                     |
| **时间**     | 首次托管安装约 5–15 分钟；完整流程含打包约 30–90 分钟。                                                         |
| **不要**     | 不要 `git push`；不要修改 git config；不要跳过 `prepare:bundled-python` 就声称验证了「免装 Python」安装包路径。 |

**报告模板：** 见 [§10 验收报告模板](#10-验收报告模板)。

---

## 1. 环境与前置

### 1.1 硬件 / 系统

- **OS：** Windows 10/11 x64（与 `win32-x64` bundled Python 一致）
- **磁盘：** 建议 ≥ 5 GB 空闲（构建 `out/` + 安装 + 托管 venv）
- **权限：** 能安装 NSIS 包、写 `%LOCALAPPDATA%\AionUi`

### 1.2 开发工具（构建机）

在仓库根目录 `E:\ai\sc`（或你的 clone 路径）：

| 工具    | 版本要求                           |
| ------- | ---------------------------------- |
| Node.js | ≥ 22                               |
| bun     | 已安装（[bun.sh](https://bun.sh)） |
| Git     | 能检出待测 commit                  |

```powershell
cd E:\ai\sc
node -v
bun -v
git rev-parse --short HEAD
```

记录 commit SHA：`________`

### 1.3 可选：本机 Hermes CLI（§12.1 专用）

若需验证「本机已装 Hermes」场景，在 **测试前** 于 PATH 安装官方 Hermes CLI，并确认：

```powershell
hermes version
```

无本机 CLI 时，§12.1 标 `SKIP`（不影响托管主路径）。

### 1.4 建议的「干净托管」状态（§12.2 / 全新安装场景）

**二选一：**

- **A. 全新用户模拟（推荐）：** 卸载旧 AionUi 后删除（若存在）  
  `%LOCALAPPDATA%\AionUi\runtimes\hermes`  
  以及需要重置时的整个 `%LOCALAPPDATA%\AionUi`（会清配置，慎用）。
- **B. 保留数据回归：** 保留 `runtimes\hermes\home`，仅卸载托管二进制（见 UI「卸载托管」）。

记录所选方案：`A` / `B`

---

## 2. 阶段一 — 仓库质量门禁（构建前）

在仓库根执行：

```powershell
cd E:\ai\sc
bun install
bunx tsc --noEmit
bun run test -- tests/unit/process/services/hermes
bun run smoke:hermes
bun run smoke:hermes:accept
```

| 步骤                  | 期望                               |
| --------------------- | ---------------------------------- |
| `tsc`                 | 退出码 0                           |
| Hermes 单元测试       | 全部通过                           |
| `smoke:hermes`        | 输出 `[smoke] OK`                  |
| `smoke:hermes:accept` | 输出 `ALL AUTOMATED CHECKS PASSED` |

> 说明：冒烟脚本在**仓库 Node 环境**下调用主进程 Hermes 逻辑，与安装包 UI 互补；**不能替代** §5 安装包 UI 验收。

---

## 3. 阶段二 — 构建 Windows 安装包

### 3.1 准备内置 Python（安装包必需）

```powershell
cd E:\ai\sc
bun run prepare:bundled-python
```

**验证：**

```powershell
Test-Path "E:\ai\sc\resources\bundled-python\win32-x64\python.exe"
Test-Path "E:\ai\sc\resources\bundled-python\win32-x64\manifest.json"
```

两者均应为 `True`。目录内应有 `virtualenv`（脚本会 `pip install virtualenv`）。

### 3.2 编译并打包

```powershell
cd E:\ai\sc
bun run build-win:x64
```

或仅当前架构：

```powershell
bun run dist:win
```

**耗时：** 首次通常 10–40+ 分钟（含 electron-vite + electron-builder）。

### 3.3 定位产物

根 `package.json` 的 `version`（例如 `2.1.7`）决定文件名。

| 产物                      | 典型路径                                    |
| ------------------------- | ------------------------------------------- |
| **NSIS 安装程序（主测）** | `E:\ai\sc\out\AionUi-<version>-win-x64.exe` |
| 便携 zip                  | `E:\ai\sc\out\AionUi-<version>-win-x64.zip` |
| 未打包目录（仅调试）      | `E:\ai\sc\out\win-unpacked\AionUi.exe`      |

记录实际安装包路径：`________`

### 3.4 验证安装包内含 bundled-python（构建后、安装前）

```powershell
$unpacked = "E:\ai\sc\out\win-unpacked"
Test-Path "$unpacked\resources\bundled-python\win32-x64\python.exe"
```

若为 `False`，**不要继续 UI 验收** — 修复 `prepare:bundled-python` 与 `electron-builder.yml` 的 `extraResources` 后重新 `dist:win`。

---

## 4. 阶段三 — 安装客户端

1. **关闭** 所有正在运行的 AionUi / Electron 实例。
2. 双击 `AionUi-<version>-win-x64.exe`（NSIS）。
3. 安装向导：可选自定义目录（记下路径，默认多在 `C:\Users\<user>\AppData\Local\Programs\AionUi` 或 `C:\Program Files\AionUi`）。
4. 勾选创建桌面快捷方式（若有）。
5. 完成安装后，用 **快捷方式或开始菜单** 启动 **AionUi**（不要从仓库 `bun start` 启动）。

**验证安装目录资源：**

将 `<InstallDir>` 替换为实际安装路径：

```powershell
$installDir = "C:\Users\<YOU>\AppData\Local\Programs\AionUi"  # 按实际修改
Test-Path "$installDir\resources\bundled-python\win32-x64\python.exe"
Test-Path "$installDir\AionUi.exe"
```

| 检查项                                               | 期望 |
| ---------------------------------------------------- | ---- |
| `AionUi.exe` 存在                                    | PASS |
| `resources\bundled-python\win32-x64\python.exe` 存在 | PASS |

---

## 5. 阶段四 — 安装后无头校验（仍用已安装应用写入的数据）

在**已用安装包完成至少一次「安装到 AionUi」之后**，可在仓库根运行（读写 `%LOCALAPPDATA%\AionUi\runtimes\hermes`）：

```powershell
cd E:\ai\sc
powershell -ExecutionPolicy Bypass -File scripts\hermes\verify-hermes-managed.ps1
```

**期望：** `OK: managed Hermes smoke checks passed.`

若尚未在 UI 中安装托管 Hermes，此脚本会失败 — 先完成 [§6.2](#62-托管安装-ui)。

---

## 6. 阶段五 — 已安装客户端 UI 验收（核心）

### 6.1 进入 Hermes 运行时设置

1. 启动 **已安装的** AionUi。
2. 打开 **设置** → **Agent / 智能体**（路由：`#/settings/agent`）。
3. 在 **本地智能体** 页签顶部找到 **「Hermes Agent 运行时」** 卡片（`HermesRuntimeCard`）。

**期望：** 卡片可见，文案为 i18n（中/英取决于系统语言）。

### 6.2 托管安装（UI）— 对应 SPEC §12.2

**前置：** 本机 **未** 依赖系统 Python；托管尚未安装或已按 §1.4 清理。

| 步骤 | 操作                                                                    | 期望                                                                                           |
| ---- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1    | 确认 **Active / 活动来源** 为「未安装」或类似                           | PASS                                                                                           |
| 2    | 点击 **「安装到 AionUi（推荐）」**                                      | 弹出安装向导                                                                                   |
| 3    | 在向导中确认并开始安装                                                  | 进度条分阶段（Python → Hermes → ACP → Browser）/ 日志滚动，无立即报错                          |
| 4    | 等待完成（Python+Hermes 数分钟；Browser 另需下载 ~400MB，可能再数分钟） | 向导关闭，卡片显示 **Managed / 托管** + 版本号 + **Browser tools: Ready**（若 bootstrap 成功） |
| 5    | 点击 **「打开数据目录」**                                               | 资源管理器打开 `%LOCALAPPDATA%\AionUi\runtimes\hermes\home`                                    |

**磁盘验证：**

```powershell
$root = "$env:LOCALAPPDATA\sc\runtimes\hermes"
Test-Path "$root\manifest.json"
Test-Path "$root\venv\Scripts\hermes.exe"
Test-Path "$root\home\.sc-browser-tools-ready"   # optional: browser bootstrap succeeded
Get-Content "$root\manifest.json" | Select-Object -First 8
```

**Browser bootstrap (optional verify):**

```powershell
$env:HERMES_HOME = "$env:LOCALAPPDATA\sc\runtimes\hermes\home"
& "$env:LOCALAPPDATA\sc\runtimes\hermes\venv\Scripts\hermes.exe" acp --setup-browser --yes
```

Only needed if managed install reported browser tools missing (network timeout). Normal installs run this automatically unless `SC_HERMES_SKIP_BROWSER_SETUP=1`.

**日志（失败时）：**

- `%LOCALAPPDATA%\AionUi\runtimes\hermes\logs\install.log`

### 6.3 目录隔离 — 对应 SPEC §12.3

```powershell
# 托管 home（AionUi）
$managedHome = "$env:LOCALAPPDATA\AionUi\runtimes\hermes\home"
# 常见本机 Hermes 默认 home（若存在）
$globalHome = "$env:LOCALAPPDATA\hermes"
$managedHome
$globalHome
```

| 检查项                                                     | 期望 |
| ---------------------------------------------------------- | ---- |
| 托管 `home` 在 `...\AionUi\runtimes\hermes\home`           | PASS |
| 默认策略下，安装托管 **不会** 清空 `$globalHome`（若存在） | PASS |

### 6.4 本机会话 — 对应 SPEC §12.1（可选）

**前置：** PATH 上有 `hermes`（§1.3）。

| 步骤 | 操作                                                          | 期望                           |
| ---- | ------------------------------------------------------------- | ------------------------------ |
| 1    | 在卡片中将来源设为 **「强制本机」**                           | Active = Local                 |
| 2    | 新建对话，选择 **backend 为 `hermes`** 的智能体（若列表中有） | 能创建会话                     |
| 3    | 发送一条简单消息（如 `ping`）                                 | 有回复或明确错误（非静默挂死） |

无 Hermes 智能体条目时：记录 `SKIP`，并在报告中说明 `/api/agents` 是否返回 `hermes`。

### 6.5 托管会话 — 对应 SPEC §12.2 对话

**前置（sc 模型）：** 在 **设置 → 模型** 中配置至少一个带 API Key 的 provider。若使用 **小米 MiMo 订阅 Token Plan**，须选「订阅 Token Plan」且 Base URL 为 `https://token-plan-cn.xiaomimimo.com/v1`（Key 为 `tp-…`）；按量 API 使用 `https://api.xiaomimimo.com/v1`（Key 为 `sk-…`）。详见 [sc-platform-enhancements.md](../features/sc-platform-enhancements.md#hermes--sc-model-providers-guid--conversations)。

| 步骤 | 操作                                                     | 期望                                                                                                                    |
| ---- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1    | 来源设为 **自动** 或 **强制托管**                        | Active = Managed                                                                                                        |
| 2    | Guid 选择 **Hermes**，在模型选择器选已配置的 sc provider | 能创建会话                                                                                                              |
| 3    | 发送一条简单消息（如「现在时间是多少」）                 | 有 AI 回复；`agent.log` 中 `base_url` 与 provider 一致，`model=mimo-v2.5-pro`（非 `openai-api/mimo-v2.5-pro` 发给上游） |

**说明：** 对话依赖 aioncore + sc 模型 provider + Hermes `.env` 凭证同步。界面上的 `openai-api/…` 是 Hermes 协议标签，不是 OpenAI 官方。若 Runtime 通过而对话失败，查 `%LocalAppData%\sc\runtimes\hermes\home\logs\agent.log` 区分 **凭证/URL FAIL** vs **模型 ID FAIL**。

### 6.6 检查更新 — 对应 SPEC §12.4

| 步骤 | 操作                                             | 期望                              |
| ---- | ------------------------------------------------ | --------------------------------- |
| 1    | 点击 **「检查更新」**                            | Toast：有更新 **或** 「已是最新」 |
| 2    | 若有 **主界面更新横幅**（`RuntimeUpdateBanner`） | 显示版本信息；可关闭或触发更新    |

**已知缺口（标为 KNOWN-GAP，非本流程 FAIL）：** 24h 定时轮询、`beta` 渠道 UI 可能未实现。

### 6.7 应用更新 — 对应 SPEC §12.4 / §12.5

**仅当检查更新显示有新版本时执行：**

| 步骤 | 操作                                           | 期望                                                   |
| ---- | ---------------------------------------------- | ------------------------------------------------------ |
| 1    | 点击 **「更新托管副本」** 或横幅上的更新       | 成功 Toast；`manifest.json` 中 `installedVersion` 变化 |
| 2    | 查看 `%LOCALAPPDATA%\AionUi\snapshots\hermes\` | 升级前应有快照目录（若实现了 backup）                  |

失败且存在快照时，在设置中验证 **回滚**（若 UI 暴露；否则用仓库 `smoke:hermes:accept` 已覆盖逻辑）。

### 6.8 重新安装托管

| 步骤 | 操作                                              | 期望                          |
| ---- | ------------------------------------------------- | ----------------------------- |
| 1    | 在 `home` 下创建标记文件（可选）`test-marker.txt` | —                             |
| 2    | 点击 **「重新安装托管」**                         | 成功；`hermes version` 仍可用 |
| 3    | 标记文件仍在                                      | PASS（§12.6 数据保留）        |

### 6.9 卸载托管（保留数据）— 对应 SPEC §12.6

| 步骤 | 操作                              | 期望                    |
| ---- | --------------------------------- | ----------------------- |
| 1    | 点击 **「卸载托管」**（保留数据） | 成功 Toast              |
| 2    | 验证 `venv` 已删除、`home` 仍在   | PASS                    |
| 3    | 再次 **「安装到 AionUi」**        | 成功；`home` 内数据仍在 |

### 6.10 安装包卸载（可选）

控制面板卸载 AionUi → 确认快捷方式移除。  
**注意：** 卸载程序 **不一定** 删除 `%LOCALAPPDATA%\AionUi`；记录实际行为。

---

## 7. 阶段六 — SPEC §12 对照清单

| ID  | SPEC §12 要求                           | 验证方式           | 结果 |
| --- | --------------------------------------- | ------------------ | ---- |
| R1  | 本机已装 Hermes：显示「本机」且会话正常 | §6.4               |      |
| R2  | 本机未装：一键托管安装成功，可对话      | §6.2 + §6.5        |      |
| R3  | 托管目录与 `%LocalAppData%\hermes` 隔离 | §6.3               |      |
| R4  | 有 PyPI 更新时可检查并升级              | §6.6 + §6.7        |      |
| R5  | 升级失败可回滚                          | §6.7 / 冒烟 accept |      |
| R6  | 卸载后重装，配置仍在 `home`             | §6.9               |      |

---

## 8. 阶段七 — 开发态自动化（非安装包，与 §6 互补）

### 8.1 API 级 Hermes + sc 模型

```powershell
cd E:\ai\sc
bun run package
bun scripts/hermes/verify-hermes-api-chat.ts
```

**期望：** 创建 Hermes ACP 会话成功；MiMo 上游返回回复；`agent.log` 含 `token-plan-cn.xiaomimimo.com`（Token Plan）或 provider 配置的 base_url。

### 8.2 Playwright（dev）

```powershell
$env:AIONUI_BACKEND_BIN="E:\ai\sc\out\win-unpacked\resources\bundled-aioncore\win32-x64\aioncore.exe"
$env:E2E_DEV=1
bun run test:e2e -- tests/e2e/specs/hermes-openclaw-runtime.e2e.ts -g "Hermes chat"
```

**期望：** Guid 选 Hermes 发消息后约 1 分钟内收到 AI 回复（清理对话步骤可能因 UI 选择器失败，不影响聊天本身）。

### 8.3 安装包 smoke（对比）

```powershell
bun run package
$env:E2E_PACKAGED=1
bun run test:e2e -- tests/e2e/specs/app-launch.e2e.ts
```

最终 NSIS 交付仍以 §4–§6 为准。

---

## 9. 排错

| 现象                                   | 可能原因                                              | 动作                                                                                               |
| -------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 安装向导立即失败                       | bundled-python 未打进包                               | 重做 §3.1–3.4                                                                                      |
| `No module named venv`                 | embed Python 未用 virtualenv                          | 确认 `prepare-bundled-python` 含 virtualenv；卡片「重新安装托管」                                  |
| 长时间卡住                             | PyPI/网络                                             | 查看 `install.log`；代理/防火墙                                                                    |
| 卡片一直「未安装」                     | IPC/主进程异常                                        | 安装版日志；开发版对比 `bun start`                                                                 |
| `verify-hermes-managed.ps1` 失败       | 未 UI 安装或路径错                                    | 先 §6.2                                                                                            |
| 对话无 Hermes 选项                     | agents 列表未包含 hermes                              | 记录 `/api/agents`；Runtime 与 Agent 注册分开验收                                                  |
| 401 Invalid API Key（MiMo）            | Token Plan Key（`tp-`）配了按量 URL，或 `.env` 未同步 | 设置 → 模型选「订阅 Token Plan」；重启或 Guid 发消息触发 sync；查 `home\.env` 的 `OPENAI_BASE_URL` |
| 400 Not supported model `openai-api/…` | 创建对话传了带前缀的 `current_model_id`               | 应只传 `extra.model`；上游模型名为 `mimo-v2.5-pro`                                                 |
| 界面显示 openai-api 但用的是小米       | 正常 — Hermes 协议标签                                | 以 `agent.log` 的 `base_url` 为准                                                                  |

**关键路径：**

| 用途            | sc 开发版                                          | 安装包（AionUi）                          |
| --------------- | -------------------------------------------------- | ----------------------------------------- |
| 托管根目录      | `%LOCALAPPDATA%\sc\runtimes\hermes`                | `%LOCALAPPDATA%\AionUi\runtimes\hermes`   |
| manifest        | `...\manifest.json`                                | 同左结构                                  |
| CLI             | `...\venv\Scripts\hermes.exe`                      | 同左                                      |
| Agent 日志      | `...\home\logs\agent.log`                          | 同左                                      |
| 运行时 `.env`   | `...\home\.env`                                    | 同左                                      |
| 安装日志        | `...\logs\install.log`                             | 同左                                      |
| 快照            | `%LOCALAPPDATA%\sc\snapshots\hermes\`              | `%LOCALAPPDATA%\AionUi\snapshots\hermes\` |
| 安装包内 Python | `<InstallDir>\resources\bundled-python\win32-x64\` |

---

## 10. 验收报告模板

```markdown
# Hermes 安装包验收报告

- 日期：
- 执行者：
- Git SHA：
- 安装包：AionUi-x.x.x-win-x64.exe
- 安装目录：
- 场景：□ 全新 (§1.4-A) □ 保留数据 (§1.4-B)

## 构建

- prepare:bundled-python: PASS/FAIL
- build-win / dist:win: PASS/FAIL
- unpacked bundled-python: PASS/FAIL

## 冒烟（仓库）

- smoke:hermes: PASS/FAIL
- smoke:hermes:accept: PASS/FAIL

## 安装包 UI

- §6.2 托管安装: PASS/FAIL
- §6.3 隔离: PASS/FAIL
- §6.4 本机会话: PASS/FAIL/SKIP
- §6.5 托管会话: PASS/FAIL
- §6.6 检查更新: PASS/FAIL
- §6.7 应用更新: PASS/FAIL/SKIP
- §6.8 重装托管: PASS/FAIL
- §6.9 卸载/重装保留数据: PASS/FAIL

## SPEC §12

- R1–R6: （填 PASS/FAIL/SKIP）

## 阻塞问题

1.

## 附件

- 截图：
- install.log 片段：
```

---

## 11. 参考命令速查

```powershell
# 仓库根
cd E:\ai\sc
bun run prepare:bundled-python
bun run build-win:x64
bun run smoke:hermes
bun run smoke:hermes:accept
powershell -File scripts\hermes\verify-hermes-managed.ps1

# 安装后路径
$env:LOCALAPPDATA + "\AionUi\runtimes\hermes"
```

**相关文档：**

- `docs/contributing/development.md` — `prepare:bundled-python`、Windows 安装说明
- `docs/architecture/desktop-layout.md` — Hermes 模块布局
- `tests/e2e/README.md` — Playwright 与 packaged/dev 区别

---

_文档版本：与 Hermes Runtime Manager V1.0 实现对齐；若 UI 文案或路由变更，请同步更新 §6 导航描述。_
