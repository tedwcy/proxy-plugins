# flightradar24 (QX / Quantumult X 版)

Flightradar24 (iOS) Gold 订阅解锁。

## 功能

- 365 天历史回放
- 去除广告
- 无限追踪
- 需先用免费账户登录

## 安装

把 `flightradar24.conf` 的内容复制到你的 QX 配置里。QX (Quantumult X) 1.8.0+ 远程 conf 是 **bare rules** 格式 (**没有** `[filter_local]` / `[http_response]` 这类 section header), 格式错了会整份报 `Invalid Line`:

```ini
hostname = mobile.flightradar24.com

^https?:\/\/mobile\.flightradar24\.com\/mobile\/user-session url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/flightradar24/flightradar24.js
```

或者直接在 QX 设置 → 资源 → 插入资源, 加载 `flightradar24.conf` 的 URL。

QX 需要开启 MITM。

## ⚠️ 已知限制: Cloudflare IP 风控

本插件只改写 `GET /mobile/user-session` **一个** 接口, **无法绕过 Cloudflare 对代理出口 IP 的风控**。

如果 FR24 app 里大量页面 (机场详情、机场历史、书签、筛选器等) 加载不出来, 抓包会看到 HTTP 403 + Cloudflare HTML (`Error 1006` = IP 被封, `Just a moment...` = JS 质询):

- 原生 iOS app 不执行 JS, 托管质询**必然过不去**
- **判断方法**: 关掉插件后如果依然加载失败 → 100% 是 IP 问题, 跟插件无关
- **解决办法**: 换一个出口 IP 不同的代理节点

## 与 Loon 版关系

移植自 `loon/flightradar24/flightradar24.plugin`, 脚本逻辑一致 (仅版本 banner 与注释格式不同)。

源代码: https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/flightradar24

## 版本

- v1.0.1 · 2026-11-23 20:58 · pattern 去掉 `\w{9}` 兜底分支 (会误吞 bookmarks / flightdata 等 9 字符路径段), 只精确匹配 `user-session`; `Content-Length` 改用 UTF-8 字节数
- v1.0.0 · 2026-09-28 · 移植自 Loon 版