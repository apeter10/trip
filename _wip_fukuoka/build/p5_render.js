/* ============================================================
   渲染：TOC
   ============================================================ */
const TOC=[["status","必辦事項"],["info","基本資訊"],["overview","行程總覽"],
  ["days","每日行程"],["veg","素食計畫"],["weather","天氣打包"],["cost","費用"]];
document.getElementById("toc").innerHTML=TOC.map(t=>'<a href="#'+t[0]+'">'+t[1]+'</a>').join("");

/* 於 htmlpreview 等注入 <base> 的環境下，攔截頁內錨點改為捲動 */
document.addEventListener("click",function(e){
  var a=e.target.closest&&e.target.closest('a[href^="#"]');
  if(!a)return;
  var id=a.getAttribute("href").slice(1);
  if(!id)return;
  var el=document.getElementById(id);
  if(!el)return;
  e.preventDefault();
  el.scrollIntoView({behavior:"smooth",block:"start"});
  try{ if(history.replaceState) history.replaceState(null,"","#"+id); }catch(_){ }
});

document.getElementById("weatherCard").innerHTML=WEATHER_HTML;

/* ============================================================
   渲染：行程總覽表
   ============================================================ */
(function(){
  const head=["日期","路線順序","主要景點","午餐","晚餐","當日住宿","車程概估"];
  document.getElementById("overviewTable").innerHTML=
    "<thead><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+
    OVERVIEW.map(r=>"<tr>"+r.map((c,i)=>"<td data-label='"+head[i]+"'"+(i===1?" class='wide'":"")+">"+c+"</td>").join("")+"</tr>").join("")+
    "</tbody>";
})();

/* ============================================================
   渲染：每日行程卡 + 地圖容器
   ============================================================ */
function telLink(tel){
  /* 只把第一組看起來像日本市話／手機的號碼做成可撥號連結（+81） */
  const m=/0\d{1,4}-\d{1,4}-\d{3,4}/.exec(tel||"");
  if(!m) return tel;
  return tel.replace(m[0],'<a href="tel:+81'+m[0].replace(/-/g,"").slice(1)+'">'+m[0]+'</a>');
}
(function(){
  const C=document.getElementById("dayContainer");
  let html="";
  DAYS.forEach(day=>{
    const hotel=P[day.hotelId];
    html+='<div class="day"><div class="day-head"><h3>Day '+day.n+'　'+day.date+'（'+day.dow+'）　'+day.region+'</h3>'+
          '<div class="meta">當日住宿：'+(day.hotelLabel||hotel.zh)+'　｜　'+day.summary+'</div></div><div class="day-body">';
    if(day.note) html+='<div class="banner note" style="margin-bottom:6px">'+day.note+'</div>';
    let curSeg="";
    day.items.forEach(it=>{
      const p=P[it.id];
      if(it.seg!==curSeg){curSeg=it.seg;html+='<div class="seg-label">'+segIcon(curSeg)+' '+curSeg+'</div>';}
      const cls=it.role==="meal"?"meal":it.role==="market"?"market":it.role==="move"?"move":"";
      html+='<div class="stop '+cls+'">';
      html+='<div class="top"><span class="time mono">'+it.t+'</span>'+
            '<span class="name"><a href="'+gmapsSearch(p.q)+'" target="_blank" rel="noopener">'+p.zh+'</a></span>'+
            '<span class="pill p-cat">'+roleLabel(it.role,p)+'</span>'+ioPill(p.io)+
            (isMeal(p)?dietPills(p):"")+'</div>';
      if(it.pdrive&&it.pdrive!=="—")
        html+='<div class="seglog">↳ 與上一站：'+it.pdrive+(it.pdist&&it.pdist!=="—"?'　距離 '+it.pdist:'')+'</div>';
      html+='<dl>';
      /* it.brief：同一地點當天已列過（或只是出發／返回住宿）時，只顯示注意事項，不重複整張資料卡 */
      if(!it.brief){
        if(p.ja&&p.ja!==p.zh) html+='<dt>日文名</dt><dd>'+p.ja+'</dd>';
        if(p.addr) html+='<dt>地址</dt><dd>'+p.addr+'</dd>';
        if(p.tel) html+='<dt>電話</dt><dd>'+telLink(p.tel)+'</dd>';
        if(p.hours) html+='<dt>營業時間</dt><dd>'+p.hours+'</dd>';
        if(p.closed) html+='<dt>公休日</dt><dd>'+p.closed+'</dd>';
        if(p.price) html+='<dt>'+(isMeal(p)?'預算':p.cat==="住宿"?'房價':'票價')+'</dt><dd>'+p.price+'</dd>';
        if(p.dwell&&p.dwell!=="—"&&it.role!=="move") html+='<dt>建議停留</dt><dd>'+p.dwell+'</dd>';
        if(p.kid&&p.kid!=="—") html+='<dt>'+(p.cat==="住宿"?'房型設施':'親子')+'</dt><dd>'+p.kid+'</dd>';
        if(isMeal(p)||p.veg){
          html+='<dt>飲食</dt><dd>'+(p.veg?p.veg+'｜':'')+'蛋奶素：'+(p.lo||'—')+'｜去五辛：'+(p.fs||'—')+'</dd>';
        }
        if(p.confirm) html+='<dt style="color:#e0b15a">待確認</dt><dd>'+p.confirm+'</dd>';
      }
      if(it.x) html+='<dt>注意事項</dt><dd>'+it.x+'</dd>';
      if(!it.brief&&p.note) html+='<dt>備註</dt><dd class="small">'+p.note+'</dd>';
      html+='</dl>';
      html+='</div>';
    });
    html+='<h3 style="margin-top:18px">🗺️ Day '+day.n+' 地圖（住宿為 0，依序 1·2·3…）</h3>';
    if(day.mapnote) html+='<p class="small">'+day.mapnote+'</p>';
    html+='<div id="map-day'+day.n+'" class="mapbox"></div>';
    html+='<div id="leg-day'+day.n+'" class="leglist">地圖載入中…若長時間空白，請改用下方連結。</div>';
    html+='<a class="btnlink" target="_blank" rel="noopener" href="'+dayDirUrl(day)+'">🧭 用 Google Maps 開啟整日路線</a>';
    html+='</div></div>';
  });
  C.innerHTML=html;
})();

function segIcon(s){return s==="上午"?"🌅":s==="中午"?"🍱":s==="下午"?"☀️":"🌙";}
function roleLabel(role,p){
  if(role==="meal") return "用餐";
  if(role==="market") return "採買";
  if(role==="move") return p.cat==="住宿"?"住宿":p.cat==="機場"?"機場":"移動";
  return p.cat||"景點";
}
function dayDirUrl(day){
  const pts=day.mapSeq.map(s=>P[s.id].q);
  const origin=encodeURIComponent(pts[0]);
  const destination=encodeURIComponent(pts[pts.length-1]);
  const way=pts.slice(1,-1).map(encodeURIComponent).join("%7C");
  let u="https://www.google.com/maps/dir/?api=1&travelmode=driving&origin="+origin+"&destination="+destination;
  if(way) u+="&waypoints="+way;
  return u;
}

/* ============================================================
   渲染：素食表
   ============================================================ */
(function(){
  const head=["時間","地點","風險","對策","補給點"];
  let rows="";
  VEG.forEach(v=>{
    const cls=/最高|高/.test(v.risk)?"p-bad":/中/.test(v.risk)?"p-warn":"p-ok";
    rows+="<tr><td data-label='時間'>"+v.when+"</td><td data-label='地點'><b>"+v.place+"</b></td>"+
      "<td data-label='風險'><span class='pill "+cls+"'>"+v.risk+"</span></td>"+
      "<td data-label='對策' class='wide'>"+v.plan+"</td><td data-label='補給點' class='small'>"+v.backup+"</td></tr>";
  });
  document.getElementById("vegTable").innerHTML="<thead><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+rows+"</tbody>";
})();

/* ============================================================
   渲染：費用表
   ============================================================ */
(function(){
  const head=["項目","概估金額","說明"];
  let rows="";
  COST.forEach(c=>{
    rows+="<tr><td data-label='項目'>"+c.item+"</td><td data-label='概估金額'><b>"+c.amt+"</b></td><td data-label='說明' class='small'>"+c.note+"</td></tr>";
  });
  rows+="<tr><td data-label='項目'><b>"+COST_TOTAL.item+"</b></td><td data-label='概估金額'><b>"+COST_TOTAL.amt+"</b></td><td data-label='說明' class='small'>"+COST_TOTAL.note+"</td></tr>";
  document.getElementById("costTable").innerHTML="<thead><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+rows+"</tbody>";
})();

