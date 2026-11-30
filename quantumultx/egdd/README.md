# egdd (QX / Quantumult X 版)

儿歌点点 (iOS) VIP 解锁。

## 功能

解锁 VIP（修改 `endtime`、`vip`、`vip_day`、`is_vip`、`nickname` 等字段），需先登录免费账户。

## 安装

把 `egdd.conf` 的内容复制到你的 QX 配置里。QX (Quantumult X) 1.8.0+ 远程 conf 是 **bare rules** 格式 (**没有** `[filter_local]` / `[http_response]` 这类 section header), 格式错了会整份报 `Invalid Line`:

```ini
hostname = gateway.ergediandian.com

^https?:\/\/gateway\.ergediandian\.com\/dduser\/user\/center\/set url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/egdd/egdd.js
```

或者直接在 QX 设置 → 资源 → 插入资源, 加载 `egdd.conf` 的 URL。

QX 需要开启 MITM。

## 与 Loon 版关系

移植自 `loon/egdd/egdd.plugin`，脚本原样可移植（Loon/QX JavaScriptCore 运行时兼容）。

源代码：https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/egdd

## 版本

- v1.0.0 · 2026-09-28 · 移植自 Loon 版