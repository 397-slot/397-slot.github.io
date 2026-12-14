const SW_VERSION="v49";
/* キャッシュ名はデプロイ (スコープ) ごとに分ける: 同名ゲームの別
   デプロイ (同一オリジン別パス) とキャッシュを共有・削除し合わない。
   ルート配置 (397-slot.github.io) は従来名のまま。 */
const SCOPE_PATH=new URL(self.registration.scope).pathname;
const SCOPE_SUFFIX=SCOPE_PATH==="/"?"":"@"+encodeURIComponent(SCOPE_PATH);
const CACHE_NAME="sakuna-sumasuro-pwa-"+SW_VERSION+SCOPE_SUFFIX;
const ASSETS=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
const ASSET_PATHS=ASSETS.map(a=>new URL(a,self.registration.scope).pathname);
self.addEventListener("install",e=>{
  /* HTTPキャッシュの旧index.htmlを新キャッシュへ保存しないよう、
     全アセットを cache:"reload" でネットワークから取得する。
     1件でも失敗したらinstall自体を失敗させ、旧SW・旧キャッシュの
     まま遊べる状態を保つ (中途半端な新キャッシュを作らない)。 */
  e.waitUntil(caches.open(CACHE_NAME).then(cache=>Promise.all(ASSETS.map(a=>
    fetch(new Request(new URL(a,self.registration.scope),{cache:"reload"})).then(res=>{
      if(!res.ok||res.status===206)throw new Error("install fetch failed: "+a+" "+res.status);
      return cache.put(a,res);
    })
  ))).then(()=>self.skipWaiting()).catch(err=>
    caches.delete(CACHE_NAME).then(()=>{throw err;})
  ));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>{
    if(k===CACHE_NAME)return false;
    /* 自デプロイの旧版だけを消す: 版付き命名 + 自スコープ接尾辞に
       一致するもののみ。同名別デプロイ・他ゲームには触れない。
       ルート配置では接尾辞なしの旧版 (v48以前) も自デプロイ分。 */
    const m=/^sakuna-sumasuro-pwa-v\d+(@.*)?$/.exec(k);
    if(!m)return false;
    return (m[1]||"")===SCOPE_SUFFIX;
  }).map(k=>caches.delete(k)))).then(()=>self.clients.claim()).then(()=>
    /* ページ側の同版バナー抑制用に自版を通知する */
    self.clients.matchAll({type:"window"}).then(cs=>
      cs.forEach(c=>c.postMessage({type:"sakuna-sw-version",version:SW_VERSION})))
  ));
});
self.addEventListener("message",e=>{
  if(e.data&&e.data.type==="sakuna-sw-version?"&&e.source)
    e.source.postMessage({type:"sakuna-sw-version",version:SW_VERSION});
});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  // サイト更新の事前確認fetchだけはネットワーク必須: キャッシュに
  // 当たってオフラインでも成功判定にならないよう、Cache Storageを
  // 読まず・書かず、フォールバックもせず素のfetch結果をそのまま返す
  // (オフラインではrejectし、ページ側が更新を中止する)。
  if(e.request.headers.get("x-sakuna-update-check")||url.searchParams.has("sakuna-update-check")||url.pathname.endsWith("__sakuna_update_check__")){
    e.respondWith(fetch(e.request,{cache:"no-store"}));
    return;
  }
  // YouTube等のクロスオリジンはキャッシュせず素通し（MV埋め込みはオンライン必須）
  if(url.origin!==self.location.origin)return;
  // ogp.png はX等のカード取得先。実行時キャッシュ対象外とし、
  // 常にネットワークから返す (差し替えが即反映される)。
  if(url.pathname===SCOPE_PATH+"ogp.png")return;
  const isDoc=url.pathname===SCOPE_PATH||url.pathname===SCOPE_PATH+"index.html";
  if(isDoc){
    /* アプリ本体だけ ignoreSearch 相当 (クエリ付きブックマークでも
       オフラインで開ける)。保存は正規キーへだけ行う。 */
    e.respondWith(caches.match("./index.html").then(hit=>{
      if(hit)return hit;
      return fetch(e.request).then(res=>{
        if(res.ok&&res.status!==206){
          const copy=res.clone();
          e.waitUntil(caches.open(CACHE_NAME).then(c=>c.put("./index.html",copy)).catch(()=>{}));
        }
        return res;
      });
    }).catch(err=>{
      if(e.request.mode==="navigate")return caches.match("./index.html");
      throw err;
    }));
    return;
  }
  /* 本体以外は既知アセットだけキャッシュ対象 (ignoreSearchなし)。
     同一スコープの任意パス・任意クエリの200応答を保存しない。 */
  const assetIdx=ASSET_PATHS.indexOf(url.pathname);
  if(assetIdx<0)return;
  const key=ASSETS[assetIdx];
  e.respondWith(caches.match(key).then(hit=>{
    if(hit)return hit;
    return fetch(e.request).then(res=>{
      // 異常応答(404/500等)や206 Partial Contentはキャッシュに保存しない。
      if(res.ok&&res.status!==206){
        const copy=res.clone();
        e.waitUntil(caches.open(CACHE_NAME).then(c=>c.put(key,copy)).catch(()=>{}));
      }
      return res;
    });
  }));
});
