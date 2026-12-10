/* 模擬 Google Maps JavaScript API（僅供本機 Playwright 驗證，不會進 repo）
   MODE 由 window.__MOCK_MODE 決定：
     ok            : Maps OK + Routes OK
     routes_denied : Maps OK，Route.computeRoutes 以 PERMISSION_DENIED 拒絕
     no_route      : Maps OK，importLibrary("routes") 沒有 Route 類別
     no_import     : Maps OK，沒有 importLibrary
     zero          : Maps OK，computeRoutes 回傳空 routes
     auth          : 載入後呼叫 gm_authFailure（不呼叫 callback）
*/
(function(){
  var MODE = window.__MOCK_MODE || "ok";
  var stat = window.__mock = {maps:0, markers:0, polylines:0, routePolylines:0, computeRoutes:0, importLibrary:0,
    requests:[], fitBounds:0, infoOpen:0, mapEls:[], otherCalls:[]};
  function LatLngBounds(){ this.pts=[]; }
  LatLngBounds.prototype.extend=function(p){ this.pts.push(p); };
  LatLngBounds.prototype.isEmpty=function(){ return this.pts.length===0; };
  function GMap(el,opts){ stat.maps++; stat.mapEls.push(el.id); this.el=el; this.opts=opts;
    el.setAttribute("data-mock-map","1");
    el.innerHTML='<div style="padding:8px;color:#9aa7b4;font-size:12px">[mock map '+el.id+']</div>'; }
  GMap.prototype.fitBounds=function(b){ stat.fitBounds++; this.bounds=b; };
  function Marker(o){ stat.markers++; this.o=o; this.l={};
    (window.__mock.markerList=window.__mock.markerList||[]).push({map:o.map&&o.map.el.id,label:o.label&&o.label.text,pos:o.position,title:o.title}); }
  Marker.prototype.addListener=function(ev,fn){ this.l[ev]=fn; };
  function InfoWindow(){ }
  InfoWindow.prototype.setContent=function(c){ this.c=c; };
  InfoWindow.prototype.open=function(){ stat.infoOpen++; };
  function Polyline(o){ stat.polylines++; this.o=o; this.map=o&&o.map; }
  Polyline.prototype.setMap=function(m){ this.map=m; if(m===null) stat.dashedRemoved=(stat.dashedRemoved||0)+1; };

  var Route = {
    computeRoutes: function(req){
      stat.computeRoutes++; stat.requests.push(JSON.parse(JSON.stringify(req)));
      if(MODE==="routes_denied") return Promise.reject(new Error("PERMISSION_DENIED: Routes API has not been used in project before or it is disabled."));
      if(MODE==="zero") return Promise.resolve({routes:[]});
      var pts=[req.origin].concat((req.intermediates||[]).map(function(i){return i.location;})).concat([req.destination]);
      var legs=[];
      for(var i=0;i<pts.length-1;i++){
        var dx=(pts[i+1].lng-pts[i].lng)*92000, dy=(pts[i+1].lat-pts[i].lat)*111000;
        var m=Math.sqrt(dx*dx+dy*dy)*1.3;
        legs.push({distanceMeters:Math.round(m), durationMillis:Math.round(m/1000/55*3600*1000)});
      }
      return new Promise(function(res){ setTimeout(function(){
        res({routes:[{legs:legs, createPolylines:function(){ stat.routePolylines++; return [new Polyline({})]; }}]});
      }, 30); });
    }
  };
  var maps = { Map:GMap, Marker:Marker, InfoWindow:InfoWindow, Polyline:Polyline, LatLngBounds:LatLngBounds,
    SymbolPath:{CIRCLE:0} };
  if(MODE!=="no_import"){
    maps.importLibrary=function(name){ stat.importLibrary++;
      if(name!=="routes"){ stat.otherCalls.push("importLibrary:"+name); }
      return Promise.resolve(MODE==="no_route"?{}:{Route:Route}); };
  }
  /* 任何未預期的舊版服務都記錄下來（測試會斷言沒有被呼叫） */
  ["DirectionsService","DirectionsRenderer","DistanceMatrixService","Geocoder"].forEach(function(n){
    maps[n]=function(){ stat.otherCalls.push(n); };
  });
  maps.places={ PlacesService:function(){ stat.otherCalls.push("PlacesService"); } };
  window.google={maps:maps};
  if(MODE==="auth"){ setTimeout(function(){ if(window.gm_authFailure) window.gm_authFailure(); }, 50); return; }
  var cb=(document.currentScript&&/callback=([^&]+)/.exec(document.currentScript.src)||[])[1]||"initMaps";
  setTimeout(function(){ if(typeof window[cb]==="function") window[cb](); }, 20);
})();
