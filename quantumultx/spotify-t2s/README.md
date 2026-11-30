# spotify-t2s (QX / Quantumult X 版)

Spotify 繁体歌词 → 简体中文（完整歌词 + 底部预览）。

## 安装

把 `spotify-t2s.conf` 的内容复制到你的 QX 配置里。QX (Quantumult X) 1.8.0+ 远程 conf 是 **bare rules** 格式 (**没有** `[filter_local]` / `[http_response]` 这类 section header), 格式错了会整份报 `Invalid Line`:

```ini
hostname = spclient.wg.spotify.com, *-spclient.spotify.com

^https?:\/\/(spclient\.wg\.spotify\.com|.*-spclient\.spotify\.com(:443)?)\/color-lyrics\/v2\/track\/ url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/loon/spotify-t2s/spotify-t2s.js
```

或者直接在 QX 设置 → 资源 → 插入资源, 加载 `spotify-t2s.conf` 的 URL。

QX 需要开启 MITM。

## 与 Loon 版关系

**直接引用 Loon 版 JS**，避免重复上传 2MB OpenCC 词典：
- `loon/spotify-t2s/spotify-t2s.js` （完整功能脚本）

两个平台的 JavaScriptCore 运行时兼容。

源代码：https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/spotify-t2s

## 版本

- v1.0.5 · 2026-09-28 · 移植自 Loon 版
