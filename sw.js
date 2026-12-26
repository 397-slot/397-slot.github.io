const SW_VERSION="v67";
/* キャッシュ名はデプロイ (スコープ) ごとに分ける: 同名ゲームの別
   デプロイ (同一オリジン別パス) とキャッシュを共有・削除し合わない。
   ルート配置 (397-slot.github.io) は従来名のまま。
   CACHE_NAME は "sakuna-sumasuro-pwa-v67" (非ルートは @スコープ付き)。
   本体表示版 APP_VERSION・README と揃えること。 */
const SCOPE_PATH=new URL(self.registration.scope).pathname;
const SCOPE_SUFFIX=SCOPE_PATH==="/"?"" :"@"+encodeURIComponent(SCOPE_PATH);
const CACHE_NAME="sakuna-sumasuro-pwa-"+SW_VERSION+SCOPE_SUFFIX;
const STAGING_NAME=CACHE_NAME+"-installing";
/* "./" と "./index.html" の二重保存を避ける (v52)。文書要求は
   どちらも "./index.html" キーで返す */
const ASSETS=["./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
const ASSET_PATHS=ASSETS.map(a=>new URL(a,self.registration.scope).pathname);
/* 自キャッシュだけを検索する。caches.open は空キャッシュを復活
   させるため、存在確認してから開く (v52) */
async function ownMatch(key){
  /* Cache Storage が reject しても respondWith を落とさず、
     ネットワークフォールバックへ進める (v67) */
  let c,hit;
  try{
    if(!(await caches.has(CACHE_NAME)))return undefined;
    c=await caches.open(CACHE_NAME);
    hit=await c.match(key);
  }catch(_){ return undefined; }
  if(!hit){
    /* has確認とopenの間に後継workerのactivate削除が挟まると、
       openが空キャッシュを復活させる (v53)。空なら消して孤児化
       させない */
    try{
      if((await c.keys()).length===0)await caches.delete(CACHE_NAME);
    }catch(_){}
  }
  return hit;
}
async function validateAsset(a,res){
  /* soft-404・想定外コンテンツを保存しない (v52) */
  const type=(res.headers.get("content-type")||"").toLowerCase();
  if(a==="./index.html"){
    if(type&&type.indexOf("text/html")<0)throw new Error("install: index not html");
    const text=await res.clone().text();
    if(text.indexOf('id="appVersion"')<0)throw new Error("install: index marker missing");
    const m=/APP_VERSION="(v\d+)"/.exec(text);
    /* sw.jsだけ先行アップロードされた場合、旧index.htmlを新
       キャッシュへ固定しない。index.html が揃うまで install を
       失敗させ、次回更新確認で再試行させる (同時コミット必須) */
    if(!m||m[1]!==SW_VERSION)throw new Error("install: index version mismatch "+(m?m[1]:"?")+" vs "+SW_VERSION);
  }else if(a==="./manifest.webmanifest"){
    const text=await res.clone().text();
    const mf=JSON.parse(text); /* 壊れていれば例外 */
    /* manifestの版・アイコン宣言まで見る (v53)。版不一致は
       同時コミットで揃うまでinstallを失敗させる */
    if(mf.version!==SW_VERSION)
      throw new Error("install: manifest version mismatch "+(mf.version||"?")+" vs "+SW_VERSION);
    const sizes=(mf.icons||[]).map(i=>i&&i.sizes);
    if(sizes.indexOf("192x192")<0||sizes.indexOf("512x512")<0)
      throw new Error("install: manifest icons missing");
  }else if(a.endsWith(".png")){
    const buf=new Uint8Array(await res.clone().arrayBuffer());
    if(buf.length<24||buf[0]!==0x89||buf[1]!==0x50||buf[2]!==0x4e||buf[3]!==0x47)
      throw new Error("install: icon not png "+a);
    /* PNG署名だけでなく実寸 (IHDR) まで見る (v53) */
    const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
    const w=dv.getUint32(16),h=dv.getUint32(20);
    const want=a.indexOf("512")>=0?512:192;
    if(w!==want||h!==want)
      throw new Error("install: icon size mismatch "+a+" "+w+"x"+h);
  }
}
self.addEventListener("install",e=>{
  /* 全アセットを cache:"reload" で取得し、検証が全件通ってから
     本キャッシュへ移す。取得・検証の失敗では動作中キャッシュに
     触れない。コピー途中の失敗では旧内容へ巻き戻す (v52) */
  e.waitUntil((async()=>{
    const fetched=await Promise.all(ASSETS.map(async a=>{
      /* 取得ハングでinstallが無期限滞留しないようタイムアウト (v53) */
      const ctl=(typeof AbortController!=="undefined")?new AbortController():null;
      const timer=ctl?setTimeout(()=>{try{ctl.abort();}catch(_){}},15000):null;
      let res;
      try{
        res=await fetch(new Request(new URL(a,self.registration.scope),
          {cache:"reload",signal:ctl?ctl.signal:undefined}));
        if(!res.ok||res.status===206)throw new Error("install fetch failed: "+a+" "+res.status);
        /* 本文の読み切りまでタイムアウトを維持する (v61): ヘッダ
           受信で解除すると、本文が止まった場合に検証・保存で
           無期限に滞留する。本文をバッファ化してから検証・保存
           するので、後段の読み取りで止まることもない */
        const buf=await res.arrayBuffer();
        const stored=new Response(buf,{status:res.status,
          statusText:res.statusText,headers:res.headers});
        await validateAsset(a,stored);
        return [a,stored];
      }finally{ if(timer)clearTimeout(timer); }
    }));
    const staging=await caches.open(STAGING_NAME);
    try{
      for(const [a,res] of fetched)await staging.put(a,res.clone());
      for(const a of ASSETS){
        if(!(await staging.match(a)))throw new Error("install staging incomplete: "+a);
      }
      const cache=await caches.open(CACHE_NAME);
      const backup={};
      for(const a of ASSETS){
        const old=await cache.match(a);
        backup[a]=old?old.clone():null;
      }
      try{
        for(const a of ASSETS){
          const hit=await staging.match(a);
          await cache.put(a,hit.clone());
        }
      }catch(err){
        /* 部分上書きを旧内容へ巻き戻す */
        for(const a of ASSETS){
          try{
            if(backup[a])await cache.put(a,backup[a]);
            else await cache.delete(a);
          }catch(_){}
        }
        throw err;
      }
    }finally{
      await caches.delete(STAGING_NAME).catch(()=>{});
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    const keys=await caches.keys();
    /* 自デプロイの旧版だけを消す。接尾辞なし旧命名は、非ルート
       配置ではルート側デプロイのものと区別できないため触れない
       (fetch は自キャッシュ限定なので旧版は返らない)。
       削除失敗で claim・版通知を止めない (v52) */
    await Promise.allSettled(keys.filter(k=>{
      if(k===CACHE_NAME)return false;
      const m=/^sakuna-sumasuro-pwa-v\d+(@[^@]+)?(-installing)?$/.exec(k);
      if(!m)return false;
      return (m[1]||"")===SCOPE_SUFFIX;
    }).map(k=>caches.delete(k)));
    await self.clients.claim().catch(()=>{});
    const cs=await self.clients.matchAll({type:"window"}).catch(()=>[]);
    cs.forEach(c=>c.postMessage({type:"sakuna-sw-version",version:SW_VERSION}));
  })());
});
self.addEventListener("message",e=>{
  if(e.data&&e.data.type==="sakuna-sw-version?"&&e.source)
    e.source.postMessage({type:"sakuna-sw-version",version:SW_VERSION,id:e.data.id});
});
function offlineGuide(){
  /* 空キャッシュのオフライン時はエラー画面でなく案内を出す (v52) */
  const html="<!doctype html><html lang=\"ja\"><head><meta charset=\"utf-8\">"+
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"+
    "<title>結城さくな スロット</title></head>"+
    "<body style=\"font-family:sans-serif;background:#171126;color:#f3eafd;padding:24px;line-height:1.7\">"+
    "<h1 style=\"font-size:18px\">オフラインのため読み込めませんでした</h1>"+
    "<p>オンラインに接続してから、もう一度開いてください。一度オンラインで開くと、次回からはオフラインでも遊べます。</p>"+
    "<p><button onclick=\"location.reload()\" style=\"padding:10px 20px;border-radius:999px;border:0;background:#ffb7d5;color:#3a1024;font-weight:700\">再読み込み</button></p>"+
    "</body></html>";
  return new Response(html,{status:200,headers:{"content-type":"text/html; charset=utf-8"}});
}
async function runtimeCache(key,res){
  /* 実行時再保存 (v52): キャッシュだけ消えた状態 (SW残存) でも
     オンライン再読込で自己修復する (caches.has を前提にしない)。
     install時と同等の内容検証を通ったものだけ保存し、キャプティブ
     ポータル/soft-404の200応答や次版indexを現行キャッシュへ
     固定しない。既に後継workerがactivate済みなら旧名キャッシュを
     再生成しない (孤児化レース防止) */
  try{
    if(self.registration.active&&self.serviceWorker&&
       self.registration.active!==self.serviceWorker)return;
    await validateAsset(key,res.clone());
    if(self.registration.active&&self.serviceWorker&&
       self.registration.active!==self.serviceWorker)return;
    const c=await caches.open(CACHE_NAME);
    if(self.registration.active&&self.serviceWorker&&
       self.registration.active!==self.serviceWorker){
      /* 後継activateの削除と競合して旧名キャッシュを復活させた
         場合は、空のまま残さず消す (v53) */
      try{ if((await c.keys()).length===0)await caches.delete(CACHE_NAME); }catch(_){}
      return;
    }
    await c.put(key,res);
  }catch(_){/* 検証失敗・保存失敗は表示に影響させない */}
}
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  const isDoc=url.pathname===SCOPE_PATH||url.pathname===SCOPE_PATH+"index.html"||
    (SCOPE_PATH!=="/"&&url.pathname===SCOPE_PATH.slice(0,-1));
  /* 更新確認分岐より先にオリジンを確認する (v53) */
  if(url.origin!==self.location.origin)return;
  if(e.request.headers.get("x-sakuna-update-check")||url.pathname.endsWith("__sakuna_update_check__")){
    e.respondWith(fetch(e.request,{cache:"no-store"}));
    return;
  }
  if(url.searchParams.has("sakuna-update-check")){
    if(e.request.mode==="navigate"&&isDoc){
      e.respondWith(fetch(e.request,{cache:"no-store"})
        .catch(async()=>(await ownMatch("./index.html"))||offlineGuide()));
    }else{
      e.respondWith(fetch(e.request,{cache:"no-store"}));
    }
    return;
  }
  if(url.pathname===SCOPE_PATH+"ogp.png")return;
  if(isDoc){
    e.respondWith((async()=>{
      const hit=await ownMatch("./index.html");
      if(hit)return hit;
      try{
        const res=await fetch(e.request);
        if(res.ok&&res.status!==206){
          e.waitUntil(runtimeCache("./index.html",res.clone()));
        }
        return res;
      }catch(err){
        if(e.request.mode==="navigate")return offlineGuide();
        throw err;
      }
    })());
    return;
  }
  if(url.search)return;
  const assetIdx=ASSET_PATHS.indexOf(url.pathname);
  if(assetIdx<0)return;
  const key=ASSETS[assetIdx];
  e.respondWith((async()=>{
    const hit=await ownMatch(key);
    if(hit)return hit;
    try{
      const res=await fetch(e.request);
      if(res.ok&&res.status!==206){
        e.waitUntil(runtimeCache(key,res.clone()));
      }
      return res;
    }catch(err){
      /* manifest/アイコンのキャッシュミス+オフラインで
         respondWithをrejectさせない (v53)。代替応答を返す */
      if(key==="./manifest.webmanifest")
        return new Response("{}",{status:200,
          headers:{"content-type":"application/manifest+json"}});
      return new Response("",{status:504,statusText:"offline"});
    }
  })());
});
