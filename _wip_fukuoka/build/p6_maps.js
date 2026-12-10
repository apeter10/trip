/* ============================================================
   Google Maps：每日路線 + 編號標記 + 各段車程
   （若金鑰有來源網域限制而失敗，自動切換為免金鑰站點面板）
   ============================================================ */
function initMaps(){
  if(!(window.google&&google.maps)){return;}
  DAYS.forEach(buildDayMap);
}
window.initMaps=initMaps;

/* 失敗原因分流：三種原因的解法完全不同，訊息要能區分 */
function mapErrorHtml(reason){
  const tail='<br><span class="small">改完最多 <b>5 分鐘</b>才生效，之後請<b>強制重新整理</b>（Cmd／Ctrl + Shift + R）。'+
    '在此之前，上方站點與「開啟整日路線」按鈕均可正常使用；各段估算車程／距離見上方各站「↳ 與上一站」標註。</span>';
  if(reason==="timeout")
    return '<b>⚠️ Maps JavaScript API 在 4.5 秒內沒有載入完成。</b>'+
      '<br>常見原因：網路或擴充套件擋掉了 <code>maps.googleapis.com</code>、指令碼載入失敗、或金鑰參數有誤。'+
      '<br>請開瀏覽器主控台（F12 → Console）看實際錯誤訊息。'+tail;
  /* reason === "auth" */
  return '<b>⚠️ 金鑰驗證失敗（<code>gm_authFailure</code>）。</b>頁面上通常會同時跳出 Google 的「這個網頁無法正確載入 Google 地圖」灰色地圖。'+
    '依可能性排序：'+
    '<br>① <b>帳單／試用期</b> —— Google Maps Platform <b>需要有效的帳單帳戶</b>。免費試用期結束、或專案仍是 Demo Project 時，即使所有 API 都已啟用也會變成灰色地圖。'+
    '<br>② <b>HTTP 參照網址（referrer）限制</b>未涵蓋本頁網址。注意結尾的 <code>/*</code> 不能省：要寫 <code>https://your.site/*</code>，只寫 <code>https://your.site/子目錄</code> 不會匹配更深的路徑。'+
    '<br>③ <b>API 限制</b>未勾選 <b>Maps JavaScript API</b>。'+tail;
}

function activateMapFallback(reason){
  if(window.__mapsOK||window.__mapsFallback) return;
  window.__mapsFallback=true;
  const msg=mapErrorHtml(reason||"auth");
  DAYS.forEach(day=>{
    const el=document.getElementById("map-day"+day.n);
    if(el){
      const stops=day.mapSeq.map(s=>{const p=P[s.id];const color=s.num==="0"?"#e53e3e":"#2b6cb0";
        return '<a class="mapstop" target="_blank" rel="noopener" href="'+gmapsSearch(p.q)+'">'+
          '<span class="num" style="background:'+color+'">'+s.num+'</span>'+p.zh+'</a>';}).join("");
      el.className="mapfallback";
      el.innerHTML='<div class="mf-head">🗺️ 本日路線站點（住宿為 0，依造訪順序 1·2·3…，點擊開啟 Google Maps）</div>'+
        '<div class="mf-stops">'+stops+'</div>'+
        '<a class="btnlink" target="_blank" rel="noopener" href="'+dayDirUrl(day)+'">🧭 用 Google Maps 開啟整日完整路線（自駕導航）</a>';
    }
    const legEl=document.getElementById("leg-day"+day.n);
    if(legEl) legEl.innerHTML=msg;
  });
}
window.gm_authFailure=function(){activateMapFallback("auth");};
window.addEventListener("load",function(){
  setTimeout(function(){ if(!window.__mapsOK) activateMapFallback("timeout"); },4500);
});

/* 每日地圖分兩層：
   1) 編號標記＋造訪順序虛線 —— 只用 Maps JavaScript API 本身，一定畫得出來。
   2) 再用 Routes Library（Route.computeRoutes，走 Routes API）算真實行車路線；
      成功就換成沿道路的路線＋各段即時車程，失敗就保留虛線並顯示原因。
   不使用 DirectionsService：它吃 Directions API (Legacy)，2025/03/01 起不開放新專案。 */
function buildDayMap(day){
  const el=document.getElementById("map-day"+day.n);
  const legEl=document.getElementById("leg-day"+day.n);
  if(!el) return;
  const map=new google.maps.Map(el,{
    center:{lat:36.0,lng:139.8},zoom:8,
    mapTypeControl:false,streetViewControl:false,fullscreenControl:true,
    gestureHandling:"cooperative"
  });
  const bounds=new google.maps.LatLngBounds();
  const infow=new google.maps.InfoWindow();
  const seq=day.mapSeq.filter(s=>typeof P[s.id].lat==="number"&&typeof P[s.id].lng==="number");
  const path=seq.map(s=>({lat:P[s.id].lat,lng:P[s.id].lng}));
  seq.forEach((s,i)=>{
    const p=P[s.id], pos=path[i];
    bounds.extend(pos);
    const m=new google.maps.Marker({position:pos,map,title:s.num+"　"+p.zh,zIndex:10,
      label:{text:String(s.num),color:"#fff",fontWeight:"700",fontSize:"12px"},
      icon:{path:google.maps.SymbolPath.CIRCLE,scale:13,
        fillColor:s.num==="0"?"#e53e3e":"#2b6cb0",fillOpacity:1,strokeColor:"#fff",strokeWeight:2}});
    m.addListener("click",()=>{
      infow.setContent('<div style="color:#222;font-size:13px;max-width:240px">'+
        '<div style="font-weight:700">'+s.num+'　'+p.zh+'</div>'+
        (p.addr?'<div style="color:#555;margin-top:2px">'+p.addr+'</div>':'')+
        '<a style="display:inline-block;margin-top:4px" target="_blank" rel="noopener" href="'+gmapsSearch(p.q)+'">在 Google Maps 開啟 ↗</a></div>');
      infow.open(map,m);
    });
  });
  const dashed=path.length>1?new google.maps.Polyline({map,path,geodesic:true,strokeOpacity:0,
    icons:[{icon:{path:"M 0,-1 0,1",strokeOpacity:.75,strokeColor:"#2b6cb0",scale:3},offset:"0",repeat:"12px"}]}):null;
  if(!bounds.isEmpty()) map.fitBounds(bounds);
  window.__mapsOK=true;
  if(legEl) legEl.innerHTML='<b>🛣️ 正在向 Google 計算實際行車路線…</b>';
  drawRealRoute(map,seq,path,dashed,legEl);
}

async function drawRealRoute(map,seq,path,dashed,legEl){
  if(path.length<2) return;
  try{
    if(typeof google.maps.importLibrary!=="function") throw new Error("NO_IMPORT_LIBRARY");
    const lib=await google.maps.importLibrary("routes");
    const Route=lib&&lib.Route;
    if(!Route||typeof Route.computeRoutes!=="function") throw new Error("NO_ROUTE_CLASS");
    const res=await Route.computeRoutes({
      origin:path[0],
      destination:path[path.length-1],
      intermediates:path.slice(1,-1).map(ll=>({location:ll})),
      travelMode:"DRIVING",
      fields:["path","legs"]
    });
    const route=res&&res.routes&&res.routes[0];
    if(!route) throw new Error("ZERO_RESULTS");
    route.createPolylines().forEach(pl=>pl.setMap(map));
    if(dashed) dashed.setMap(null);
    if(legEl) legEl.innerHTML=routeLegsHtml(route.legs||[],seq);
  }catch(e){
    if(legEl) legEl.innerHTML=routeErrorHtml(e);
  }
}

function fmtDur(ms){
  if(typeof ms!=="number") return "—";
  const m=Math.round(ms/60000), h=Math.floor(m/60);
  return (h?h+" 小時 ":"")+(m%60)+" 分";
}
function fmtDist(meters){ return typeof meters==="number"?(meters/1000).toFixed(1)+" km":"—"; }

function routeLegsHtml(legs,seq){
  let totMs=0,totM=0;
  let html='<b>🛣️ 各段行車（Google Routes 即時計算，自駕）</b>';
  legs.forEach((lg,i)=>{
    if(!seq[i+1]) return;
    const ms=lg.durationMillis, m=lg.distanceMeters;
    if(typeof ms==="number") totMs+=ms;
    if(typeof m==="number") totM+=m;
    const over=typeof ms==="number"&&ms>120*60000;
    html+='<div class="legline"><b>'+seq[i].num+'→'+seq[i+1].num+'</b> '+P[seq[i].id].zh+' → '+P[seq[i+1].id].zh+
      '：<span'+(over?' style="color:#ef8a8a;font-weight:700"':'')+'>行車 '+fmtDur(ms)+'</span>（'+fmtDist(m)+'）'+
      (over?' ⚠️ 超過 2 小時':'')+'</div>';
  });
  html+='<div class="legline"><b>當日行車合計（不含停留）約 '+fmtDur(totMs)+'／'+fmtDist(totM)+'</b>'+
    '　<span class="small">以目前路況估算，實際依出發時段而定；步行段（如晚餐、參道）不在此列。</span></div>';
  return html;
}

function escHtml(t){ return String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function routeErrorHtml(e){
  const msg=(e&&e.message)||String(e);
  let why;
  if(/NO_IMPORT_LIBRARY|NO_ROUTE_CLASS/.test(msg))
    why='目前載入的 Maps JavaScript API 版本沒有提供 Routes Library 的 <code>Route</code> 類別。';
  else if(/PERMISSION|DENIED|not been used|disabled|API_KEY|403/i.test(msg))
    why='Routes API 拒絕了這個金鑰。請確認 <b>Routes API</b> 已啟用、且有勾在金鑰的「API 限制」清單內，帳單帳戶有效。';
  else if(/ZERO_RESULTS|NOT_FOUND|INVALID/i.test(msg))
    why='Routes 找不到可行駛的路線（某站點座標可能落在無法通行的位置）。';
  else
    why='Routes 回傳了未預期的錯誤。';
  return '<b>⚠️ 實際行車路線沒有畫出來，目前顯示的是順序示意虛線。</b>'+why+
    '<br><span class="small">錯誤訊息：<code>'+escHtml(msg).slice(0,300)+'</code></span>'+
    '<br><span class="small">標記與站點連結不受影響；各段車程見上方各站「↳ 與上一站」標註，導航請按「用 Google Maps 開啟整日路線」。</span>';
}

