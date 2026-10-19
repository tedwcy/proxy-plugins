// 百度地图 (iOS V22 / v22.0.40.3) 开屏广告专项去广告
// QX (Quantumult X) 版 v3.2.0 · 2026-10-19
//
// 定位: 只去百度地图冷启动时的开屏广告 (splash).
// 主页顶部横幅、左上角广告入口、首页卡片推荐等不在范围内 (百度地图 V22 走 mTLS 强 SSL pin, QX 物理上无法拦截).
//
// 关键发现 (v3.1.0 → v3.2.0):
//   v3.1.0 修了 splash.mp4 (老 splash 视频) 的问题, 但用户实测: 前 3-4 次冷启动没广告 (走老 mp4 路径), 之后又有.
//   根因: 百度地图开发人员 2026-09-09 bundle 注释明确写 "从 BMVideo(mp4) 换回 img, 素材走图片通道".
//   实际新 splash 资源是 zhishouye.gif (直首页) / zhizhuomian.gif (直桌面), 走 RN Image 组件, 走 gifState 渲染.
//   v3.1.0 漏了这两个 gif URL.
//
// 改写策略 (v3.2.0):
//   1. afd.baidu.com/afd/entry: res.ad=[] + res.splash=null
//   2. map-mobile-lbsapp.cdn.bcebos.com/splash.mp4: 返回 404, 触发 video on-error
//   3. map-mobile-lbsapp.cdn.bcebos.com/zhishouye.gif: 返回 404, 触发 image on-error
//   4. map-mobile-lbsapp.cdn.bcebos.com/zhizhuomian.gif: 返回 404, 触发 image on-error
//
// 抓包来源 (HAR): quantumult-x-2026-10-15-134411.har + 225209-1.har
//
// 关键发现 (v1.0.0 → v1.2.0 → v3.0.0 演进):
//   - v1.0.0 只清空 ad[] 和 style_desc, 用户实测"偶尔还有开屏" — 频控 + 容器存在性 + 内部 cache 让 ad=[] 仍展示
//   - v1.1.0 加 empty_ext_info 清空, HAR 显示生效 (响应里 ad=[] / style_desc="{}" / empty_ext_info=""),
//     但用户仍看到开屏
//   - v1.2.0 激进改写: res.splash 整个容器置 null, 强制 app 走"无 splash view" 路径
//   - v3.0.0 彻底简化: 整个 plugin 只服务开屏, 其他需求 (主页 banner / 古今地图) 明确放弃
//
// 改写策略 (v3.0.0):
//   afd.baidu.com/afd/entry?action=query|update 响应:
//     1. res.ad = []            — 清空广告素材 list
//     2. res.splash = null       — 整个 splash 容器置 null, 强制 app 走"无 splash" 路径
//     3. 兜底: 整个 res 替换为最小化空结构
//   不动其他字段 (imTimeSign / reqId / errno 等元数据)
//
// 已知限制 (v3.0.0):
//   - 主页顶部横幅 + 左上角 "古今地图" 等不在范围内
//   - 频控改动或新版本 SDK 可能让 res.splash=null 失效, 需重抓包分析
//   - 百度 AFD 广告平台 (afd.baidu.com) 是百度标准广告服务, 字段随时可能演化,
//     任何 plugin 改写策略都要跟着改

(function () {
  'use strict';

  const url = $request.url;

  // === Version log (QX 日志里能看到, 验证 plugin 是否真的加载) ===
  console.log('[BaiduMapsNoAd] v3.2.0 loaded (splash only)');

  // http-response 必有 $response, 直接用
  let body;
  try {
    body = JSON.parse($response.body);
  } catch (e) {
    console.log(`[BaiduMapsNoAd] body not JSON, pass through: ${e.message}`);
    $done({});
    return;
  }

  if (!body || typeof body !== 'object') {
    $done({});
    return;
  }

  // errno != 0 → server 报错, 不动 (避免掩盖真实错误)
  if (body.errno !== undefined && body.errno !== 0) {
    console.log(`[BaiduMapsNoAd] errno=${body.errno}, pass through`);
    $done({});
    return;
  }

  let modified = false;

  // === 端点路由 ===
  // 开屏 1: afd.baidu.com/afd/entry 响应 (改写 res.ad=[] + res.splash=null)
  const isSplashEndpoint = /^https?:\/\/afd\.baidu\.com\/afd\/entry\?action=(query|update)/.test(url);
  // 开屏 2: map-mobile-lbsapp.cdn.bcebos.com/splash.mp4 (v3.1.0 老 splash 视频 hardcode)
  // 开屏 3: map-mobile-lbsapp.cdn.bcebos.com/zhishouye.gif / zhizhuomian.gif (v3.2.0 新 splash 图片 hardcode, 2026-09-09 百度从 mp4 换回 gif)
  const isBuiltinSplashAsset = /^https?:\/\/map-mobile-lbsapp\.cdn\.bcebos\.com\/(splash\.mp4|zhishouye\.gif|zhizhuomian\.gif)(\?|$)/.test(url);

  // === 开屏 2/3 优先处理: 返回 404 让 video/image on-error 触发 ===
  // 拿不到有效内容, app 触发 on-error, splash 立即结束 (走 finish 路径)
  if (isBuiltinSplashAsset) {
    console.log(`[BaiduMapsNoAd] builtin splash asset: returning 404 to trigger on-error (${url})`);
    $done({
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
      body: 'Not Found'
    });
    return;
  }


  if (isSplashEndpoint) {
    if (body.res && typeof body.res === 'object') {
      // ad list 清空 (server 下发的 ad 素材)
      if (Array.isArray(body.res.ad) && body.res.ad.length > 0) {
        const before = body.res.ad.length;
        body.res.ad = [];
        console.log(`[BaiduMapsNoAd] splash: cleared res.ad (was array[${before}])`);
        modified = true;
      } else if (!Array.isArray(body.res.ad)) {
        body.res.ad = [];
        modified = true;
      }

      // 关键: 把整个 splash 容器置 null (强迫 app 走"无 splash" 路径)
      if (body.res.splash !== null) {
        console.log(`[BaiduMapsNoAd] splash: setting res.splash = null (was ${typeof body.res.splash})`);
        body.res.splash = null;
        modified = true;
      }
    } else {
      // 兜底: res 不存在或不是对象, 替换为最小化结构
      console.log(`[BaiduMapsNoAd] splash: body.res is not object, replacing with empty`);
      body.res = { imTimeSign: 0, reqId: 'cleared', ad: [], splash: null };
      modified = true;
    }
  }

  $done({ body: modified ? JSON.stringify(body) : $response.body });
})();