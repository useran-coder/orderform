/* ───── 출고 자료 → 업체 목록·품목 만들기 (업체 추가에서 업체를 고르면 품목까지 들어옴) ─────
   자료 : 이 브라우저의 매출분석 자료(IDB datasets), 없으면 매출분석 서버의 공유 매출자료. 최근 1년에 2건 이상 나간 것만 */
const SHIP={
  nk:t=>String(t||'').replace(/\s|\(주\)|㈜|주식회사|\(유\)|유한회사/g,'').toLowerCase(),
  bad:/운반|운임|택배|용달|배송비|임가공|기타|샘플|금형|개발비|할인|차액|선불|부가세|스크랩|고철|기계\s*장치|반품/,
  /* 같은 달을 두 파일로 올렸으면 같은 줄은 한 번만 */
  rows(ds){const M=new Map();ds.forEach(d=>{const n=new Map();((d&&d.recs)||[]).forEach(r=>{if(!r||!r.d||!r.cust||!(+r.qty>0))return;const wh=String(r.wh||'').trim();if(wh?/PD/i.test(wh):/^PDCOVER/i.test(r.code||'')||/PD회계입고/.test(r.cust))return;const k=[r.d,r.cust,r.code,r.name,r.spec,r.bigo,r.qty].join('\u0001'),c=(n.get(k)||0)+1;n.set(k,c);const e=M.get(k);if(!e)M.set(k,{r,c});else if(c>e.c)e.c=c})});
    const L=[];M.forEach(e=>{for(let i=0;i<e.c;i++)L.push(e.r)});let mx='';L.forEach(r=>{if(r.d>mx)mx=r.d});if(!mx)return{L:[],A:[],from:'',to:'',old:''};
    const t=new Date(mx+'T00:00:00');t.setFullYear(t.getFullYear()-1);const from=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');return{L:L.filter(r=>r.d>from),A:L,from,to:mx,old:L.reduce((a,r)=>r.d<a?r.d:a,mx)}},
  custs(L){const M=new Map();L.forEach(r=>{const n=String(r.cust).trim(),k=SHIP.nk(n);if(!k)return;const c=M.get(k)||{k,N:new Map(),cnt:0,last:''};c.N.set(n,(c.N.get(n)||0)+1);c.cnt++;if(r.d>c.last)c.last=r.d;M.set(k,c)});
    return[...M.values()].map(c=>({k:c.k,n:[...c.N].sort((a,b)=>b[1]-a[1])[0][0],cnt:c.cnt,last:c.last}))},
  /* 발주번호 머리글자 : 한글 이름의 첫소리를 영문으로 */
  prefix(n,used){const t=n.replace(/\(.*?\)|㈜|주식회사|유한회사|\s/g,''),I=['G','G','N','D','D','R','M','B','B','S','S','','J','J','C','K','T','P','H'],V=['A','A','Y','Y','E','E','Y','Y','O','W','W','W','Y','W','W','W','W','Y','U','U','I'];
    const a=[...t].map(c=>{const u=c.charCodeAt(0)-0xAC00;return u>=0&&u<11172?I[u/588|0]||V[(u%588)/28|0]:/[A-Za-z0-9]/.test(c)?c.toUpperCase():''}).filter(Boolean),U=new Set(used);for(const l of[2,3,4])if(a.length>=l&&!U.has(a.slice(0,l).join('')))return a.slice(0,l).join('');const b=(a.slice(0,2).join('')||'A');for(let i=2;i<1000;i++)if(!U.has(b+i))return b+i;return''},
  /* 비고 한 줄 → 길이·키위치·방향·오타·위치·옵션. 현장명·재고용 같은 글은 옵션으로 보지 않음 */
  tok:[/^가스홀\d*(\([^)]*\))?$/,/^도장홀(X|\d)?$/,/^(국산오|오토국산오|외산오)(\([^)]*\))?$/,/^옆타공$/,/^앞센터\d+(\.\d+)?(\([^)]*\))?$/,/^귀가공$/,/^골타공$/,/^오타공X$/,/^키타공X$/,/^버링반대$/,/^브라켓홀$/,/^리벳홀[\d.]*(파이)?$/],
  parse(b,frame){let t=String(b||'').replace(/\s+/g,'').replace(/가스롤/g,'가스홀').replace(/옆티공/g,'옆타공').replace(/오타공?x/g,'오타공X').replace(/도장홀x/g,'도장홀X').replace(/;/g,':'),o={opt:''},m=/\[(\d{2,4})(?:\.\d+)?\]/.exec(t);if(m)o.len=+m[1];t=t.replace(/^.*?\[\d{2,4}(?:\.\d+)?\]/,'');
    if(!/오타공?X/.test(t)&&(m=/\(?(오토)?오타공?[:(\/]*([^)]*)\)?/.exec(t))){o.ota=1;const u=/상(?:끝[스쓰]라)?(\d{2,4})/.exec(m[2]);if(u)o.ou=+u[1];o.end=/끝[스쓰]라/.test(m[2])?1:0;t=t.replace(m[0],'/')}
    if(frame&&(m=/(^|[\/,(])([상하])(\d{3,4})(?:\.\d+)?/.exec(t))){o.us=m[2];o.up=+m[3];t=t.replace(m[0],m[1]+'/')}else if(frame&&/(^|[\/,])센터\d?(?=$|[\/,B])/.test(t))o.us='센터';
    if(m=/\(?(상부만|하부만)(?:\/([좌우]))?\)?/.exec(t)){if(m[2])o.ps=m[2]+m[1][0];t=t.replace(m[0],'')}if(o.ps);else if(m=/(좌상|좌하|우상|우하)/.exec(t))o.ps=m[1];else if(m=/(^|[\/,)])([좌우])(?=$|[\/,(\dB])/.exec(t))o.dir=m[2];
    /* 괄호 안의 / 는 나누지 않음. «도장홀2가스홀1»처럼 붙여 쓴 것은 나눔 */
    const P=[];let d=0,s='';for(const c of t.replace(/(가스홀|도장홀|국산오|외산오|옆타공|앞센터|골타공|귀가공)/g,(x,_,i,a)=>i&&!/[\/,(토]/.test(a[i-1])?'/'+x:x)){if(c==='(')d++;if(c===')')d=Math.max(0,d-1);if(!d&&(c==='/'||c===',')){P.push(s);s=''}else s+=c}P.push(s);
    const T=[];P.forEach(x=>{x=x.replace(/B\d{1,3}$/,'').replace(/(좌상|좌하|우상|우하)\d*$/,'');if(!x)return;const z=/^((?:가스홀|도장홀|국산오|오토국산오|외산오|옆타공|앞센터|귀가공|골타공|오타공X|키타공X)[X\d.]*(?:\([^)]*\))?)/.exec(x),y=SHIP.tok.some(q=>q.test(x))?x:z&&SHIP.tok.some(q=>q.test(z[1]))?z[1]:'';if(y&&!T.includes(y))T.push(y)});o.opt=T.sort().join('/');return o},
  /* 업체 하나의 설정. 반환 cfg 의 items·cust 일부 */
  make(L,k,PK,min=2){const R=L.filter(r=>(k==null||SHIP.nk(r.cust)===k)&&!/샘플|반품|재작업|지급자재/.test((r.bigo||'')+(r.spec||''))),G=new Map(),half=(a,b)=>a>=b*.5;
    R.forEach(r=>{const n=String(r.name||'').trim(),s=String(r.spec||'').replace(/\s+/g,' ').trim(),c=String(r.code||'').trim();if(!c||!n||!s||SHIP.bad.test(n+' '+s))return;const i=c+'|'+s,g=G.get(i)||{c,n,s,R:[]};g.R.push(r);G.set(i,g)});
    const HB=[],FR=[],ET=[];let cu={ks:'',oa:'',on:''},ks={},OA={},on=0,end=0;
    for(const g of G.values()){if(g.R.length<min)continue;if(/비규격/.test(g.n+g.s)&&!half(g.R.filter(r=>/\[\d{2,4}\]/.test(r.bigo||'')).length,g.R.length))continue;const hb=/^상하보강/.test(g.n),fr=/^이너프레임/.test(g.n),P=g.R.map(r=>({...SHIP.parse(r.bigo,fr),q:+r.qty})),N=P.length,x={c:g.c,n:g.n,s:g.s,u:'EA',o:[]},pop=new Map(),O=new Map();
      P.forEach(p=>{if(p.len)pop.set(p.len,(pop.get(p.len)||0)+1);O.set(p.opt,(O.get(p.opt)||0)+1)});
      if(half(P.filter(p=>p.len).length,N)){const A=[...pop.keys()].sort((a,b)=>a-b);x.len=hb?[Math.min(300,A[0]),Math.max(1700,A.at(-1))]:fr?[Math.min(400,A[0]),Math.max(3000,A.at(-1))]:[Math.min(50,A[0]),Math.max(6000,A.at(-1))];const p=[...pop].filter(e=>e[1]>1).sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,8).map(e=>e[0]).sort((a,b)=>a-b);if(p.length)x.pop=p}
      const o=[...O].filter(e=>e[0]===''||e[1]>1||N<4).sort((a,b)=>b[1]-a[1]).slice(0,40).map(e=>e[0]);x.o=o.length===1&&!o[0]?[]:o.sort((a,b)=>a?b?a.localeCompare(b,'ko',{numeric:true}):1:-1);
      if(fr){if(P.filter(p=>p.us).length*4>=N&&x.len)x.up=1;P.forEach(p=>{if(p.us)ks[p.us]=(ks[p.us]||0)+1;if(p.ota&&p.ou&&p.len){const v=p.len-p.ou;OA[v]=(OA[v]||0)+1}if(p.ota){on++;end+=p.end}});if(P.filter(p=>p.dir).length*5>=N){x.dir=1;x.dn=['좌','우']}if(P.filter(p=>p.ota).length>1)x.ota=1}
      if(!x.len){const p=PK&&PK[g.c];if(p&&+p[0]>0){x.pk=+p[0];if(p[1])x.u=p[1]}}x.sc=N;(hb?HB:fr?FR:ET).push(x)}
    const by=(a,b)=>b.sc-a.sc||a.s.localeCompare(b.s,'ko'),nc={};ET.forEach(x=>nc[x.n]=(nc[x.n]||0)+x.sc);HB.sort(by);FR.sort(by);ET.sort(by);const cut=ET.length-300;const E=ET.slice(0,300).sort((a,b)=>nc[b.n]-nc[a.n]||a.n.localeCompare(b.n,'ko')||by(a,b)),items=[...HB,...FR,...E];items.forEach(x=>delete x.sc);
    const kt=Object.entries(ks).sort((a,b)=>b[1]-a[1])[0];if(kt&&kt[0]!=='상')cu.ks=kt[0];
    const ot=Object.entries(OA).sort((a,b)=>b[1]-a[1])[0],os=Object.values(OA).reduce((a,b)=>a+b,0);if(ot&&ot[1]>=5&&ot[1]>=os*.7&&+ot[0]>0)cu.oa=ot[0];if(on&&end*2<on)cu.on='1';
    if(SHIP.dbg)console.log(OA,on,end);return{items,cust:cu,n:[HB.length,FR.length,E.length],cut:Math.max(0,cut)}},
  /* 품명 추가 : 단가표 만들기와 같은 출고 자료의 품명 전체. k = 이 업체. 상하보강·이너프레임은 규격화 확정으로만 들어오므로 뺌 */
  names(S,k){const M=new Map();S.A.forEach(r=>{const n=String(r.name||'').trim(),s=String(r.spec||'').replace(/\s+/g,' ').trim();if(!n||!s||!String(r.code||'').trim()||n==='상하보강'||n==='이너프레임'||SHIP.bad.test(n+' '+s))return;let g=M.get(n);if(!g)M.set(n,g={n,cnt:0,my:0,last:'',Z:new Set(),R:[]});g.cnt++;g.Z.add(s);g.R.push(r);if(SHIP.nk(r.cust)===k)g.my++;if(r.d>g.last)g.last=r.d});return[...M.values()].map(g=>({...g,sp:g.Z.size})).sort((a,b)=>b.cnt-a.cnt)},
  /* 그 품명의 규격 : 이 업체가 산 규격은 이 업체가 쓰던 옵션·길이로, 나머지는 전체 출고로 만듦. my 이 업체 출고, cu 산 업체 수 */
  specs(g,k,PK){const id=x=>x.c+'|'+x.s,T=new Map();g.R.forEach(r=>{const i=String(r.code).trim()+'|'+String(r.spec).replace(/\s+/g,' ').trim(),t=T.get(i)||{cnt:0,my:0,C:new Set(),last:''};t.cnt++;const c=SHIP.nk(r.cust);t.C.add(c);if(c===k)t.my++;if(r.d>t.last)t.last=r.d;T.set(i,t)});
    const mine=new Map(SHIP.make(g.R,k,PK,1).items.map(x=>[id(x),x]));return SHIP.make(g.R,null,PK,1).items.map(x=>{const t=T.get(id(x));return{x:mine.get(id(x))||x,cnt:t.cnt,my:t.my,cu:t.C.size,last:t.last}}).sort((a,b)=>b.my-a.my||b.cnt-a.cnt)}};
/* 매출분석 로그인 서버와 이 브라우저의 매출분석 자료 읽기 */
const AU={def:'https://script.google.com/macros/s/AKfycbxSlND4ZKOpxISNQMRdV2d-LA5YxXS1BDe0k2TXKq6g7Tfm6PZ1Rse3mp0Nm4ndZXZdiQ/exec',
  /* 매출분석이 이 브라우저에 둔 자료. 없는 PC 에 빈 자료실을 만들면 매출분석이 멈추므로 새로 만들지 않음 */
  db:()=>new Promise(ok=>{try{const q=indexedDB.open('dbpastec_sales');q.onupgradeneeded=()=>{try{q.transaction.abort()}catch(_){}};q.onerror=q.onblocked=()=>ok(null);q.onsuccess=()=>{const d=q.result;if(d.objectStoreNames.contains('kv'))return ok(d);d.close();ok(null)}}catch(_){ok(null)}}),
  get:(d,k)=>new Promise(ok=>{try{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch(_){ok(null)}}),
  put:(d,k,v)=>new Promise(ok=>{try{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>ok(1);t.onerror=t.onabort=()=>ok(0)}catch(_){ok(0)}}),
  live:a=>!!a&&!!a.token&&(!a.exp||Date.now()<+a.exp-60000),
  unmask(s){try{const t=decodeURIComponent(escape(atob(String(s||'')))),k='dbps@2026#au';let o='';for(let i=0;i<t.length;i++)o+=String.fromCharCode(t.charCodeAt(i)^k.charCodeAt(i%k.length));return o}catch(_){return''}},
  async post(c,b){const r=await fetch(c.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({clientBuild:'9999',key:c.key,...b}),signal:AbortSignal.timeout(45000)});return r.json()},
  async call(b){const d=await AU.db(),ls=k=>{try{return localStorage.getItem(k)||''}catch(_){return''}};try{const G=async k=>d?await AU.get(d,k):null,g=((await G('settings'))||{}).gsync||{};let a=await G('auth_v1');const auto=await G('auth_auto_v1');
      if(!AU.live(a)){try{const h=JSON.parse(sessionStorage.getItem('dbfHomeAu_v1')||'null');if(AU.live(h))a=h}catch(_){}}
      const c={url:(a&&a.urlOverride)||ls('au_url_override_v745')||ls('dpt_auth_url')||g.url||AU.def,key:ls('dpt_auth_key')||ls('dpt_sync_key')||g.key||''};
      const login=async()=>{const pw=auto&&auto.id&&AU.unmask(auto.p);if(!pw)return null;const j=await AU.post(c,{action:'auLogin',id:auto.id,pw});if(!j||!j.token||!j.user)return null;if(j.skey){c.key=j.skey;try{localStorage.setItem('dpt_auth_key',j.skey)}catch(_){}}const n={token:j.token,id:j.user.id,name:j.user.name,role:j.user.role,exp:j.exp,urlOverride:(a&&a.urlOverride)||''};if(d)await AU.put(d,'auth_v1',n);return n};
      let fresh=0;if(!AU.live(a)){a=await login();fresh=1}if(!a)return null;
      let j=await AU.post(c,{...b,token:a.token});if((!j||!j.ok)&&!fresh){const n=await login();if(n){a=n;j=await AU.post(c,{...b,token:a.token})}}
      return j&&(j.ok||!j.error&&(j.manifest||j.data))?{raw:j,data:j.data||{},by:a.name||a.id||''}:null}finally{if(d)d.close()}}};
SHIP.load=async function(tell){const SD=SHIP.sd;if(SD&&Date.now()-SD.t<6e5)return SD;const d=await AU.db();let ds=null,st=null;if(d)try{ds=await AU.get(d,'datasets');st=await AU.get(d,'settings')}finally{d.close()}
  if(!SHIP.pk)try{SHIP.pk=await(await fetch('/sales/ocr/pack.json')).json()}catch(_){SHIP.pk=null}
  let from='이 PC의 매출분석 자료';if(!Array.isArray(ds)||!ds.some(x=>x&&x.recs&&x.recs.length)){tell('매출분석 서버에서 출고 자료 확인 중…');const m=await AU.call({action:'dsManifest',fresh:Date.now()});if(!m)return null;const Y=Object.keys((m.raw.manifest||{}).months||{}).sort().slice(-13);if(!Y.length)return null;from='매출분석 서버의 출고 자료';ds=[];let n=0;const next=async()=>{while(Y.length){const ym=Y.shift(),g=await AU.call({action:'dsGet',ym});if(!g||!g.raw.data)throw Error(ym+' 출고 자료를 받지 못함');ds.push({recs:await unz(g.raw)});tell(`출고 자료 받는 중… ${++n}개월`)}};await Promise.all([next(),next(),next()])}
  const R=SHIP.rows(ds);if(!R.L.length)return null;return SHIP.sd={t:Date.now(),...R,C:SHIP.custs(R.L),st:st||{},src:from}};
/* 매출분석 공유자료 묶음(dsPack) 풀기 */
async function unz(g){const b=atob(g.data);let u=Uint8Array.from(b,c=>c.charCodeAt(0));if((g.enc||'gz')==='gz')u=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());const p=JSON.parse(new TextDecoder().decode(u)),D=p.dict||[],C=p.cols||[[]],o=[];for(let i=0,n=p.n||C[0].length;i<n;i++)o.push({d:C[0][i],cust:D[C[1][i]]||'',code:D[C[2][i]]||'',name:D[C[3][i]]||'',spec:D[C[4][i]]||'',bigo:D[C[5][i]]||'',qty:C[6][i]});return o}
