// flightradar24 - Gold 订阅解锁 — QX (Quantumult X) 版
// v1.0.1 · 2026-11-23 20:58
// 移植自 loon/flightradar24/flightradar24.js
//
// 抓包来源: 第三方维护者 (ddgksf2013)
//
// v1.0.1 改动:
//   1. 匹配正则去掉 \w{9} 兜底分支, 只精确匹配 /mobile/user-session
//      (原 pattern 会误吞 bookmarks / flightdata 等 9 字符路径段)
//   2. Content-Length 改用 UTF-8 字节数 (原来是字符数, 塞非 ASCII 会截断)

// UTF-8 字节数 (不依赖 TextEncoder, 兼容老 JSCore)
function utf8Len(str) {
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) { n += 4; i++; }
      else n += 3; // 孤立高代理项, 按 3 字节算
    }
    else n += 3;
  }
  return n;
}

const url = $request.url;
if (/^https?:\/\/mobile\.flightradar24\.com\/mobile\/user-session/.test(url)) {
  const obj = {"status":"success","userData":{"oAuthId":null,"idUser":10350270,"dateExpires":4667755225,"subscriptionKey":"wNxX9JZxf9BafW5nXRHZQ-BMCAnO5b68Vzl9MxETIgQ","countryCode":null,"dateLastLogin":"2022-10-23 16:18:03","oAuthType":null,"isActive":true,"hasConsented":true,"localeCode":"en_GB","name":"ddgksf2013","typeSource":"gmail","subscriptions":{"0":{"dateExpires":4667755225,"sku":"subscription.premium.gold.annual","originalBillingPeriod":365,"typePlatform":"ios","typeStatus":"active","name":"Gold","typeSubscription":"annual"}},"tokenLogin":"","accessToken":"","publicKey":null,"identity":"ddgksf2013","isLoggedin":true,"accountType":"subscriber","isAnonymousAccount":false,"hasPassword":false,"features":{"app.ios":"enabled","map.info.flight.ems.mach":"enabled","map.layer.ndb.alt.high":"enabled","map.filters.max":25,"user.fleets.max.aircraft":1000,"map.layer.atc":"enabled","map.info.flight.ground-speed":"enabled","map.view.list":"enabled","map.info.flight.track":"enabled","map.info.flight.ems.tas":"enabled","map.layer.waypoints":"enabled","map.layer.weather.auradar":"enabled","map.info.flight.airspace":"enabled","map.info.aircraft.type":"enabled","history.playback.flight.days":365,"history.playback.global.days":365,"map.data.delaystats":"enabled","user.fleets.max":3,"map.data.flarm":"enabled","map.info.flight.ems.ias":"enabled","map.layer.weather.radar.global":"enabled","support.platform":"Limited","map.view.3d.basic":3,"map.info.aircraft.msn":"enabled","map.data.satellite":"enabled","support.level":"Yes","map.info.flight.ems.wind":"enabled","map.layer.ndb.charts":"enabled","map.view.radar":"enabled","history.flight.days":365,"map.view.multi":"enabled","map.info.aircraft.code":"enabled","map.widgets.last_clicked_flights":"enabled","map.info.flight.calibrated-altitude":"enabled","user.alerts.max":25,"map.layer.tracks.oceanic":"enabled","map.info.airport.arrivals":"enabled","map.info.flight.ems.oat":"enabled","map.view.delay":"enabled","map.layer.weather.naradar":"enabled","map.widgets.bookmarks.max":25,"user.sessions.max":3,"map.info.airport.departures":"enabled","map.info.aircraft":"full","map.data.ads-b":"enabled","history.playback.days":365,"map.data.mlat":"enabled","map.view.3d":"enabled","map.info.flight.position":"enabled","adverts":"disabled","map.view.fullscreen":"enabled","map.layer.ndb.alt.low":"enabled","map.layer.weather.satellite":"enabled","map.layer.weather.volcano":"enabled","app.android":"enabled","map.data.faa":"enabled","user.users":1,"usage.rights":"Private","map.search":"enabled","map.timeout.mins":-1,"map.info.flight.squawk":"enabled","map.layer.weather":"enabled","map.info.flight":"full","history.aircraft.days":365,"map.info.aircraft.registration":"enabled","map.tracking.live":"enabled","map.layer.navdata":"enabled","history.flight.kml":25,"map.info.flight.ems":"enabled","map.info.flight.vertical-speed":"enabled","map.widgets.bookmarks":"enabled","map.labels.rows":4,"map.status.flight":"enabled","map.info.aircraft.age":"enabled","map.info.flight.ems.alt.gps":"enabled","map.layer.ndb":"enabled","map.info.airport.onground.hours":720,"map.layer.vor":"enabled","map.view.fleet.onground":1,"map.layer.weather.radar":"enabled","user.bookmarks.max":25},"oAuth":null},"transactions":{"20001133865890":{"status":"valid","match":"self","expires":4667755225000,"started":1666542025000}},"message":"Subscription has been successfully created","msg":"Subscription has been successfully created","response_code":100,"success":true,"token":"","responseCode":100,"accessToken":""};
  const body = JSON.stringify(obj);
  $done({
    status: "HTTP/1.1 200 OK",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": String(utf8Len(body)),
      "Connection": "keep-alive",
      "Server": "Tengine"
    },
    body: body
  });
} else {
  $done({});
}