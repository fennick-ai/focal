// Focal: sequential 2D ray tracing through spherical lenses with dispersion.
(function(root){
const F={};
F.GLASS={ // name: [nd, Abbe V]
  'Fused silica':[1.4585,67.8],'BK7 crown':[1.5168,64.2],'K5 crown':[1.5224,59.5],'F2 flint':[1.6200,36.4],
  'SF5 dense flint':[1.6727,32.2],'SF11 dense flint':[1.7847,25.7]};
const LD=587.6,LF=486.1,LC=656.3;
F.WL={r:656,g:550,b:486};
F.index=function(g,wl){
  if(g==='air')return 1;
  const [nd,V]=F.GLASS[g];
  const B=((nd-1)/V)/(1/(LF*LF)-1/(LC*LC)), A=nd-B/(LD*LD);
  return A+B/(wl*wl);
};
// element: {x, glasses:[g...], c:[c0..cn] (curvature 1/R, +ve centre to right), t:[t...], semi}
F.surfaces=function(el){
  const out=[];let x=el.x;
  for(let i=0;i<=el.glasses.length;i++){
    out.push({x,c:el.c[i],inG:i===0?'air':el.glasses[i-1],outG:i===el.glasses.length?'air':el.glasses[i],semi:el.semi});
    if(i<el.glasses.length)x+=el.t[i];
  }
  return out;
};
// intersect ray with sphere surface; return {x,y,nx,ny} or null
function hit(r,s){
  const c=s.c;
  if(Math.abs(c)<1e-9){ // plane
    if(Math.abs(r.dx)<1e-12)return null;
    const t=(s.x-r.x)/r.dx; if(t<1e-9)return null;
    return {t,x:s.x,y:r.y+t*r.dy,nx:-1,ny:0};
  }
  const R=1/c, cx=s.x+R;
  const ox=r.x-cx, oy=r.y;
  const b=ox*r.dx+oy*r.dy, cc=ox*ox+oy*oy-R*R;
  const disc=b*b-cc; if(disc<0)return null;
  const sq=Math.sqrt(disc);
  // vertex-side root: if R>0 the surface point near vertex is the smaller-x one on circle -> choose root with x nearest vertex
  const t1=-b-sq,t2=-b+sq;
  let best=null;
  for(const t of [t1,t2]){
    if(t<1e-9)continue;
    const px=r.x+t*r.dx, py=r.y+t*r.dy;
    // must be on vertex side: (px-cx)*R <0 ... vertex at cx-R; point on near hemisphere satisfies (px-s.x)*R<=... use sign test
    if(R>0? px<=cx : px>=cx){ if(!best||t<best.t)best={t,px,py}; }
  }
  if(!best)return null;
  let nx=(best.px-cx)/R, ny=best.py/R; // outward from centre (scaled by sign)
  // normal pointing towards -x direction generally (against incoming)
  const L=Math.hypot(nx,ny); nx/=L*Math.sign(R); ny/=L*Math.sign(R);
  // For R>0 outward normal (px-cx)/R points to -x (vertex on left): fine.  For R<0 flip handled by sign.
  return {t:best.t,x:best.px,y:best.py,nx,ny};
}
function refract(r,h,n1,n2){
  let nx=h.nx,ny=h.ny;
  let cosi=-(nx*r.dx+ny*r.dy);
  if(cosi<0){nx=-nx;ny=-ny;cosi=-cosi;}
  const eta=n1/n2, k=1-eta*eta*(1-cosi*cosi);
  if(k<0)return null;
  const a=eta*cosi-Math.sqrt(k);
  return {dx:eta*r.dx+a*nx, dy:eta*r.dy+a*ny};
}
// trace one ray through elements (sorted by x) to plane xs. returns {path:[[x,y]...], ok, y, slope, vig}
F.trace=function(els,ray,wl,xs,keepPath){
  let r={x:ray.x,y:ray.y,dx:ray.dx,dy:ray.dy};
  const L=Math.hypot(r.dx,r.dy);r.dx/=L;r.dy/=L;
  const path=keepPath?[[r.x,r.y]]:null;
  const surfs=[];
  for(const e of els)for(const s of F.surfaces(e))surfs.push(s);
  for(let i=0;i<surfs.length;i++){
    const s=surfs[i];
    const h=hit(r,s);
    if(!h)return {ok:false,path,why:'miss'};
    if(Math.abs(h.y)>s.semi)return {ok:false,path,why:'clip',x:h.x,y:h.y};
    if(path)path.push([h.x,h.y]);
    const d=refract(r,h,F.index(s.inG,wl),F.index(s.outG,wl));
    if(!d)return {ok:false,path,why:'tir',x:h.x,y:h.y};
    r={x:h.x,y:h.y,dx:d.dx,dy:d.dy};
    // ordering: next surface must be ahead in x
  }
  if(r.dx<=1e-9)return {ok:false,path,why:'back'};
  const t=(xs-r.x)/r.dx;
  const y=r.y+t*r.dy;
  if(path)path.push([xs,y]);
  return {ok:true,path,y,slope:r.dy/r.dx,x:r.x,yl:r.y,rdx:r.dx,rdy:r.dy};
};
// focal length (paraxial) of an element via tiny ray
F.efl=function(el,wl){
  wl=wl||550;
  const r=F.trace([el],{x:el.x-50,y:0.05,dx:1,dy:0},wl,el.x+2000);
  if(!r.ok)return Infinity;
  return -0.05/r.slope;
};
F.lens=function(x,glass,c0,c1,t,semi){return {x,glasses:[glass],c:[c0,c1],t:[t||4],semi:semi||20};};
F.rms=function(a){if(!a.length)return NaN;let m=0;for(const v of a)m+=v;m/=a.length;let s=0;for(const v of a)s+=(v-m)*(v-m);return Math.sqrt(s/a.length);};
if(typeof module!=='undefined')module.exports=F;else root.F=F;
})(this);
