const P = {
  fuk:{zh:"福岡機場國際線航廈",ja:"福岡空港 国際線ターミナル",cat:"機場",io:"室內",addr:"福岡県福岡市博多区青木739",q:"福岡空港 国際線ターミナル",lat:33.584822,lng:130.444295,tel:"092-621-0303",hours:"x",closed:"無",price:"—"},
  dz:{zh:"太宰府天滿宮",ja:"太宰府天満宮",cat:"景點",io:"室外",addr:"福岡県太宰府市宰府4-7-1",q:"太宰府天満宮",lat:33.5213,lng:130.5353,tel:"092-922-8225",hours:"6:00–19:00",closed:"無休",price:"免費",dwell:"90 分",kid:"ok"},
  h:{zh:"飯店",ja:"ホテル",cat:"住宿",io:"室內",addr:"a",q:"博多駅",lat:33.59,lng:130.42,hours:"IN 15:00",tel:"092-000-0000"},
  r:{zh:"餐廳",ja:"レストラン",cat:"餐廳",io:"室內",addr:"a",q:"天神",lat:33.5886,lng:130.4032,hours:"11–20",closed:"週日",price:"¥1,000",veg:"vegan",lo:"可",fs:"可（五葷不使用）",tel:"092-111-2222（需預約）"}
};
const DAYS = [
 {n:1,date:"2027/04/05",dow:"週一",region:"a→b",hotelId:"h",mode:"DRIVING",summary:"s",note:"n",
  items:[{seg:"上午",t:"11:20",id:"fuk",role:"move",pdrive:"—",pdist:"—",x:"x"},{seg:"下午",t:"14:00",id:"dz",role:"stop",pdrive:"25 分",pdist:"15 km",x:"x"},{seg:"晚上",t:"18:00",id:"r",role:"meal",pdrive:"30 分",pdist:"18 km",x:"x"},{seg:"晚上",t:"19:30",id:"h",role:"move",pdrive:"5 分",pdist:"1 km",x:"x"}],
  mapSeq:[{id:"fuk",num:"1"},{id:"dz",num:"2"},{id:"r",num:"3"},{id:"h",num:"0"}],mapnote:"m"},
 {n:2,date:"2027/04/06",dow:"週二",region:"b→a",hotelId:"h",mode:"DRIVING",summary:"s",
  items:[{seg:"上午",t:"08:00",id:"h",role:"move",pdrive:"—",pdist:"—",x:"x"},{seg:"上午",t:"10:00",id:"fuk",role:"move",pdrive:"15 分",pdist:"5 km",x:"x"}],
  mapSeq:[{id:"h",num:"0"},{id:"fuk",num:"1"}]}
];
const OVERVIEW=[["Day1","a","b","c","d","e","f"],["Day2","a","b","c","d","e","f"]];
const VEG=[{when:"4/5 晚",place:"餐廳",risk:"低",plan:"p",backup:"b"}];
const COST=[{item:"i",amt:"¥1",note:"n"}];
const COST_TOTAL={item:"合計",amt:"¥1",note:"n"};
const WEATHER_HTML=`<p>w</p>`;
