(function(){
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d'),sp=$('#spot'),sctx=sp.getContext('2d');
const COL={r:[255,90,74],g:[90,255,122],b:[90,138,255]};
const KEY='focal.stars.v1';
let stars={};try{stars=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
let lv=null,els=[],sx=300,sel=0,res=null,W=0,H=0,sandboxCfg=null;
let audio=null,muted=false;
function beep(f,d,t){if(muted)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=t||'sine';o.frequency.value=f;g.gain.value=0.06;g.gain.exponentialRampToValueAtTime(0.0001,audio.currentTime+d);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+d);}catch(e){}}
$('#mute').onclick=()=>{muted=!muted;$('#mute').style.opacity=muted?.4:1};
// layout: world x -30..500, y exaggerated
const X0=-30,X1=510,YS=4;
let sc=1,ox=0,oy=0;
function resize(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);sc=W/(X1-X0);ox=-X0*sc;oy=H/2;draw();}
addEventListener('resize',resize);
const wx=x=>ox+x*sc, wy=y=>oy-y*sc*YS;
const ix=px=>(px-ox)/sc, iy=py=>(oy-py)/(sc*YS);

function menu(){
  const n=$('#lv');n.innerHTML='';
  L.levels.concat([L.sandbox]).forEach(l=>{const b=document.createElement('button');b.className=lv&&lv.id===l.id?'on':'';
    const s=stars[l.id]||0;b.innerHTML=(l.id===99?'Sandbox':l.id+' '+l.name)+(s?`<span class="st">${'★'.repeat(s)}</span>`:'');b.onclick=()=>load(l);n.appendChild(b);});
}
function load(l){
  if(l.kind==='sandbox'){
    lv={id:99,name:'Sandbox',brief:l.brief,kind:'focus',h:10,wls:['r','g','b'],angles:[0,0.08],tol:[0.05,0.02],par:99,max:5,sensor:{x:300,free:true,range:[20,500]},
      slots:[{n:1,glass:null,x:[0,480],semi:22},{n:1,glass:null,x:[0,480],semi:22}],sandbox:true};
    els=[{x:100,glasses:['BK7 crown'],c:[0.01,-0.01],t:[4],semi:22},{x:200,glasses:['BK7 crown'],c:[0.01,-0.01],t:[4],semi:22}];
    els.length=1;lv.slots.length=1;
  } else {lv=l;els=L.defaults(l);}
  sx=lv.sensor.x;sel=0;menu();buildCtl();recalc();
}
function slotRange(i){const s=lv.slots[i];return Array.isArray(s.x)?s.x:[s.x,s.x];}
function buildCtl(){
  $('#brief').innerHTML=`<h2>${lv.name}</h2><p>${lv.brief}</p>`;
  const c=$('#ctl');c.innerHTML='';
  els.forEach((e,i)=>{
    const s=lv.slots[i],d=document.createElement('div');d.className='el'+(i===sel?' sel':'');
    let h=`<h4>${e.glasses.length>1?'Doublet':'Lens'} ${i+1}${lv.sandbox?` <button class="b" data-del="${i}">✕</button>`:''}</h4>`;
    const rg=slotRange(i);
    if(rg[0]!==rg[1])h+=`<label>position<input type="range" min="${rg[0]}" max="${rg[1]}" step="0.5" value="${e.x}" data-k="x"><span class="v"></span></label>`;
    for(let j=0;j<e.c.length;j++)h+=`<label>${e.glasses.length>1?['front','cemented','back'][j]:['front','back'][j]} curvature<input type="range" min="-0.035" max="0.035" step="0.0001" value="${e.c[j]}" data-k="c${j}"><span class="v"></span></label>`;
    if(!s.glass||lv.sandbox){h+=e.glasses.map((g,j)=>`<label>glass ${e.glasses.length>1?j+1:''}<select data-k="g${j}">${Object.keys(F.GLASS).map(n=>`<option${n===g?' selected':''}>${n}</option>`).join('')}</select></label>`).join('');}
    else h+=`<label>glass<span class="v" style="width:auto">${e.glasses.join(' + ')}</span></label>`;
    d.innerHTML=h;
    d.onclick=()=>{if(sel!==i){sel=i;[...c.children].forEach((k,j)=>k.classList&&k.classList.toggle('sel',j===i));draw();}};
    d.querySelectorAll('input,select').forEach(inp=>{
      const upd=()=>{const k=inp.dataset.k;
        if(k==='x')e.x=+inp.value;else if(k[0]==='c')e.c[+k.slice(1)]=+inp.value;else if(k[0]==='g')e.glasses[+k.slice(1)]=inp.value;
        label(d,e);recalc();};
      inp.oninput=upd;inp.onchange=upd;});
    label(d,e);c.appendChild(d);
  });
  c.querySelectorAll('[data-del]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const i=+b.dataset.del;els.splice(i,1);lv.slots.splice(i,1);sel=0;buildCtl();recalc();});
  if(lv.sandbox){
    const a=document.createElement('div');a.innerHTML=`<button class="b" id="addl">+ lens</button> <button class="b" id="addd">+ doublet</button>`;c.appendChild(a);
    $('#addl').onclick=()=>add(1);$('#addd').onclick=()=>add(2);
  }
  if(lv.sensor.free){const d=document.createElement('div');d.className='el';d.innerHTML=`<h4>Sensor</h4><label>position<input type="range" min="${lv.sensor.range[0]}" max="${lv.sensor.range[1]}" step="0.1" value="${sx}" id="sxr"><span class="v" id="sxv">${sx.toFixed(1)}</span></label>`;c.appendChild(d);
    $('#sxr').oninput=ev=>{sx=+ev.target.value;$('#sxv').textContent=sx.toFixed(1);recalc();};}
}
function add(n){if(els.length>=5)return;const x=Math.min(470,(els.length?Math.max(...els.map(e=>e.x))+50:100));
  els.push({x,glasses:n===1?['BK7 crown']:['BK7 crown','F2 flint'],c:n===1?[0.01,-0.01]:[0.01,-0.008,-0.003],t:n===1?[4]:[5,3],semi:22});
  lv.slots.push({n,glass:null,x:[0,480],semi:22});sel=els.length-1;buildCtl();recalc();}
function label(d,e){const vs=d.querySelectorAll('.v');let k=0;d.querySelectorAll('input,select').forEach(inp=>{});
  d.querySelectorAll('label').forEach(l=>{const inp=l.querySelector('input'),v=l.querySelector('.v');if(!inp||!v||inp.id)return;const key=inp.dataset.k;
    v.textContent=key==='x'?e.x.toFixed(1):(()=>{const c=e.c[+key.slice(1)];return Math.abs(c)<2e-4?'flat':'R'+(1/c).toFixed(0);})();});}
function syncInputs(){document.querySelectorAll('.el').forEach((d,i)=>{const e=els[i];if(!e)return;d.querySelectorAll('input[data-k]').forEach(inp=>{const k=inp.dataset.k;inp.value=k==='x'?e.x:e.c[+k.slice(1)];});label(d,e);});}

function recalc(){
  res=L.evaluate(lv,els,sx,21);
  const r=$('#res');let h='';
  const um=v=>isFinite(v)?(v*1000).toFixed(1)+' µm':'—';
  if(lv.kind==='afocal'){
    h+=row('angular blur',isFinite(res.rms)?(res.rms*1000).toFixed(2)+' mrad':'—',res.rms<=lv.tol[0]);
    h+=row('magnification',isFinite(res.mag)?res.mag.toFixed(2)+'×':'—',res.magOK);
    if(res.gapOK!==undefined)h+=row('lens gap ≤ '+lv.maxGap,(els.length>1?(els[els.length-1].x-els[0].x).toFixed(0):'—')+' mm',res.gapOK);
  } else {
    h+=row('blur (rms)',um(res.rms)+'  ≤ '+(lv.tol[0]*1000)+' µm',res.rms<=lv.tol[0]);
    if(res.mag!==undefined)h+=row('magnification',res.mag.toFixed(2)+'×  (want '+lv.mag+')',res.magOK);
    if(res.efl!==undefined&&(lv.fl||lv.slots[0].fl))h+=row('focal length',res.efl.toFixed(0)+' mm',res.flOK);
  }
  if(res.vig>0.1)h+=row('light lost',(res.vig*100).toFixed(0)+'%',false);
  if(res.overlap)h+=row('lenses overlap','',false);
  if(!lv.sandbox){
    h+=`<div class="row"><span>${res.pass?'<b class="ok">Solved</b>':'<b class="bad">Not yet</b>'}</span><span class="star">${'★'.repeat(res.stars)}${'☆'.repeat(3-res.stars)}</span></div>`;
    h+=`<div style="font-size:11px;color:#667">★ pass  ★ blur ≤ ${lv.tol[1]*(lv.kind==='afocal'?1000:1000)} ${lv.kind==='afocal'?'µrad':'µm'}  ★ …with ${lv.par} element${lv.par>1?'s':''} at that blur</div>`;
    if(res.pass&&res.stars>(stars[lv.id]||0)){stars[lv.id]=res.stars;localStorage.setItem(KEY,JSON.stringify(stars));menu();beep(660,.15);setTimeout(()=>beep(880,.25),130);}
  }
  r.innerHTML=h;draw();spots();
}
function row(a,b,ok){return `<div class="row"><span>${a}</span><span class="${ok===undefined?'':ok?'ok':'bad'}">${b}</span></div>`;}

function lensPath(e){ // closed outline pieces per element
  const S=F.surfaces(e);return S;
}
function surfPts(s){const pts=[],n=24;for(let i=0;i<=n;i++){const y=-s.semi+2*s.semi*i/n;let x;if(Math.abs(s.c)<1e-9)x=s.x;else{const R=1/s.c;x=s.x+R-Math.sign(R)*Math.sqrt(Math.max(0,R*R-y*y));}pts.push([x,y]);}return pts;}
function draw(){
  if(!W)return;ctx.fillStyle='#080b11';ctx.fillRect(0,0,W,H);
  // axis & grid
  ctx.strokeStyle='#1a2233';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,oy);ctx.lineTo(W,oy);ctx.stroke();
  ctx.fillStyle='#394560';ctx.font='10px sans-serif';
  for(let x=0;x<=500;x+=50){ctx.beginPath();ctx.moveTo(wx(x),oy-4);ctx.lineTo(wx(x),oy+4);ctx.stroke();ctx.fillText(x,wx(x)-8,oy+16);}
  // source
  ctx.fillStyle='#ffd98a';
  if(lv.kind==='image'){lv.pts.forEach(y=>{ctx.beginPath();ctx.arc(wx(0),wy(y),4,0,7);ctx.fill();});ctx.fillText('lamp',wx(0)-10,wy(-6)+10);}
  else{ctx.fillText(lv.kind==='afocal'?'star ('+(lv.theta*180/Math.PI).toFixed(1)+'° off axis)':'light →',wx(-26),wy(-lv.h-5));}
  // rays
  const sorted=els.slice().sort((a,b)=>a.x-b.x);
  const B=L.bundle(lv,9);
  ctx.globalCompositeOperation='lighter';ctx.lineWidth=1.2;
  for(const b of B){
    const t=F.trace(sorted,b.ray,b.wl,sx,true);
    const key=b.wl===656?'r':b.wl===486?'b':'g';const c=COL[key];
    const nCol=new Set(B.map(q=>q.wl)).size;
    ctx.strokeStyle=`rgba(${c[0]},${c[1]},${c[2]},${nCol>1?0.34:0.5})`;
    ctx.beginPath();const p=t.path||[];p.forEach((q,i)=>i?ctx.lineTo(wx(q[0]),wy(q[1])):ctx.moveTo(wx(q[0]),wy(q[1])));
    if(!t.ok&&t.path&&t.why==='clip'){ctx.lineTo(wx(t.x),wy(t.y));}ctx.stroke();
    if(!t.ok&&t.why==='clip'){ctx.fillStyle='rgba(255,60,60,.7)';ctx.fillRect(wx(t.x)-1.5,wy(t.y)-1.5,3,3);}
  }
  ctx.globalCompositeOperation='source-over';
  // lenses
  els.forEach((e,i)=>{
    const S=F.surfaces(e);
    for(let k=0;k<e.glasses.length;k++){
      const a=surfPts(S[k]),b=surfPts(S[k+1]);
      ctx.beginPath();a.forEach((p,j)=>j?ctx.lineTo(wx(p[0]),wy(p[1])):ctx.moveTo(wx(p[0]),wy(p[1])));
      for(let j=b.length-1;j>=0;j--)ctx.lineTo(wx(b[j][0]),wy(b[j][1]));ctx.closePath();
      const flint=F.GLASS[e.glasses[k]][1]<45;
      ctx.fillStyle=flint?'rgba(255,190,120,.22)':'rgba(140,200,255,.22)';ctx.fill();
      ctx.strokeStyle=i===sel?'#9cc4ff':'#6a86b3';ctx.lineWidth=i===sel?2:1.2;ctx.stroke();
    }
    ctx.fillStyle='#8d98ae';ctx.font='11px sans-serif';ctx.fillText(String(i+1),wx(e.x)-3,wy(-e.semi)+14);
  });
  // sensor
  ctx.strokeStyle='#ffd98a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(wx(sx),wy(-34));ctx.lineTo(wx(sx),wy(34));ctx.stroke();
  ctx.fillStyle='#ffd98a';ctx.font='11px sans-serif';ctx.fillText('sensor',wx(sx)-16,wy(36));
}
function spots(){
  const w=sp.width,h=sp.height;sctx.fillStyle='#05070b';sctx.fillRect(0,0,w,h);
  sctx.fillStyle='#667';sctx.font='11px sans-serif';
  if(lv.kind==='afocal'){sctx.fillText('Afocal: judge the parallel beam leaving the last lens.',8,18);return;}
  const tr=res.traced.filter(t=>t.r.ok);
  if(!tr.length){sctx.fillText('No rays reach the sensor.',8,18);return;}
  const fields=[...new Set(tr.map(t=>t.b.f))];
  const mid=lv.wls.includes('g')?550:F.WL[lv.wls[0]];
  const cen={};for(const f of fields){const q=tr.filter(t=>t.b.f===f&&t.b.wl===mid);cen[f]=q.reduce((a,t)=>a+t.r.y,0)/Math.max(1,q.length);}
  let m=0;for(const t of tr)m=Math.max(m,Math.abs(t.r.y-cen[t.b.f]));
  const R=Math.max(0.05,Math.min(8,m*1.15));
  sctx.globalCompositeOperation='lighter';
  fields.forEach((f,fi)=>{
    const cx=w*(fi+0.5)/fields.length,cy=h/2+8,s=Math.min(w/fields.length/2,h/2-18)/R;
    sctx.strokeStyle='#1d2638';sctx.beginPath();sctx.arc(cx,cy,R*s,0,7);sctx.stroke();
    for(const t of tr.filter(t=>t.b.f===f)){const k=t.b.wl===656?'r':t.b.wl===486?'b':'g',c=COL[k];sctx.fillStyle=`rgba(${c[0]},${c[1]},${c[2]},.55)`;
      // one dimension only (meridional): spread dots slightly in x by ray index for visibility
      const yy=cy-(t.r.y-cen[f])*s;const xx=cx+((t.b.ray.y*1.0+(t.b.wl%7))%1-0.5)*0;sctx.fillRect(cx-1.5+(t.b.wl-550)/40,yy-1.5,3,3);}
  });
  sctx.globalCompositeOperation='source-over';sctx.fillStyle='#667';
  sctx.fillText('spot diagram, ring = ±'+(R*1000).toFixed(0)+' µm',8,14);
  fields.length>1&&sctx.fillText('on-axis',w*0.25-18,h-6)&&sctx.fillText('off-axis',w*0.75-18,h-6);
}
// dragging
let drag=null;
function pos(ev){const r=cv.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top];}
cv.addEventListener('pointerdown',ev=>{const [px,py]=pos(ev),x=ix(px);cv.setPointerCapture(ev.pointerId);
  if(lv.sensor.free&&Math.abs(x-sx)<8){drag={t:'s'};return;}
  let bi=-1,bd=12;els.forEach((e,i)=>{const d=Math.abs(x-(e.x+(e.t.reduce((a,b)=>a+b,0))/2));if(d<bd){bd=d;bi=i;}});
  if(bi>=0){sel=bi;drag={t:'e',i:bi,off:x-els[bi].x};document.querySelectorAll('.el').forEach((k,j)=>k.classList.toggle('sel',j===bi));draw();}});
cv.addEventListener('pointermove',ev=>{if(!drag)return;const x=ix(pos(ev)[0]);
  if(drag.t==='s'){const r=lv.sensor.range;sx=Math.max(r[0],Math.min(r[1],x));const el=$('#sxr');if(el){el.value=sx;$('#sxv').textContent=sx.toFixed(1);}recalc();}
  else{const rg=slotRange(drag.i);els[drag.i].x=Math.max(rg[0],Math.min(rg[1],x-drag.off));syncInputs();recalc();}});
cv.addEventListener('pointerup',()=>drag=null);
// title art
(function(){const c=$('#tcv').getContext('2d');c.fillStyle='#080b11';c.fillRect(0,0,420,200);c.globalCompositeOperation='lighter';
 const F_={r:[0.97,'#ff5a4a'],g:[1,'#5aff7a'],b:[1.03,'#5a8aff']};
 for(const k in F_)for(let i=-6;i<=6;i++){c.strokeStyle=F_[k][1]+'88';c.beginPath();c.moveTo(0,100+i*10);c.lineTo(160,100+i*10);c.lineTo(300*F_[k][0]*0+250+(F_[k][0]-1)*500+Math.abs(i)*0,100);c.lineTo(420,100-(i*10)*(420-(250+(F_[k][0]-1)*500))/(0.0001+250+(F_[k][0]-1)*500-160)*-1*0.5);c.stroke();}
 c.globalCompositeOperation='source-over';c.fillStyle='rgba(140,200,255,.35)';c.beginPath();c.ellipse(160,100,12,70,0,0,7);c.fill();c.strokeStyle='#9cc4ff';c.stroke();})();
$('#go').onclick=()=>{$('#title').style.display='none';beep(440,.1);};
window.__focal={load:i=>load(i===99?L.sandbox:L.levels[i-1]),get els(){return els},set sx(v){sx=v},get sx(){return sx},get res(){return res},recalc:()=>{syncInputs();recalc();},get lv(){return lv}};
const q=new URLSearchParams(location.search);if(q.get('skip'))$('#title').style.display='none';
menu();load(L.levels[0]);resize();
})();
