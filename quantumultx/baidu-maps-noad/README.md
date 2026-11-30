# baidu-maps-noad (开屏专项)

百度地图 (iOS V22 / v22.0.40.3) **开屏广告专项** 去广告 plugin (QX / Quantumult X 版)。

## 定位 (重要,先看)

**只去开屏广告** (冷启动时全屏广告)。其他所有广告位 — 主页顶部横幅、左上角"古今地图"、首页卡片推荐、广告弹窗 — **不在范围内**。

原因 (实测确认):
- 百度地图 V22 核心 API (`newclient.map.baidu.com` / `client.map.baidu.com` 等) 走 **mTLS 强 SSL pin**
- QX 即使加 `*.map.baidu.com` 通配到 MITM, app 端仍能绕过 QX CA 直连 server
- 公开 plugin (ddgksf2013 / Walalala 等) 也已标"放弃维护"
- plugin 改写物理上对走 mTLS 强 pin 的请求无效

这个 plugin 只服务开屏 (splash) 这一个目标, 简单、聚焦、可维护。

## 功能

| 广告 | 状态 | 端点 / 改写 |
|---|---|---|
| 冷启动开屏广告 - afd 配置 | ✓ v3.0.0+ | `afd.baidu.com/afd/entry?action=query\|update` — `res.ad=[]` + `res.splash=null` |
| 冷启动开屏广告 - bundle 内置 mp4 | ✓ v3.1.0+ | `map-mobile-lbsapp.cdn.bcebos.com/splash.mp4` — 返回 404, 触发 RN video on-error |
| 冷启动开屏广告 - bundle 内置 gif | ✓ v3.2.0+ | `map-mobile-lbsapp.cdn.bcebos.com/zhishouye.gif` + `zhizhuomian.gif` — 返回 404, 触发 RN image on-error |
| 主页顶部横幅 / 左上角"古今地图" | ✗ 不在范围 | mTLS 强 SSL pin, QX 拦不下 |
| 主页卡片推荐 / 广告弹窗 | ✗ 不在范围 | 同上 |

## 改写机制

**1. `afd.baidu.com/afd/entry` 改写** (v3.0.0+):
- `res.ad = []` — 清空广告素材 list
- `res.splash = null` — 整个 splash 容器置 null, 强制 app 走"无 splash view" 路径
- 兜底: res 不存在时替换为最小化空结构

**2. `map-mobile-lbsapp.cdn.bcebos.com/splash.mp4` 改写** (v3.1.0+):
- 百度地图 V22 bundle (index.ios.bundle) 内 hardcode 这个 URL 作为内置 splash 视频 (老路径, 2026-09-09 后被 gif 替代)
- 返回 404 + Not Found, 触发 RN video 组件 on-error, app 自动 finish splash

**3. `map-mobile-lbsapp.cdn.bcebos.com/zhishouye.gif` + `zhizhuomian.gif` 改写** (v3.2.0+):
- 2026-09-09 百度开发人员注释: "从 BMVideo(mp4) 换回 img, 素材走图片通道"
- 实际当前 splash 资源是这两个 gif, 走 RN Image 组件
- 返回 404 + Not Found, 触发 RN image 组件 on-error, app 自动 finish splash

`hostname` 加 `afd.baidu.com` + `map-mobile-lbsapp.cdn.bcebos.com` — 只精确包含 ad 源, 最小化 MITM 范围, 不影响主资源 CDN (map-mobile-resource.cdn.bcebos.com 等)。

## 抓包来源

HARs:
- `har/quantumult-x-2026-10-15-134411.har` (4.5 分钟, 104 请求, 反复冷启动)
- `har/quantumult-x-2026-10-15-225209-1.har` (按时间过滤 22:40+ 段, 33 请求)
- `har/quantumult-x-2026-10-15-095744.har` (冷启动 + splash 拉取)

HAR 关键发现:
- `afd.baidu.com/afd/entry` 25+ 次 — splash 配置端点
- 字段演进: `style_desc` 出现/缺失, `empty_ext_info` 从无到有, `hot_background_time` 从 0.5 翻倍到 1
- `*.map.baidu.com` 0 次 — 核心 API 走 mTLS 强 SSL pin, QX 抓不到

## 安装

```
https://raw.githubusercontent.com/tedwcy/proxy-plugins/main/quantumultx/baidu-maps-noad/baidu-maps-noad.conf
```

QX → 设置 → 配置 → 编辑 → 顶部 + → 资源 → 粘贴 URL。

或者把 .conf 内容贴到本地配置 (QX 1.8.0+ 远程 conf 是 bare rules 格式, 没有 section header)。

QX 需开启 MITM (设置 → HTTPS 解密 → 启用)。

## ⚠️ 升级 / 启用后建议清缓存流程

1. **QX app → 设置 → 资源 → 找到 baidu-maps-noad → 左滑/重新拉取** (不需要删 + 重新加, AGENTS.md §5 修正版)
2. **杀掉百度地图 app** (上滑退出)
3. 重新打开百度地图 (冷启动, 否则 splash 可能命中 app 本地缓存)

如果开屏仍顽固显示: iOS 设置 → 通用 → iPhone 存储空间 → 百度地图 → **卸载重装** (彻底清沙盒)。

## 怎么判断"是 plugin 没生效"还是"app 本地缓存"?

如果你看到开屏广告, 第一时间不是怀疑 plugin 失效, 而是:

**plugin 没生效的信号** (需要修 plugin):
- QX 日志**没有** `[BaiduMapsNoAd] v3.0.0 loaded (splash only)` 这一行
- QX 日志**没有** `[BaiduMapsNoAd] splash: setting res.splash = null` (说明响应没被改写到)
- HAR 里 `afd.baidu.com/afd/entry` 响应有完整的 ad 创意内容 (mp4 / jump_url / splash_video 等)

**app 本地缓存的信号** (plugin 已生效, 需要清 app 沙盒):
- QX 日志**有** `[BaiduMapsNoAd] v3.0.0 loaded (splash only)` + `[BaiduMapsNoAd] splash: setting res.splash = null`
- HAR 里 `afd.baidu.com/afd/entry` 响应**全部** `ad: []` + `splash: null` (干净, 无 ad 创意)
- HAR 里 0 个 mp4/jpg/png 等 ad 创意资源加载
- 但你**仍然看到同一个广告** —— 这 100% 是 app 本地 cache, plugin 物理上改不到

app 本地 cache 只能**卸载重装** 清空, plugin 无能为力。

## 版本历史

| 版本 | 日期 | 备注 |
|---|---|---|
| **v3.2.0** | 2026-10-19 | 重大发现: v3.1.0 修 splash.mp4 后, 用户实测"前 3-4 次冷启动没广告, 第 4 次开始又有". 根因: 2026-09-09 百度地图开发人员 bundle 注释明确 "从 BMVideo(mp4) 换回 img". 实际新 splash 是 zhishouye.gif + zhizhuomian.gif 两个 gif (走 RN Image 组件), 不是 mp4. v3.2.0 修复: 加 2 条 gif pattern, JS 返回 404 触发 image on-error |
| **v3.1.0** | 2026-10-19 | 重大发现: 用户实测 v3.0.0 + 卸载重装, 仍看到同一个广告. 根因: 百度地图 V22 bundle 内 hardcode `map-mobile-lbsapp.cdn.bcebos.com/splash.mp4` 作为内置 splash 视频, plugin 之前没拦这个域名. v3.1.0 修复: 加 hostname + pattern + JS 返回 404 触发 video on-error |
| **v3.0.0** | 2026-10-19 | **重大收缩**: 删除所有主页广告相关代码 (phpui2 / govui / llm-render), 只保开屏. 删掉 *.map.baidu.com hostname (mTLS 强 SSL pin 物理上拦不下, 不浪费资源). plugin 重新定位为"开屏专项" |
| v1.2.0 | 2026-10-18 | 激进改写: `res.splash = null` 强制 app 走"无 splash" 路径 |
| v1.1.1 | 2026-10-15 | docs: 用户实测 4.5 分钟反复冷启动, 主页 banner + 古今地图 仍出现. 标"已知不可行" + 替代方案 |
| v1.1.0 | 2026-10-15 | hostname 加 `*.map.baidu.com` 通配; 新增主页 banner + 古今地图 改写 |
| v1.0.0 | 2026-10-15 | 初版. 仅覆盖开屏 (splash). 用户实测 4.5 分钟内反复冷启动, 仍然看到开屏 + 主页 banner + 古今地图 |

## 已知限制 (v3.0.0)

- **只去开屏**. 主页顶部横幅 / 左上角"古今地图" / 首页卡片推荐 / 广告弹窗 全部不在范围, mTLS 强 SSL pin 物理上拦不下
- **不影响地图核心功能** (路径规划 / 导航 / 搜索 / 公交 / 街景)
- **百度 AFD 广告平台字段随时可能演化** (afd.baidu.com 是百度标准广告服务). 字段名 / 容器结构 / 频控参数变更后, plugin 改写可能失效, 需重抓包分析
- **百度地图 app 升级**后 afd endpoint 路径可能变, plugin 可能失效, 需重新抓包
- **iOS 越狱设备**如装 SSL Kill Switch 等插件, 可能绕过 SSL pin

## 为什么不做"主页广告"了 (用户决定, 2026-10-19)

之前 v1.0.0 → v1.2.0 一直在尝试去主页顶部横幅 / 左上角"古今地图"等广告位, 但:
1. 百度地图 V22 核心 API 走 mTLS 强 SSL pin, QX 物理上无法接管
2. 即便 hostname 加进 MITM, app 端能绕过 QX CA 直连
3. 公开 plugin (ddgksf2013 / Walalala) 也都放弃了
4. 维护成本高 (每次百度地图 V22.x 升级都要重新分析)

v3.0.0 决定收缩到"开屏专项" — 一个稳定可维护的目标, plugin 不再尝试去主页任何广告位。

## 上游 / 致谢

抓包 + 端点分析: tedwcy, 2026-10-15 ~ 2026-10-19

## ⚠️ 免责声明

本插件仅供个人学习、研究使用。请勿用于商业用途。所有广告商标 / 内容版权归原作者所有。如有侵权, 请联系 ted1992@live.cn 处理。