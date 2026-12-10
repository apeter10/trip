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
  const rows=[
    ["Day1 09/25(五)<br><span class='small'>BR198 13:25 落地</span>","成田機場→酒酒井 OUTLETS(60分)→<b>池袋</b>扭蛋百貨→<b>新宿</b>世界堂本店→AIN SOPH. Journey→中野 Life 超市",
      "酒酒井 OUTLETS／<b>扭蛋百貨</b>／世界堂 新宿本店","（機上餐＋OUTLETS 墊胃）","<b>AIN SOPH. Journey 新宿 20:30（純素）</b>","中野住宿","約 95 km／約 2.5 小時"],
    ["Day2 09/26(六)","中野→三鷹(吉卜力)→筑波(狗狗樂園)→日光",
      "<b>三鷹之森吉卜力美術館</b>／筑波狗狗樂園","車上・守谷 SA","<b>お食事処 あずま 18:30</b><br><span class='small'>（需先電話確認打烊時間）</span>","日光いろは","約 260 km／約 4 小時"],
    ["Day3 09/27(日)","日光いろは→東照宮→山內茶寮→(いろは坂)→華嚴瀑布→星の宿→神橋",
      "<b>日光東照宮</b>／<b>華嚴瀑布</b>／神橋","<b>山內茶寮 大光坊</b>","星の宿 湯波懷石（需交涉素食）","日光 星の宿","約 45 km／約 1.5 小時"],
    ["Day4 09/28(一)<br><span class='small'>BR183 13:25 起飛</span>","<b>06:45 星の宿出發</b>→(東北道)→成田機場→加油→還車→報到",
      "（純移動日，不排景點）","（機上餐）","—","—","約 210 km／約 3 小時"]
  ];
  document.getElementById("overviewTable").innerHTML=
    "<thead><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+
    rows.map(r=>"<tr>"+r.map((c,i)=>"<td data-label='"+head[i]+"'"+(i===1?" class='wide'":"")+">"+c+"</td>").join("")+"</tr>").join("")+
    "</tbody>";
})();

/* ============================================================
   渲染：每日行程卡 + 地圖容器
   ============================================================ */
(function(){
  const C=document.getElementById("dayContainer");
  let html="";
  DAYS.forEach(day=>{
    const hotel=P[day.hotelId];
    html+='<div class="day"><div class="day-head"><h3>Day '+day.n+'　'+day.date+'（'+day.dow+'）　'+day.region+'</h3>'+
          '<div class="meta">當日住宿：'+hotel.zh+'　｜　'+day.summary+'</div></div><div class="day-body">';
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
      if(p.ja&&p.ja!==p.zh) html+='<dt>日文名</dt><dd>'+p.ja+'</dd>';
      if(p.addr) html+='<dt>地址</dt><dd>'+p.addr+(p.tel?'　☎ '+p.tel:'')+'</dd>';
      if(p.hours) html+='<dt>營業時間</dt><dd>'+p.hours+'</dd>';
      if(p.price) html+='<dt>費用</dt><dd>'+p.price+'</dd>';
      if(p.dwell&&it.role!=="move") html+='<dt>建議停留</dt><dd>'+p.dwell+'</dd>';
      if(p.kid&&p.kid!=="—") html+='<dt>親子</dt><dd>'+p.kid+'</dd>';
      if(isMeal(p)||p.veg){
        html+='<dt>飲食</dt><dd>'+(p.veg?p.veg+'｜':'')+'蛋奶素：'+(p.lo||'—')+'｜去五辛：'+(p.fs||'—')+'</dd>';
      }
      if(p.confirm) html+='<dt style="color:#e0b15a">待確認</dt><dd>'+p.confirm+'</dd>';
      if(it.x) html+='<dt>注意事項</dt><dd>'+it.x+'</dd>';
      if(p.note) html+='<dt>備註</dt><dd class="small">'+p.note+'</dd>';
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
  const head=["時間","地點","風險","對策","備案"];
  let rows="";
  VEG.forEach(v=>{
    const cls=/最高|高/.test(v.risk)?"p-bad":/中/.test(v.risk)?"p-warn":"p-ok";
    rows+="<tr><td data-label='時間'>"+v.when+"</td><td data-label='地點'><b>"+v.place+"</b></td>"+
      "<td data-label='風險'><span class='pill "+cls+"'>"+v.risk+"</span></td>"+
      "<td data-label='對策' class='wide'>"+v.plan+"</td><td data-label='備案' class='small'>"+v.backup+"</td></tr>";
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
  rows+="<tr><td data-label='項目'><b>合計（不含機票／住宿）</b></td><td data-label='概估金額'><b>約 ¥104,000–157,000</b></td><td data-label='說明' class='small'>約 NT$ 22,000–33,000（匯率 0.21 概算）</td></tr>";
  document.getElementById("costTable").innerHTML="<thead><tr>"+head.map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+rows+"</tbody>";
})();
