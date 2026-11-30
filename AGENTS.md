# AGENTS.md — proxy-plugins 工作指引 (OpenCode 时代)

本文件给 OpenCode 接手 agent 看。**更完整的历史背景、commit 列表、调试原理** 都在本地 `./HANDOFF.md` (网络副本: `https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/HANDOFF.md`)。

本文档**不是** handoff 的全文复述——只列"不看就会踩坑"的高信号事实 + 当前环境的具体工作流。

**仓库宪法是 `./README.md`**, 涉及 plugin 字段规范、URL 策略、侵权投诉邮箱。开工前**先读 README 再读 handoff**, 然后读本文件。

---

## 0. 项目是啥

`proxy-plugins` = 个人用的 iOS 代理 plugin 仓库, 主要两个目标平台:

- **Loon** (付费 iOS app, `.plugin` 文件, `[MITM]` + `[Script]` section 格式)
- **QX 1.8.0** (全称 Quantumult X, `crossutility` fork, **不是** 已停更的 yichahu 原版 QX, `.conf` 文件, **bare rules 无 section header**, 见 §3)

JS 通常两边共用 (JavaScriptCore runtime), QX conf 通过 raw.githubusercontent.com URL 引用 Loon 同一份 `.js`。

README 还提到未来扩展到 `surge/`、`shadowrocket/`、`stash/` —— **不是只能 Loon/QX**。

---

## 1. 当前工作环境

- **工作目录**: `/mnt/nas/Programs/AI-Projects/proxy-plugins/`
- **Git remote**: `https://github.com/tedwcy/proxy-plugins.git` (已配 origin)
- **commit author**: `tedwcy` (具体邮箱由用户后续指明)
- **HAR 文件**: 放项目内 `har/` 子目录 (有 `.gitignore`, 永远不入版本库)
- **不再依赖** OpenClaw / `~/.openclaw/` / `github_helper.sh` —— 用户已完全卸载 OpenClaw, 当前只用 OpenCode (接手 agent 别假设有这些老环境的东西)

### ⚠️ Git safe.directory

clone 完成后首次 `git status` 会报 `dubious ownership`。**先跑**:

```bash
git config --global --add safe.directory /mnt/nas/Programs/AI-Projects/proxy-plugins
```

否则所有 git 命令都失败。

### Git push 凭据（PAT 直推，不用 helper）

本环境配的是 **GitHub PAT 本地保存**（用户决定，2026-10-08 立的方案，跟之前 OpenClaw `~/.openclaw/secrets/github.json` 同样模式）。**新接手 agent 不要问用户要 PAT** —— 凭据已部署好，自助跑就行。

#### 文件清单

| 文件 | 权限 | 用途 |
|---|---|---|
| `/root/.config/proxy-plugins/credentials.json` | 600 root | 存 GitHub PAT，JSON 格式（key 名是 `token`，**不是** `github_token`） |

#### ⛔ 不要用 `/root/.local/bin/proxy-plugins-push`（**已删除**）

该 helper 脚本原本的 `WORKSPACE` 指向已失效的旧路径（`/home/ted/DS918_TMP/opencode/proxy-plugins`），
运行即报 `cd: No such file or directory`；且它与 §2 的「直推」流程互相矛盾。
**已于 2026-11-30 删除**（备份在 `~/.dsh/retired/proxy-plugins-push.bak.20261130-202100-deprecated`）。
**统一走下面的 HTTPS + PAT 直推流程**，不要试图复活它。

#### 标准流程（照搬）

```bash
cd /mnt/nas/Programs/AI-Projects/proxy-plugins
git config --global --add safe.directory /mnt/nas/Programs/AI-Projects/proxy-plugins   # 首次必跑，之后 idempotent
git status                                                                             # 看脏状态

# 取 token → 临时写进 remote URL → push → 立刻清掉
TOKEN=$(python3 -c "import json;print(json.load(open('/root/.config/proxy-plugins/credentials.json'))['token'])")
git remote set-url origin "https://x-access-token:${TOKEN}@github.com/tedwcy/proxy-plugins.git"
git add -A && git commit -m "<conventional 风格 commit msg>"
git push origin main

# ⛔ 必须清 token（否则 token 长期留在 .git/config）
git remote set-url origin "https://github.com/tedwcy/proxy-plugins.git"
git config --get remote.origin.url    # 验证：应为干净的 https URL
```

#### ⚠️ `git remote -v` 会骗人（必读）

```
$ git remote -v
origin  git@github.com:tedwcy/proxy-plugins.git   # ← 假象！
$ git config --get remote.origin.url
https://github.com/tedwcy/proxy-plugins.git        # ← 实际是这个
```

root 的 `.gitconfig` 有一条重写规则：
```
url.git@github.com:.insteadof https://github.com/
```
**所有 HTTPS remote 在 `git remote -v` 里都显示成 SSH 形态**，但底层走的是 HTTPS + PAT。

**判断依据一律用 `git config --get remote.origin.url`，不要看 `git remote -v`。**

**SSH 方案本机不可用**：没有 `~/.ssh/github_ed25519`，实测 `ssh -T git@github.com` → `Permission denied (publickey)`。
不要主动迁移到 SSH（除非用户明确要求）。

#### ⚠️ 安全约束（接手 agent 必读）

- **不要**把 token 内容回显到对话 / 文档 / commit message / log
- **不要**用 `cat credentials.json` / `python3 -c "import json; ..."`（会回显 token），改用 `ls -la` 或 `head -c 30` 验证存在
- **不要**让 token 长期留在 `git remote -v` / `.git/config` —— push 完立刻执行上面的 `git remote set-url` 清掉
- **不要**假设 token 永远有效 —— GitHub PAT 可能 30/60/90 天过期
- 改 token 时直接覆盖 credentials.json，**不要**贴到任何明文对话/文件/日志

**已知风险**：这个 token **曾出现在对话历史里**（用户决定不 revoke，仅观察账户活动）。如果 GitHub 告警 → 走"修法 B"。

#### 出错排查表（接手必看）

| 现象 | 排查 | 修法 |
|---|---|---|
| `Permission denied (publickey)` | 你在用 SSH | **不是 SSH 环境** —— 见上面「`git remote -v` 会骗人」，实际 URL 是 HTTPS |
| push 报 `403` / `Bad credentials` / `Token expired` | token 过期或被 revoke | **修法 B**（见下） |
| push 后 `.git/config` 里还带 token | 忘了执行清理那步 | `git remote set-url origin "https://github.com/tedwcy/proxy-plugins.git"` |
| `git status` 报 `dubious ownership` | safe.directory 没配 | 跑上面标准流程里的 `git config --global --add safe.directory ...` |
| `git push --dry-run` 成功但真 push 失败 | dry-run **不做认证**，只协商 ref | 别被 dry-run 骗了，真 push 才验证认证 |

#### 修法速查

**修法 A — credentials.json 丢失 / 权限错**：

⚠️ **这一项是允许向用户索取 PAT 的唯一场景**。其他情况下不要问。

```bash
# 1. 让用户临时提供新 PAT（用户在对话里贴）
# 2. agent 自己写文件，不回显内容
install -m 600 /dev/null /root/.config/proxy-plugins/credentials.json
# 用 heredoc 或 sed 把 token 写进去，操作过程不打印到对话
# 3. 验证存在性（不回显内容）
ls -la /root/.config/proxy-plugins/credentials.json
head -c 30 /root/.config/proxy-plugins/credentials.json   # 应该看到 {"token":"...
```

**修法 B — token 过期 / 被 revoke**：

1. 让用户去 https://github.com/settings/tokens 生成新 PAT（勾选 `repo` scope）
2. 走 **修法 A** 流程覆盖 credentials.json
3. 验证一次 push 成功


### HAR 文件边界

`har/` 在 `.gitignore` 里, 永远不入 git commit。

#### QX 抓包文件 bug (接手必读)

**现象 (2026-10-15 用户实测)**: QX 抓包工具在生成新 HAR 时, 会**把新一段数据追加到旧 HAR 末尾**, 而不是覆盖。结果就是用户最新传上来的 `quantumult-x-2026-10-15-134411-1.har` 实际包含**两段不连续**的数据 (05:46-05:50 旧 + 14:26-14:27 新), 总条目 152, 但只有 14:26+ 段才是用户本意要给的"最近这次"。

**判断方法**: `python3` + `json.load` 后按 `startedDateTime` 字段做 `Counter().most_common()` / 按分钟 bucket, 找出**最新时间窗**的段。

**操作约定**:
- 用户传新 HAR 上来时, 先按时间分布判断有没有"混入旧数据"
- 如果有, **只看最新时间窗的段**, 旧段忽略
- 可以在汇报开头说明"按时间过滤后, 用 14:26+ 这段"以让用户确认

---

## 2. 标准工作流

### 改 / 加 / 删 plugin 之前的复述规则 (用户长期约定)

- **小操作 (本地 commit / push / 改 plugin / 改 AGENTS.md)** —— agent 自己跑, **跑前复述完整命令**, 等绿灯或确认
- **不可逆 / 高风险操作 (删 plugin、改名、清旧资源、改 git remote URL、改 README 主要章节)** —— 让用户自己跑, 或 agent 跑前必须复述+等明确确认
- **不替用户评估版权 / 合规 / TOS / 反爬 / 平台政策**——这些是用户决定的事, agent 不在他已决定要做的事上 moralizing

#### 复述规则的升级: 用户说"自动跑"后

**(2026-10-15 用户明确要求)** 用户在对话中明确说"这种操作以后直接自动执行"后, agent **永久**切换为"小操作免复述直接跑"模式, 直到用户改主意。具体边界:

- ✅ **免复述直接跑** (agent 跑完简短汇报做了什么, 不等绿灯):
  - git add / commit / push (走 §1 的 PAT 流程, push 完清 token)
  - 改 plugin `.conf` / `.js` / `.plugin` 内容
  - 改 AGENTS.md / README.md (非破坏性编辑)
  - 改 `.gitignore`
  - 创建 / 改临时脚本 (放项目外, 比如 `/tmp/`)
- ⚠️ **仍需复述等确认** (不可逆 / 高风险):
  - 删整个 plugin 目录 (跨平台)
  - 改 plugin 名字 / 移动到别的子目录
  - 改 `git remote` URL (HTTPS↔SSH)
  - 改 `credentials.json` 里的 token
  - 改 `.gitignore` 里影响 HAR / 凭据的关键行
  - 改 README 里的侵权投诉邮箱 / 免责声明
- 🤝 **首次约定原则**: 新会话第一轮 agent **默认按 §2 跑前复述等绿灯**, 不假设有"免复述"授权; 等用户在本会话中**显式说"以后自动跑"** 才切换。如果用户没说但明显已经多次确认同意, agent 可以**问一次**"以后这种小操作我直接跑, 不再复述等绿灯, 除非你撤回?" 让用户拍板。

**已知上下文**: 本仓库的所有 plugin 改动都是用户长期决定要做的事, agent 不做版权/TOS 评估, 直接按用户指令落地。

### Git 命令 (标准用法)

凭据注入与清理见 **§1「Git push 凭据」**，那里是唯一权威的 push 流程。
这里只列不带凭据的普通 git 操作：

```bash
cd /mnt/nas/Programs/AI-Projects/proxy-plugins
git status
git add <files>
git commit -m "<conventional 风格>"
git log --oneline -n 10
```

> ⚠️ **`git push` 需要 §1 的 PAT 流程** —— 直接 `git push` 会因为
> remote 是 HTTPS 而缺凭据失败。**不要**直接跑裸 `git push`。

### 改 plugin 流程

1. 定位 plugin 目录 (`loon/<name>/` 或 `quantumultx/<name>/`)
2. 改完本地 commit
3. **改完 push 后, 必须提示他走 §5 的缓存清理流程** —— QX 不会自动更新
4. 让用户抓新 HAR (冷启动 app + 开 MITM + 关 bypass) 放 `har/`, 用 §4 诊断

### 写新 plugin 流程

1. 看现有 11 个 plugin 中最相似的当模板
2. Loon 和 QX conf **格式完全不同** (见 §3)
3. JS 通常两边共用
4. 必读 README §"Loon plugin 字段规范": `#!name=`、`#!desc=` 统一 `v1.0.X · YYYY-MM-DD HH:MM · 功能描述`、`#!icon=` HTTPS URL; `.js` 顶部加 `console.log('[PluginName] v1.0.X loaded')`

### 删 / 改名 plugin

不可逆, **跟用户确认**。删之前 README 也要同步改。

---

## 3. QX conf 格式 (最容易踩坑, 接手必读)

完整踩坑表见 handoff §3, 这里只列**硬规则**:

### ✓ 正确格式 (bare rules)

```ini
# 注释用 # 或 //, 别混中文特殊符号
hostname = api.example.com, sub.example.com

# URL pattern + 空格 + 指令 + 空格 + 参数 (空格分隔, 不是逗号)
^https?:\/\/api\.example\.com\/path url script-response-body https://raw.githubusercontent.com/.../script.js
^https?:\/\/api\.example\.com\/other url reject-200
```

### ❌ 错的格式 (远程 conf 全报 "Invalid Line")

任何 `[filter_local]` / `[mitm]` / `[rewrite_local]` 这种 **section header 在 QX 远程 conf 里都不接受**。

### Regex 限制 (没报错但 pattern 不匹配, 极坑)

| ✓ 能用 | ✗ 不能用 |
|---|---|
| 简单 prefix `^pattern` | 复杂结尾 anchor `(\?\|$)` 跟嵌套 alternation `\|` 组合 |
| group 内 alternation `\|` | group + 结尾 anchor 组合 |
| 不需要 `$` 收尾 | regex 强制 `$` 收尾 |

**踩坑案例**: `^https?:\/\/ktx\.cn\/v3\/api\/(index\/loading_ad2|adm\/get_popup_ad)(\?|$)` —— QX 远程 conf 里**整个 pattern 不匹配, 无任何报错**, 脚本不被调用, response 原样保留。

**修法**: 拆成多条简单 prefix pattern (commit `e12a43d` 是先例)。

### 参考样本

- **ddgksf2013/Rewrite/AdBlock/*.conf** (GitHub) —— 最干净的 QX 远程 conf 参考

**不要凭印象写 QX 语法**, 不确定就先翻这个仓库或现有 10 个 conf 当样本。

### JS 文件踩坑

**JSCore 严格模式, IIFE 外顶层 `return` 抛 `Illegal return statement`**。

```javascript
// ❌ 顶层 return → 报错
if (!modified) { $done({}); return; }

// ✅ 改 if/else 嵌套
if (!modified) { $done({}); }
else { $done({ body: JSON.stringify(body) }); }
```

---

## 4. 调试 (HAR 诊断三件套)

plugin "不工作"时, 按 handoff §4 的诊断信号定位:

| HAR 信号 | 含义 | 下一步 |
|---|---|---|
| `body.ad` / `body.popup` 等目标字段仍是完整对象 | 脚本没跑 (或没成功修改) | 检查 pattern / MITM / conf 缓存 |
| HAR 里 `raw.githubusercontent.com` 请求数 = 0 | conf 没加载 / pattern 没匹配 | 走 §5 缓存清理 |
| HAR 里 `raw.githubusercontent.com` 请求数 > 0 | conf 加载 + pattern 匹配 + JS 被 fetch | 检查 JS 本身 |
| `_serverIP` 是 nil + Server header 是 Tengine | MITM 工作正常 | 问题在脚本端 |
| 响应 body 是 JSON 解码失败 | 可能 MITM 加密链路出问题 | 看 response headers / cert 信任 |

HAR 文件放在项目内 `har/` 子目录。Python 分析:

```python
import json
with open('har/quantumult-x-2026-10-08-xxxxxx.har') as f:
    h = json.load(f)
for e in h['log']['entries']:
    if 'target_endpoint' in e['request']['url']:
        b = json.loads(e['response']['content'].get('text', ''))
        print(f"{e['request']['url']}: 字段 = {b.get('目标字段')}")
js_fetched = [e for e in h['log']['entries']
              if 'raw.githubusercontent.com' in e['request']['url']]
print(f"脚本被 fetch 次数: {len(js_fetched)}")
```

完整模板见 handoff §8.3。

---

## 5. QX 缓存陷阱 (修 bug 后必走流程)

**(2026-10-15 用户反馈)** Plugin URL 本身**不变** (除非改路径名), QX **不删旧资源也会自动拉新版本** —— 只需要在 QX 设置里"刷新"或重新拉一次。

**改 conf / JS 后用户操作** (2026-10-15 修正版):

- **最轻量**: QX app → 设置 → 资源 → 找到该资源 → **左滑 / 重新拉取** → 看到 `v1.0.X` 版本号变化即生效
- **确认生效**: 看 QX 日志第一行 `[BilibiliNoAd] v1.0.X loaded` 的 X 数字是不是新版本

**杀进程 + 重装资源** (旧约定, 保留作为"重置"):

1. QX app → 设置 → 资源 → 找到旧资源 → **删掉**
2. **杀掉 QX app** (上滑退出)
3. 重启 QX
4. 重新添加资源 URL

**用户报告"还是不行"时, 第一件事**:
- 让他看 QX 日志, 确认 `[BilibiliNoAd] v1.0.X` 的 X 是新版本号
- 不是 → 让他走"重新拉取"步骤
- 是 → 真正的 B 站端问题, 不是缓存

---

## 6. 用户偏好 (长期约定, 必读)

- **不喜欢**: 同一错误连续猜几次 (QX 语法连续 4 次瞎猜被骂过 "先去查官方文档")
- **喜欢**: 直接说技术判断和修复方案, 不套话, 不 moralizing
- **风格**: 严谨, 陈述需可证, 推断需标注, 限制需说清; 不堆叠修辞, 不做超出证据的承诺
- **README 风格**: 全中文, "⚠️ 免责声明" + 侵权投诉邮箱 `ted1992@live.cn` 是必写项 (新增 plugin / 大改结构时同步更新 README)

---

## 7. 当前 plugin 状态 (11 个)

完整表见 handoff §6。**唯一已知未解决**的:

- **baidu-maps-noad QX 版** —— splash 广告仍出现
  - 现状: 纯 MITM, 依赖 SSL pin 失败机制 (在 QX 上不触发)
  - 修法选项: (A) 加 `script-response-body` 清 ad 字段 (需 HAR); (B) 加 `url reject-200` 直接拒绝 ad 请求 (pattern 基于 HAR)

碰到这个 plugin 不工作, **先抓 HAR**, 不要瞎猜 endpoint。

### 目录结构例外

- `loon-vista/` 不服从 `loon/<script>/` 约定, 历史偏差 — **别动这目录**。
- **实测目录（2026-11-30）**：`loon/` 下 **8** 个（egdd / flightradar24 / google-rewrite /
  kantianxia-noad / spotify-t2s / spotify-unlock / tideline / umetrip-noad），
  `quantumultx/` 下 **10** 个 + `quantumultx/vista/`。
- **`baidu-maps-noad` 和 `bilibili-noad` 只有 QX 版**，没有 Loon 版 —— 涉及这两个 plugin
  时不要去找 `loon/<name>/`（不存在）。

---

## 8. 不要做的事 (汇总)

- ❌ 假设有 `~/.openclaw/` 或 `github_helper.sh` —— OpenClaw 已卸载。**凭据文件 `/root/.config/proxy-plugins/credentials.json` 已部署好**，自助跑 (§1)
- ❌ 用 `/root/.local/bin/proxy-plugins-push` —— **已删除**（2026-11-30），统一走 §1 的 PAT 直推流程
- ❌ **不问就向用户索取 PAT** —— 凭据文件 99% 都在。先 `ls -la` + `cat credentials.json | head -c 30` 确认, 缺失才是唯一索取场景 (修法 A)
- ❌ 把 GitHub PAT 长期留在 `git remote -v` 或 `.git/config` 里 —— 推完立即清掉 (push 后 `git remote -v` 验证)
- ❌ 在 QX 远程 conf 里写 `[section]` header
- ❌ 用 `(\?|$)` 结尾 + 嵌套 alternation 的 regex pattern
- ❌ 在 JS 顶层 (IIFE 外) 用 `return`
- ❌ 依赖 QX 自动更新 (修 bug 后必须让用户走 §5)
- ❌ 替用户评估版权 / 合规 / 反爬 / 平台政策
- ❌ 连续猜同一个错误 (先查 ddgksf2013 / 现有 conf 样本)
- ❌ 改 plugin 不 bump patch 版本号 (README §"版本号规范" 是硬要求)
- ❌ 把 HAR 误 commit 进 git (`har/` 不进版本库)
- ❌ 跳过 README 直接动手 — 仓库宪法在那

---

## 9. 接手第一步

1. 读完本文件 (AGENTS.md)
2. 读 `./README.md` (仓库宪法)
3. 读 `./HANDOFF.md` (完整背景 + 调试原理)
4. 跑 `git log --oneline -n 20` 看演化过程
5. 接到新需求先确认: 哪个 plugin / 哪个平台 / 有没有抓包
6. 有疑问先问用户, 不要连续猜