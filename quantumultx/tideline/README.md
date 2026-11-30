# tideline (QX / Quantumult X 版)

91porn.com 页面精简 + 屏蔽推广元素（视频页 + 首页 + 弹窗 + 第三方追踪域名）。

## 功能

- **首页 / 视频页**：删除推广条 / JuicyAds / smartpop / 快手 pre-roll
- **JS 文件**：直接返空 JS
- **fans.91selfie.com**：返 1x1 透明 GIF
- **poweredby.jads.co**：返空 JS
- **go.rmhfrtnd.com**：返空 HTML（smartpop iframe）
- **s1.kwai.net**：返最小 mp4（pre-roll 视频广告）

## 安装

把 `tideline.conf` 的内容复制到你的 QX 配置里。QX (Quantumult X) 1.8.0+ 远程 conf 是 **bare rules** 格式 (**没有** `[filter_local]` / `[http_response]` 这类 section header), 格式错了会整份报 `Invalid Line`:

```ini
hostname = 91porn.com, fans.91selfie.com, poweredby.jads.co, go.rmhfrtnd.com, s1.kwai.net

^https?:\/\/91porn\.com\/js\/(jquery\.cookie|overHang\.min5|indexonly|m2?)\.js url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/tideline/tideline.js

^https?:\/\/91porn\.com\/(index\.php|view_video\.php)?(\?|$|/) url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/tideline/tideline.js

^https?:\/\/(fans\.91selfie\.com|poweredby\.jads\.co|go\.rmhfrtnd\.com|s1\.kwai\.net)\/ url script-response-body https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/tideline/tideline.js
```

或者直接在 QX 设置 → 资源 → 插入资源, 加载 `tideline.conf` 的 URL。

QX 需要开启 MITM。

## 与 Loon 版关系

移植自 `loon/tideline/tideline.plugin`，脚本代码原样可移植。`loon/tideline/tideline.js` 和本目录的 `tideline.js` 是同一份逻辑。

源代码：https://github.com/tedwcy/proxy-plugins/tree/main/quantumultx/tideline

## 已知限制

- `la.btc620.com` 是真实视频 CDN，**不要加进 MITM / 不要替换**
- 若 91porn 改版导致 regex 不匹配，需重新抓包

## 版本

- v1.1.1 · 2026-11-23 20:58 · 补回丢失的第 3 条 pattern (推广域名 91selfie/jads.co/rmhfrtnd/kwai.net), 这条在 v1.1.0 转 bare rules 格式时被漏掉, 导致推广域名没被拦截; README 配置示例同步修正为 bare rules 格式
- v1.1.0 · 2026-09-28 · 移植自 Loon 版