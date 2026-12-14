const SW_VERSION="v50";
/* キャッシュ名はデプロイ (スコープ) ごとに分ける: 同名ゲームの別
   デプロイ (同一オリジン別パス) とキャッシュを共有・削除し合わない。
   ルート配置 (397-slot.github.io) は従来名のまま。 */
const SCOPE_PATH=new URL(self.registration.scope).pathname;
const SCOPE_SUFFIX=SCOPE_PATH==="/"?"":"@"+encodeURIComponent(SCOPE_PATH);
const CACHE_NAME="sakuna-sumasuro-pwa-"+SW_VERSION+SCOPE_SUFFIX;
const STAGING_NAME=CACHE_NAME+"-installing";
const ASSETS=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
const ASSET_PATHS=ASSETS.map(a=>new URL(a,self.registration.scope).pathname);
/* 自キャッシュだけを検索する (v50): caches.match の全キャッシュ横断
   検索だと、非ルート配置で残った旧キャッシュが旧版を返し続ける。 */
function ownMatch(key){
  return caches.open(CACHE_NAME).then(c=>c.match(key));
}
self.addEventListener("install",e=>{
  /* HTTPキャッシュの旧index.htmlを新キャッシュへ保存しないよう、
     全アセットを cache:"reload" でネットワークから取得する。
     取得は一時キャッシュへ staging し、全件成功してから本キャッシュ
     へ移す。同版SW再インストールが失敗しても、動作中の同版
     キャッシュを消さない (v50)。 */
  e.waitUntil((async()=>{
    const staging=await caches.open(STAGING_NAME);
    try{
      await Promise.all(ASSETS.map(async a=>{
        const res=await fetch(new Request(new URL(a,self.registration.scope),{cache:"reload"}));
        if(!res.ok||res.status===206)throw new Error("install fetch failed: "+a+" "+res.status);
        await staging.put(a,res);
      }));
      const cache=await caches.open(CACHE_NAME);
      for(const a of ASSETS){
        const hit=await staging.match(a);
        if(hit)await cache.put(a,hit);
      }
    }finally{
      await caches.delete(STAGING_NAME).catch(()=>{});
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>{
    if(k===CACHE_NAME)return false;
    /* 自デプロイの旧版だけを消す: 版付き命名 + 自スコープ接尾辞に
       一致するもののみ (staging残骸含む)。同名別デプロイ・他ゲーム
       には触れない。非ルート配置で接尾辞なしの旧キャッシュが残って
       も、fetch は自キャッシュ限定なので旧版は返らない。 */
    const m=/^sakuna-sumasuro-pwa-v\d+(@[^@]+)?(-installing)?$/.exec(k);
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
  const isDoc=url.pathname===SCOPE_PATH||url.pathname===SCOPE_PATH+"index.html";
  // サイト更新の事前確認fetchはネットワーク必須 (ヘッダ/専用パス/
  // 非ナビゲーションの更新確認クエリ)。キャッシュに当たって
  // オフラインでも成功判定にならないよう素のfetch結果を返す。
  // ただし更新確認クエリ付きURLへの通常遷移 (ブックマーク等) は
  // オフライン時に本体文書へフォールバックする (v50)。
  if(e.request.headers.get("x-sakuna-update-check")||url.pathname.endsWith("__sakuna_update_check__")){
    e.respondWith(fetch(e.request,{cache:"no-store"}));
    return;
  }
  if(url.searchParams.has("sakuna-update-check")){
    if(e.request.mode==="navigate"&&isDoc){
      e.respondWith(fetch(e.request,{cache:"no-store"}).catch(()=>ownMatch("./index.html")));
    }else{
      e.respondWith(fetch(e.request,{cache:"no-store"}));
    }
    return;
  }
  // YouTube等のクロスオリジンはキャッシュせず素通し（MV埋め込みはオンライン必須）
  if(url.origin!==self.location.origin)return;
  // ogp.png はX等のカード取得先。実行時キャッシュ対象外とし、
  // 常にネットワークから返す (差し替えが即反映される)。
  if(url.pathname===SCOPE_PATH+"ogp.png")return;
  if(isDoc){
    /* アプリ本体だけ ignoreSearch 相当 (クエリ付きブックマークでも
       オフラインで開ける)。保存は正規キーへだけ行う。検索は
       自キャッシュ限定 (v50)。 */
    e.respondWith(ownMatch("./index.html").then(hit=>{
      if(hit)return hit;
      return fetch(e.request).then(res=>{
        if(res.ok&&res.status!==206){
          const copy=res.clone();
          e.waitUntil(caches.open(CACHE_NAME).then(c=>c.put("./index.html",copy)).catch(()=>{}));
        }
        return res;
      });
    }).catch(err=>{
      if(e.request.mode==="navigate")return ownMatch("./index.html");
      throw err;
    }));
    return;
  }
  /* 本体以外は既知アセットだけキャッシュ対象。クエリ付き要求は
     キャッシュバスティングを効かせるため正規キーで返さず
     ネットワークへ素通しし、保存もしない (v50)。 */
  if(url.search)return;
  const assetIdx=ASSET_PATHS.indexOf(url.pathname);
  if(assetIdx<0)return;
  const key=ASSETS[assetIdx];
  e.respondWith(ownMatch(key).then(hit=>{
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
