const CACHE_NAME="sakuna-sumasuro-pwa-v42";
const ASSETS=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME&&k.startsWith("sakuna-sumasuro-")).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  // サイト更新の事前確認fetchだけはネットワーク必須: キャッシュに
  // 当たってオフラインでも成功判定にならないよう、Cache Storageを
  // 読まず・書かず、フォールバックもせず素のfetch結果をそのまま返す
  // (オフラインではrejectし、ページ側が更新を中止する)。
  const url=new URL(e.request.url);
  if(e.request.headers.get("x-sakuna-update-check")||url.searchParams.has("sakuna-update-check")||url.pathname.endsWith("__sakuna_update_check__")){
    e.respondWith(fetch(e.request,{cache:"no-store"}));
    return;
  }
  // YouTube等のクロスオリジンはキャッシュせず素通し（MV埋め込みはオンライン必須）
  if(url.origin!==self.location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>{
    if(hit)return hit;
    return fetch(e.request).then(res=>{
      // 異常応答(404/500等)はキャッシュに保存しない。正常応答(200系)だけ保存し、
      // put完了までwaitUntilでSWを保持する。
      if(res.ok){
        const copy=res.clone();
        e.waitUntil(caches.open(CACHE_NAME).then(c=>c.put(e.request,copy)));
      }
      return res;
    });
  }).catch(()=>caches.match("./index.html")));
});
