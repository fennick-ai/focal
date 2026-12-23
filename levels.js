(function(root){
const F=root.F||require('./core.js');
const L={};
const GL=Object.keys(F.GLASS);
// slot: {n:glasses count, glass:[fixed names] or null (free choice), fx: fixed x or [min,max], semi, tmin..}
L.levels=[
 {id:1,name:'Burning glass',brief:'A beam of sunlight is parallel. Bend it to a single point on the sensor at x = 300 mm. One lens, any shape. Slide it, bend its faces.',
  kind:'focus',h:6,wls:['g'],angles:[0],slots:[{n:1,glass:['BK7 crown'],x:[40,260],semi:14}],sensor:{x:300,free:false},tol:[0.15,0.05],par:1,max:1},
 {id:2,name:'Pinhole to picture',brief:'A tiny lamp at x = 0 shines a cone of light, with a small arrow-head 6 mm off-axis. Make a sharp image on the sensor at x = 420 that is twice life size (and, as lenses do, upside down).',
  kind:'image',pts:[0,6],cone:0.03,wls:['g'],mag:-2,magTol:0.06,slots:[{n:1,glass:['BK7 crown'],x:[40,360],semi:16}],sensor:{x:420,free:false},tol:[0.1,0.06],par:1,max:1},
 {id:3,name:'Bend it',brief:'A wide beam (14 mm either side) comes to a blurry focus: that is spherical aberration. You may move the screen to find best focus, but a single lens must be reshaped, bending both faces while keeping the focal length near 100 mm, until the blur shrinks.',
  kind:'focus',h:14,wls:['g'],angles:[0],slots:[{n:1,glass:['BK7 crown'],x:[40,200],semi:18,fl:[90,110]}],sensor:{x:300,free:true,range:[100,400]},tol:[0.2,0.08],par:1,max:1},
 {id:4,name:'Rainbow edge',brief:'Glass bends blue more than red, so a lens has a different focus for each colour. Use a doublet, two cemented glasses, to bring red, green and blue to the same spot. Focal length near 200 mm. Choose the glasses.',
  kind:'focus',h:9,wls:['r','g','b'],angles:[0],slots:[{n:2,glass:null,x:[40,160],semi:14,fl:[185,215]}],sensor:{x:340,free:true,range:[150,450]},tol:[0.06,0.02],par:1,max:1},
 {id:5,name:'Keplerian telescope',brief:'Make an afocal telescope: starlight arrives as parallel rays at a slight angle and leaves parallel at four times the angle. Two positive lenses. Star beams must not be clipped by the second lens. The sensor is only here to show the beam.',
  kind:'afocal',h:7,theta:0.03,mag:[3.7,4.3],sign:-1,slots:[{n:1,glass:['BK7 crown'],x:[20,120],semi:30},{n:1,glass:['BK7 crown'],x:[100,420],semi:30}],sensor:{x:460,free:false},tol:[0.0016,0.0006],par:2,max:2},
 {id:6,name:'Opera glass',brief:'The tube is short: both lenses must sit within 130 mm of each other, yet you need the view magnified three times and upright. Galileo\'s trick is a negative eyepiece.',
  kind:'afocal',h:5,theta:0.03,mag:[2.75,3.25],sign:1,maxGap:130,slots:[{n:1,glass:['BK7 crown'],x:[20,200],semi:30},{n:1,glass:['BK7 crown'],x:[40,330],semi:30}],sensor:{x:440,free:false},tol:[0.0016,0.0006],par:2,max:2},
 {id:7,name:'Cooke triplet',brief:'Fast and wide: a beam 9 mm either side, and the star may also arrive 6° off-axis. Three single lenses, any glass. Bring both fields to a sharp focus on the sensor at x = 300 (move it if you like). Glass choice and spacing both matter.',
  kind:'focus',h:9,wls:['r','g','b'],angles:[0,0.1047],slots:[{n:1,glass:null,x:[20,120],semi:20},{n:1,glass:null,x:[60,200],semi:20},{n:1,glass:null,x:[100,260],semi:20}],sensor:{x:300,free:true,range:[120,400]},tol:[0.12,0.06],par:3,max:3,fl:[85,115]},
];
L.sandbox={id:99,name:'Sandbox',brief:'Anything goes. Add up to five single lenses or doublets, any glass, any colour, any angle.',kind:'sandbox'};

// build default elements for a level
L.defaults=function(lv){
  return lv.slots.map((s,i)=>{
    const x0=Array.isArray(s.x)?(s.x[0]+s.x[1])/2:s.x;
    const gl=s.glass||(s.n===2?['BK7 crown','F2 flint']:['BK7 crown']);
    return {x:x0,glasses:gl.slice(0,s.n),c:Array(s.n+1).fill(0).map((_,j)=>j===0?0.008:-0.008),t:s.n===2?[5,3]:[4],semi:s.semi};
  });
};

// ray bundle generator -> list of {wl,field,pt,ray}
function bundle(lv,N){
  const out=[];
  if(lv.kind==='image'){
    for(const wlk of lv.wls)for(let pi=0;pi<lv.pts.length;pi++){
      for(let k=0;k<N;k++){
        const a=lv.cone*(2*k/(N-1)-1);
        out.push({wl:F.WL[wlk],f:pi,ray:{x:0,y:lv.pts[pi],dx:Math.cos(a),dy:Math.sin(a)}});
      }}
  } else {
    const angs=lv.kind==='afocal'?[lv.theta]:lv.angles;
    for(const wlk of (lv.wls||['g']))for(let ai=0;ai<angs.length;ai++){
      for(let k=0;k<N;k++){
        const y=lv.h*(2*k/(N-1)-1), th=angs[ai];
        // ray starts at x=-20 aimed so it passes at height y at x=0 plane
        out.push({wl:F.WL[wlk],f:ai,ray:{x:-20,y:y-Math.tan(th)*20,dx:Math.cos(th),dy:Math.sin(th)}});
      }}
  }
  return out;
}
L.bundle=bundle;

L.evaluate=function(lv,els,sensorX,N){
  N=N||21;
  els=els.slice().sort((a,b)=>a.x-b.x);
  const B=bundle(lv,N);
  const res={ok:true,notes:[],rays:B.length,lost:0};
  // overlap check
  for(let i=0;i<els.length-1;i++){
    const s=F.surfaces(els[i]),e=F.surfaces(els[i+1]);
    if(s[s.length-1].x+0.5>e[0].x){res.overlap=true;}
  }
  const traced=B.map(b=>({b,r:F.trace(els,b.ray,b.wl,sensorX)}));
  const good=traced.filter(t=>t.r.ok);
  res.lost=traced.length-good.length;
  res.vig=res.lost/traced.length;
  if(lv.kind==='focus'||lv.kind==='image'){
    // spot size: per field centroid by green? use field-wise centroid of all colours of field 0 is wrong for lateral colour: use per-field green centroid
    const fields=new Set(B.map(b=>b.f));
    let worst=0;const per={};
    for(const f of fields){
      const gs=good.filter(t=>t.b.f===f);
      if(gs.length<traced.filter(t=>t.b.f===f).length*0.9){per[f]=Infinity;worst=Infinity;continue;}
      // centroid of green (or mid wavelength)
      const mid=lv.wls.includes('g')?F.WL.g:F.WL[lv.wls[0]];
      const cs=gs.filter(t=>t.b.wl===mid);const cen=cs.reduce((a,t)=>a+t.r.y,0)/Math.max(1,cs.length);
      let s=0;for(const t of gs)s+=(t.r.y-cen)*(t.r.y-cen);
      const rms=Math.sqrt(s/gs.length);per[f]=rms;worst=Math.max(worst,rms);
      per['c'+f]=cen;
    }
    res.rms=worst;res.per=per;
    if(lv.kind==='image'){
      const m=(per.c1-per.c0)/(lv.pts[1]-lv.pts[0]);res.mag=m;
      res.magOK=Math.abs(m-lv.mag)<=Math.abs(lv.mag)*lv.magTol;
    }
    // focal length constraints: single total efl of whole assembly via paraxial ray
    if(lv.fl||lv.slots.some(s=>s.fl)){
      const pr=F.trace(els,{x:-50,y:0.05,dx:1,dy:0},F.WL.g,1e5);
      res.efl=pr.ok?-0.05/pr.slope:Infinity;
      const range=lv.fl||lv.slots[0].fl;
      res.flOK=res.efl>=range[0]&&res.efl<=range[1];
    }
  } else if(lv.kind==='afocal'){
    const gs=good;
    if(gs.length<traced.length*0.9){res.rms=Infinity;res.afocal=false;res.mag=NaN;}
    else{
      const sl=gs.map(t=>Math.atan2(t.r.rdy,t.r.rdx));
      const m=sl.reduce((a,v)=>a+v,0)/sl.length;
      let s=0;for(const v of sl)s+=(v-m)*(v-m);
      res.rms=Math.sqrt(s/sl.length);res.outAngle=m;res.mag=m/lv.theta;
      res.magOK=res.mag*lv.sign>0&&Math.abs(res.mag)>=lv.mag[0]&&Math.abs(res.mag)<=lv.mag[1];
    }
    if(lv.maxGap!==undefined&&els.length>=2)res.gapOK=(els[els.length-1].x-els[0].x)<=lv.maxGap;
  }
  res.traced=traced;
  const lens=els.length;
  res.lenses=lens;
  const pass=!res.overlap&&isFinite(res.rms)&&res.rms<=lv.tol[0]&&(lv.kind==='focus'||lv.kind==='sandbox'?true:true)
    &&(res.magOK!==false)&&(res.flOK!==false)&&(res.gapOK!==false)&&lens<=lv.max&&res.vig<=0.1;
  res.pass=pass;
  res.stars=pass?(1+(res.rms<=lv.tol[1]?1:0)+(lens<=lv.par&&res.rms<=lv.tol[1]?1:0)):0;
  return res;
};
if(typeof module!=='undefined')module.exports=L;else root.L=L;
})(this);
