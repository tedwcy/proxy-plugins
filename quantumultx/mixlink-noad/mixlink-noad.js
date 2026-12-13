// 觅讯 (iOS 会议软件, com.ezviz.ezvizeasyrtc) 去开屏广告
// QX (Quantumult X) 版 v1.0.0 · 2026-12-13
//
// 抓包来源:
//   har/quantumult-x-2026-12-11-000317.har (4 条)
//   har/quantumult-x-2026-12-13-005620.har (7 条, 冷启动)
//   官方名称: 觅讯-高效便捷的视频会议软件 (App Store 1670264264,
//   bundle com.ezviz.ezvizeasyrtc, 杭州赋睿科技)
//
// 观察到的广告来源 (三家 SDK, 冷启动第一秒并发初始化):
//   1. 快手联盟  open.e.kuaishou.com/rest/e/v3/open/config   (Ks-PkgId=com.ezviz.ezvizeasyrtc)
//   2. 穿山甲    api-access.pangolin-sdk-toutiao.com/api/ad/union/sdk/settings/
//   3. 百度 GDT  mobads.baidu.com/cpro/ui/mads.php
//   4. 穿山甲样式 CDN  sf3-fe-tos.pglstatp-toutiao.com/obj/ad-pattern/tetris/app.*.bundle.js
//                (UA = 觅讯/202609281851, tetris = 开屏互动样式)
//   5. 快手埋点  gdfp.gifshow.com/f/a/p
//
// 为什么不能改写响应内容:
//   - 快手 config 的 body 是密文 (KS 自有加密, data 字段是一段 base64), 解不开
//   - 穿山甲 settings 的 body 是加密二进制 (x-pglcypher: 4)
//   - 百度 GDT 的响应是 {} / 空
//   → 所以走 "让 SDK 拿不到广告配置" 的路线: 把广告位请求的响应替换成空内容
//
// 已知行为 (用户实测): 每次冷启动显示的都是同一个广告 —— 抓包里两次启动的
//   快手广告位 egid 完全一致, 且广告素材由 SDK 本地缓存, 服务端下发的是同一条。
//   → 这解释了"每次同一个", 不是抓包姿势问题。
//
// 未覆盖 (抓包里没出现, 出现后按 README 补进 hostname 即可):
//   - 快手 / 穿山甲 的广告素材图床域名
//   - 如果广告是 app 本地打包资源, 网络层拦截无效 (见 README "如何确认是否生效")

(function () {
  'use strict';

  console.log('[MixlinkNoAd] v1.0.0 loaded');

  const url = $request.url || '';
  const hostMatch = url.match(/^https?:\/\/([^\/]+)/i);
  const host = (hostMatch && hostMatch[1] ? hostMatch[1] : '').toLowerCase();

  // === 域名 → 处理方式 ===
  // ks     : 快手联盟 (config 拿广告位配置)
  // kslog  : 快手埋点上报 (原样返回, 不制造错误)
  // pgl    : 穿山甲 SDK 配置 (加密二进制)
  // bd     : 百度 GDT (返回 {})
  // cdn    : 穿山甲广告样式/素材 CDN
  let kind = null;
  if (/(^|\.)open\.e\.kuaishou\.com$/.test(host)) kind = 'ks';
  else if (/(^|\.)gdfp\.gifshow\.com$/.test(host)) kind = 'kslog';
  else if (/(^|\.)api-access\.pangolin-sdk-toutiao\.com$/.test(host)) kind = 'pgl';
  else if (/(^|\.)mobads\.baidu\.com$/.test(host)) kind = 'bd';
  else if (/(^|\.)pglstatp-toutiao\.com$/.test(host)) kind = 'cdn';

  if (!kind) {
    $done({});
    return;
  }

  const orig = ($response && $response.body) || '';

  // === 快手埋点: 不动 ===
  if (kind === 'kslog') {
    console.log(`[MixlinkNoAd] pass through (ks log): ${url.slice(0, 80)}`);
    $done({});
    return;
  }

  // === 埋点上报类路径 (快手 open 下的 logBatch 等): 原样返回 ===
  if (kind === 'ks' && /\/rest\/e\/v3\/open\/(logBatch|log|report)/i.test(url)) {
    console.log(`[MixlinkNoAd] pass through (ks report): ${url.slice(0, 80)}`);
    $done({});
    return;
  }

  // === 快手广告配置: 把 data 掏空, result 保持 1 让 SDK 认为"正常但无广告" ===
  if (kind === 'ks') {
    let out = { result: 1, errorMsg: 'OK', data: '' };
    try {
      const obj = JSON.parse(orig);
      if (obj && typeof obj === 'object') {
        out = obj;
        out.data = '';
        if (typeof out.result === 'number') out.result = 1;
        if (typeof out.errorMsg === 'string') out.errorMsg = 'OK';
        console.log('[MixlinkNoAd] kuaishou config: data emptied');
      }
    } catch (e) {
      console.log(`[MixlinkNoAd] kuaishou config not JSON, use empty stub: ${e.message}`);
    }
    $done({ body: JSON.stringify(out) });
    return;
  }

  // === 百度 GDT: 返回空对象 ===
  if (kind === 'bd') {
    console.log('[MixlinkNoAd] baidu gdt: emptied');
    $done({ body: JSON.stringify({}) });
    return;
  }

  // === 穿山甲 SDK 配置 / 穿山甲素材样式 CDN: 返回空 body ===
  console.log(`[MixlinkNoAd] pangolin (${kind}) emptied`);
  $done({ body: '' });
})();
