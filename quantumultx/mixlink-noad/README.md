# mixlink-noad (QX / Quantumult X 版)

去掉 **觅讯（iOS 会议软件）** 冷启动的开屏广告。

- App Store：**觅讯-高效便捷的视频会议软件**（id `1670264264`，杭州赋睿科技）
- Bundle ID：`com.ezviz.ezvizeasyrtc`
- 版本：v1.1.40（抓包时 App 自报 UA `觅讯/202609281851`）

## 机制

觅讯冷启动的第一秒会**并发初始化三家广告 SDK**，它们的广告位配置接口都是**加密**的，没法改写响应内容：

| SDK | 接口 | 抓包里的样子 |
|---|---|---|
| 快手联盟 | `open.e.kuaishou.com/rest/e/v3/open/config` | `data` 是 KS 自有加密串（27KB） |
| 穿山甲（头条） | `api-access.pangolin-sdk-toutiao.com/api/ad/union/sdk/settings/` | 加密二进制（`x-pglcypher: 4`） |
| 穿山甲样式 CDN | `sf3-fe-tos.pglstatp-toutiao.com/obj/ad-pattern/tetris/app.*.bundle.js` | `tetris` = 开屏互动样式，CDN 缓存 22 天 |
| 百度 GDT | `mobads.baidu.com/cpro/ui/mads.php` | 空 body / `{}` |

所以本 plugin 走的是**「让 SDK 拿不到广告配置」**：MITM 这些主机名，脚本把响应替换成空内容
（快手 `data` 清空、穿山甲空 body、百度 `{}`）。埋点上报（`gdfp.gifshow.com`、
快手 `logBatch`）原样返回，不制造错误。

## 「为什么每次启动都是同一个广告」

这是你观察到的现象，抓包给了两条硬证据：

1. **广告位 ID 恒定** —— 两次冷启动，快手 `logBatch` 返回的 `egid` 完全一样：
   `DFPA8C1B6E3A0C15338A473A595B1C7F30549C617FC8C3FCACB0BF1C4695A7DC`
2. **样式恒定** —— 穿山甲样式 JS 是带内容 hash 的 CDN 静态文件，URL 永远同一个；
   素材图由 SDK 本地缓存，TTL 长

结论：**不是广告随机，也不是抓包姿势问题**，而是「同一条广告位 + 本地缓存素材」。
这也是为什么光靠抓包很难定位素材请求。

## 安装

把 `mixlink-noad.conf` 的内容复制到 QX 配置里。QX 远程 conf 是 **bare rules** 格式
（**没有** `[filter_local]` / `[http_response]` 这类 section header），格式错了整份报 `Invalid Line`：

1. QX app → 设置 → 资源 → 插入资源，填 conf 的 URL；或粘贴到 设置 → 配置 → 编辑
2. 设置 → HTTPS 解密 → **启用**，并确认主机名列表包含：
   `open.e.kuaishou.com`、`gdfp.gifshow.com`、`api-access.pangolin-sdk-toutiao.com`、
   `mobads.baidu.com`、`*.pglstatp-toutiao.com`
3. **杀掉觅讯 app（上滑退出）再冷启动** —— 冷启动才走广告初始化

## 怎么确认是否生效

QX 日志（设置 → 日志 / 脚本日志）里应出现：

```
[MixlinkNoAd] v1.0.0 loaded
[MixlinkNoAd] kuaishou config: data emptied
[MixlinkNoAd] pangolin (pgl) emptied
[MixlinkNoAd] baidu gdt: emptied
```

- **看到 `loaded` 但没有后续行** → pattern 没匹配上，或 MITM 没开 / 主机名没加
- **看到各行但开屏广告还在** → 广告来自别处（见下）

## 已知限制

- **只覆盖抓包里出现过的 5 个主机名**。快手/穿山甲的广告**素材图床**域名没被抓到
  （素材请求走 QUIC/HTTP3，QX 解不了 HTTP/3）。若广告还在，用 Charles/Loon 再抓一次，
  把新出现的 host 补进 `hostname` 行即可。
- **如果广告是 app 本地打包资源或本地缓存，网络层拦截无效** —— 这种情况下任何
  基于 HAR 的 plugin 都做不掉，得换思路。
- 拦掉穿山甲 SDK 配置理论上可能影响 app 里其它穿山甲相关功能（目前没观察到）。

## 与 Loon 版关系

Loon 版：`loon/mixlink-noad/mixlink-noad.plugin` v1.0.0，JS 逻辑与本版相同。

源代码：https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/mixlink-noad

## 版本

- v1.0.0 · 2026-12-13 · 首版（基于 2026-12-11 / 2026-12-13 两次冷启动 HAR）
