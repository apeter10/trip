/* ============================================================
   工具函式
   ============================================================ */
function gmapsSearch(q){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);}
function ioPill(io){
  if(!io||io==="—") return "";
  if(io==="室內") return '<span class="pill p-in">室內</span>';
  if(io==="室外") return '<span class="pill p-out">室外</span>';
  return '<span class="pill p-both">室內外</span>';
}
function dietPills(p){
  if(!p.veg && !p.lo) return "";
  let h="";
  const lo=p.lo||"";
  if(/^可/.test(lo)) h+='<span class="pill p-ok">蛋奶素 可</span>';
  else if(/部分/.test(lo)) h+='<span class="pill p-warn">蛋奶素 部分可</span>';
  else if(/難/.test(lo)) h+='<span class="pill p-bad">蛋奶素 難</span>';
  else if(lo) h+='<span class="pill p-warn">蛋奶素 需確認</span>';
  const fs=p.fs||"";
  if(/^可/.test(fs)) h+='<span class="pill p-ok">去五辛 可</span>';
  else if(/^否|難/.test(fs)) h+='<span class="pill p-bad">去五辛 難</span>';
  else if(/部分/.test(fs)) h+='<span class="pill p-warn">去五辛 部分</span>';
  else if(fs) h+='<span class="pill p-warn">去五辛 需確認</span>';
  return h;
}
function isMeal(p){return /餐廳|咖啡/.test(p.cat||"");}
