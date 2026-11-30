# google-rewrite (QX / Quantumult X 版)

Google 搜索去区域跳转提示。

## 功能

把以下区域版本重定向到 `google.com`（`google.com.hk` → `google.com/ncr`）：
- `google.cn` / `g.cn` → `https://www.google.com`
- `www.google.co.jp` → `https://www.google.com`
- `www.google.google.com.hk` → `https://www.google.com/ncr`

`/ncr` = No Country Redirect，主动声明"不要按 IP 推本地版"。

## 安装

把 `google-rewrite.conf` 的内容复制到你的 QX 配置里。QX (Quantumult X) 1.8.0+ 远程 conf 是 **bare rules** 格式 (**没有** `[filter_local]` / `[rewrite]` 这类 section header), 格式错了会整份报 `Invalid Line`:

```ini
^https?:\/\/(www\.)?(g|google)\.cn url 302 https://www.google.com
^https?:\/\/www\.google\.co\.jp url 302 https://www.google.com
^https?:\/\/www\.google\.com\.hk\/ url 302 https://www.google.com/ncr
```

或者直接在 QX 设置 → 资源 → 插入资源, 加载 `google-rewrite.conf` 的 URL。

QX 需要开启 MITM 才能让重定向在 HTTPS 上生效。

## 与 Loon 版关系

这是 `loon/google-rewrite/google-rewrite.plugin` v1.0.0 的 QX 移植版。

源代码：https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/google-rewrite

## 版本

- v1.0.0 · 2026-09-28 · 移植自 Loon 版