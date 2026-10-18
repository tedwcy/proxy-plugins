// 百度地图 (iOS V22 / v22.0.40.3) 去除开屏广告 + 主页顶部横幅 + 左上角广告入口
// QX (Quantumult X) 版 v1.2.0 · 2026-10-18
//
// 抓包来源 (HAR): quantumult-x-2026-10-15-134411.har (4.5 分钟, 104 请求, 反复冷启动)
// + 134411 之前的 quantumult-x-2026-10-15-095744.har (冷启动 + splash 拉取)
// + quantumult-x-2026-10-15-225209-1.har 22:40+ 段 (v1.1.0 实测后, 用户仍看到冷启动开屏)
//
// 关键发现 (v1.1.0 → v1.2.0):
//   - v1.1.0 改写实际工作正常 — HAR 里所有 7 个 afd.baidu.com 响应 `ad: []` / `style_desc: "{}"` / `empty_ext_info: ""`
//   - 但用户仍看到冷启动开屏广告
//   - 推断: app 启动时拉 splash 创意的逻辑可能在 plugin 改写之前就拿过, 或 app 内部有缓存路径
//   - 推测 plugin 改写只对 plugin 拦到的请求生效, 但某次冷启动的 splash view 在 plugin 改写前已经渲染
//   - 也有可能 HAR 22:40+ 段只是某些冷启动, 另一些冷启动的 ad 创意被 server 下发过但 plugin 没拦到
//
// 改写策略升级 (v1.1.0 → v1.2.0):
//   === afd.baidu.com/afd/entry (开屏) 激进改写 ===
//   1. res.ad = []              — 清空广告素材 list
//   2. res.splash = null         — v1.2.0 新增: 整个 splash 容器置 null (不只是清空字段)
//                                  强制 app 走"无 splash view" 路径, 即使有内部缓存
//   3. 兜底: 即使 res.splash 是字符串 (不太可能), 也置空字符串
//   4. body.res = {"imTimeSign":0,"reqId":"","ad":[],"splash":null}  极端兜底
//
//   === newclient.map.baidu.com/client/phpui2/?qt=ads (主页广告) ===
//   因为没抓到实际响应样本, 走"清空一切可能字段" 策略:
//   1. body.data = [] 或 body.data = {}  — 兜底 (具体字段名未知)
//   2. body.result = [] / {}
//   3. body.content = [] / {}
//   4. body.ads = []  — 直接命名兜底
//   5. body.errno = 0 (保留, 防 app 报"网络错误"阻塞整个请求)
//
//   === govui/cross_list_recommend, govui/aimode/query_rec, llm-render/get_ai_card ===
//   主页推荐 / AI 卡片 — 同样走"清空一切可能字段" 策略
//
// 已知限制 (v1.2.0):
//   - *.map.baidu.com 走 mTLS 强 SSL pin, 即使 hostname 加进 QX MITM,
//     也可能 QX 无法接管 (app 端能联通). 这种情况 plugin 失效, 只能等未来
//     百度放开 pin 或有绕过 pin 的方法
//   - plugin 仅 http-response, 若 server 改成 GET 时不下发 (返回 204), plugin 无效
//   - phpui2 响应字段名是猜的, 实际可能叫 data.result / data.list / etc.
//     用 IIFE + 错误处理兜底, 即使清错字段也只是没生效, 不会崩
//   - govui 端点可能也返回非广告内容 (比如真实推荐), 误清可能影响主页
//     用了"清空 data 数组, 保留 errno=0" 兜底, app 看到空 list 会渲染空位而不是报错
//   - v1.2.0 把 res.splash 置 null 可能破坏 app 某些逻辑 (e.g. 频控 / ukey 失效).
//     如果 app 启动报错, 回退到 v1.1.0

(function () {
  'use strict';

  const url = $request.url;

  // === Version log (QX 日志里能看到, 验证 plugin 是否真的加载) ===
  console.log('[BaiduMapsNoAd] v1.2.0 loaded');

  // http-response 必有 $response, 直接用
  let body;
  try {
    body = JSON.parse($response.body);
  } catch (e) {
    // 非 JSON 响应 (HTML 错误页 / 502 网关页) — 透传, 立即 return 避免下面访问 undefined 崩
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
  const isSplashEndpoint = /^https?:\/\/afd\.baidu\.com\/afd\/entry\?action=(query|update)/.test(url);
  const isHomeAdsEndpoint = /^https?:\/\/newclient\.map\.baidu\.com\/client\/phpui2\/\?qt=ads/.test(url);
  const isHomeRecommendEndpoint = /^https?:\/\/newclient\.map\.baidu\.com\/(govui\/(cross_list_recommend|aimode\/query_rec)|llm-render\/get_ai_card)/.test(url);

  // === 1. 开屏广告改写: afd.baidu.com/afd/entry?action=query|update ===
  if (isSplashEndpoint) {
    // v1.2.0 激进改写: 把整个 res.splash 置 null, 强制 app 走"无 splash" 路径
    // v1.1.0 只清空字段 (ad=[] / style_desc="{}" / empty_ext_info=""), 但实测用户仍看到开屏
    // 推断 app 内部有"非空 splash 容器也走有广告" 的逻辑, 必须把容器也置 null

    if (body.res && typeof body.res === 'object') {
      // ad list 清空
      if (Array.isArray(body.res.ad) && body.res.ad.length > 0) {
        const before = body.res.ad.length;
        body.res.ad = [];
        console.log(`[BaiduMapsNoAd] splash: cleared res.ad (was array[${before}])`);
        modified = true;
      } else if (!Array.isArray(body.res.ad)) {
        // 字段缺失也补上, 避免 app 走"未定义" 路径
        body.res.ad = [];
        modified = true;
      }

      // 关键: 把 splash 容器置 null (激进改写, 强迫 app 走"无 splash" 路径)
      // v1.1.0 这里只清空字段, 但保留 splash 容器对象 — 推断 app 用容器存在性判断是否有 ad
      if (body.res.splash !== null) {
        console.log(`[BaiduMapsNoAd] splash: setting res.splash = null (was ${typeof body.res.splash})`);
        body.res.splash = null;
        modified = true;
      }
    } else {
      // 兜底: 如果 res 不存在或不是对象, 直接构造一个空结构
      console.log(`[BaiduMapsNoAd] splash: body.res is not object, replacing with empty`);
      body.res = { imTimeSign: 0, reqId: 'cleared', ad: [], splash: null };
      modified = true;
    }
  }

  // === 2. 主页广告卡片改写: newclient.map.baidu.com/client/phpui2/?qt=ads ===
  if (isHomeAdsEndpoint) {
    // 没抓到实际响应样本, 走"清空一切可能字段" 策略
    // 关键: 不能让 errno != 0 (那样 app 看到错误可能阻塞整个请求)
    // 用 IIFE + 字段遍历, 找到 list/array 字段清空
    const clearedPaths = [];

    // body.data.* (常见结构: body.data.result / body.data.list)
    if (body.data && typeof body.data === 'object') {
      const d = body.data;
      // 清空 list 风格的字段
      for (const key of ['result', 'list', 'cards', 'items', 'ads', 'content', 'data']) {
        if (Array.isArray(d[key]) && d[key].length > 0) {
          clearedPaths.push(`data.${key}[${d[key].length}]`);
          d[key] = [];
          modified = true;
        } else if (d[key] && typeof d[key] === 'object' && !Array.isArray(d[key])) {
          // 字典类型也清空 (key-value ad 列表)
          const keys = Object.keys(d[key]);
          if (keys.length > 0) {
            clearedPaths.push(`data.${key}{${keys.length}keys}`);
            d[key] = {};
            modified = true;
          }
        }
      }
    }

    // body.result / body.list / body.cards (顶层)
    for (const key of ['result', 'list', 'cards', 'items', 'ads', 'content']) {
      if (Array.isArray(body[key]) && body[key].length > 0) {
        clearedPaths.push(`${key}[${body[key].length}]`);
        body[key] = [];
        modified = true;
      } else if (body[key] && typeof body[key] === 'object' && !Array.isArray(body[key])) {
        const keys = Object.keys(body[key]);
        if (keys.length > 0) {
          clearedPaths.push(`${key}{${keys.length}keys}`);
          body[key] = {};
          modified = true;
        }
      }
    }

    if (clearedPaths.length > 0) {
      console.log(`[BaiduMapsNoAd] home ads: cleared ${clearedPaths.join(', ')}`);
    }
  }

  // === 3. 主页推荐 / AI 卡片改写 ===
  if (isHomeRecommendEndpoint) {
    const clearedPaths = [];

    // body.data (推荐列表通常在 data)
    if (body.data && typeof body.data === 'object') {
      for (const key of ['result', 'list', 'cards', 'items', 'recommend', 'content']) {
        if (Array.isArray(body.data[key]) && body.data[key].length > 0) {
          clearedPaths.push(`data.${key}[${body.data[key].length}]`);
          body.data[key] = [];
          modified = true;
        }
      }
    }

    // 顶层
    for (const key of ['result', 'list', 'cards', 'items', 'recommend', 'content']) {
      if (Array.isArray(body[key]) && body[key].length > 0) {
        clearedPaths.push(`${key}[${body[key].length}]`);
        body[key] = [];
        modified = true;
      }
    }

    if (clearedPaths.length > 0) {
      console.log(`[BaiduMapsNoAd] home recommend: cleared ${clearedPaths.join(', ')}`);
    }
  }

  $done({ body: modified ? JSON.stringify(body) : $response.body });
})();