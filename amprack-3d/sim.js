/* AmpRack 3D (demo) · Simulazione impianto
   Sub: somma complessa di sorgenti puntiformi omnidirezionali in campo libero (distanza, ritardo, polarità).
   Casse principali: solo geometria (puntamento degli elementi), non livello.
   Coordinate in metri: x verso destra guardando il palco dal pubblico, y = distanza dal bordo palco (+ verso il pubblico), z = altezza. */
(function(){
'use strict';
const LS='amprack.sim.v1';
const RAD=Math.PI/180;
const BAND=[31.5,40,50,63,80,100,125];
const FREQS=[31.5,40,50,63,80,100,125];
const XOS=[60,80,90,100,120];
const SPL_COL=['#b2182b','#e34a33','#fc8d59','#fdbb2d','#e6f08a','#91cf60','#1a9850','#2b83ba','#2c4a9a'];
const SPL_LOW='#1d2b5c';

const num=(v,d)=>{ if(v==null||!isFinite(v)) return '—'; return (+v).toFixed(d==null?1:d).replace('.',','); };
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sos=t=>331.3+0.606*t;
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#888';
const uid=()=>'s'+Math.random().toString(36).slice(2,8);

/* ===== Scena di esempio ===== */
function defScene(){
  return {
    env:{stageW:12,stageD:8,stageH:1.2,audW:30,audD:35,gap:3,earH:1.7,temp:20},
    subs:[{id:uid(),model:'dbs',n:8,sp:1.5,x:0,y:0.6,z:0.5,face:'f',dl:0,pol:1,arc:0}],
    pa:{on:true,model:'mantas',x:7.5,y:0.3,trim:4.5,n:8,eh:0.36,site:-7,splays:'1 1 2 3 4 6 8',hd:90,yaw:5},
    al:{xo:90,subDl:0,paDl:0},
    mic:{x:0,y:22},
    view:'sub', f:63, map3d:'sub'
  };
}
let S;
function load(){
  try{ const r=JSON.parse(localStorage.getItem(LS)||'null'); if(r&&r.env&&r.subs&&r.pa){ const d=defScene(); S={...d,...r,env:{...d.env,...r.env},pa:{...d.pa,...r.pa},al:{...d.al,...r.al},mic:{...d.mic,...r.mic}}; return; } }catch(e){}
  S=defScene();
}
function persist(){ try{ localStorage.setItem(LS,JSON.stringify(S)); }catch(e){} }
load();

/* ===== Modelli (presi dall'archivio casse di AmpRack) ===== */
function models(cat){
  const L=(typeof DEFAULT_SPK!=='undefined')?DEFAULT_SPK:[];
  return L.filter(s=>cat==='sub'? s.cat==='sub' : (s.cat!=='sub' && /line array|colonna|top/i.test(s.kind||'')));
}
function modelName(id){ const L=(typeof DEFAULT_SPK!=='undefined')?DEFAULT_SPK:[]; const m=L.find(s=>s.id===id); return m? m.brand+' '+m.name : 'Generico'; }

/* ===== Geometria ===== */
function subSources(){
  const c=sos(S.env.temp), out=[];
  S.subs.forEach((g,gi)=>{
    const n=Math.max(1,Math.round(g.n||1)), sp=Math.max(0,+g.sp||0), W=(n-1)*sp;
    let R=0; if(g.arc>0&&n>1&&W>0) R=(W/2)/Math.sin(clamp(g.arc,1,179)*RAD/2);
    for(let i=0;i<n;i++){
      const off=-W/2+i*sp; let ad=0;
      if(R>0) ad=(R-Math.sqrt(Math.max(0,R*R-off*off)))/c*1000;
      out.push({x:(+g.x||0)+off,y:+g.y||0,z:+g.z||0,dl:(+g.dl||0)+ad+(+S.al.subDl||0),pol:g.pol<0?-1:1,face:g.face,gi,ad,w:Math.min(1.05,sp>0?sp*0.95:1.05)});
    }
  });
  return out;
}
function parseSplays(n){
  const raw=String(S.pa.splays||'').trim().split(/[\s;\/]+/).filter(Boolean).map(t=>parseFloat(t.replace(',','.'))).filter(v=>isFinite(v));
  const out=[]; for(let i=0;i<n-1;i++) out.push(raw.length? (i<raw.length?raw[i]:raw[raw.length-1]) : 0);
  return out;
}
/* Un lato del PA: side -1 sinistra, +1 destra */
function arrayGeo(side){
  const p=S.pa, n=Math.max(1,Math.round(p.n||1)), eh=Math.max(0.05,+p.eh||0.35), spl=parseSplays(n);
  let a=+p.site||0, P={y:0,z:0}; const el=[];
  for(let i=0;i<n;i++){
    if(i>0) a-=spl[i-1];
    const ar=a*RAD, d={y:Math.sin(ar),z:-Math.cos(ar)};
    const B={y:P.y+d.y*eh,z:P.z+d.z*eh};
    el.push({a,top:P,bot:B,c:{y:(P.y+B.y)/2,z:(P.z+B.z)/2},u:{y:Math.cos(ar),z:Math.sin(ar)}});
    P=B;
  }
  const minZ=Math.min(...el.map(e=>Math.min(e.top.z,e.bot.z)));
  const dz=(+p.trim||0)-minZ;
  const yaw=(+p.yaw||0)*RAD, dir={x:-side*Math.sin(yaw),y:Math.cos(yaw)};
  const X=side*Math.abs(+p.x||0), Y=+p.y||0, ear=+S.env.earH||1.7;
  const to3=(q)=>({x:X+q.y*dir.x,y:Y+q.y*dir.y,z:q.z+dz});
  el.forEach((e,i)=>{
    e.i=i+1; e.C=to3(e.c); e.T=to3(e.top); e.Bt=to3(e.bot);
    e.dir={x:dir.x*e.u.y,y:dir.y*e.u.y,z:e.u.z};
    if(e.u.z<-1e-4 && e.C.z>ear){ const t=(ear-e.C.z)/e.u.z; e.land=t*e.u.y; e.L={x:e.C.x+e.dir.x*t,y:e.C.y+e.dir.y*t,z:ear}; e.landY=e.L.y; }
    else { e.land=null; const t=60; e.L={x:e.C.x+e.dir.x*t,y:e.C.y+e.dir.y*t,z:e.C.z+e.dir.z*t}; }
  });
  const mid=el.reduce((s,e)=>({x:s.x+e.C.x/n,y:s.y+e.C.y/n,z:s.z+e.C.z/n}),{x:0,y:0,z:0});
  const height=Math.max(...el.map(e=>Math.max(e.T.z,e.Bt.z)))-Math.min(...el.map(e=>Math.min(e.T.z,e.Bt.z)));
  return {side,el,ac:mid,dir,X,Y,height,top:Math.max(...el.map(e=>Math.max(e.T.z,e.Bt.z)))};
}
function arrays(){ return S.pa.on? [arrayGeo(-1),arrayGeo(1)] : []; }

/* ===== Acustica ===== */
function pressure(src,x,y,z,f,c){
  const k=2*Math.PI*f/c, w=2*Math.PI*f; let re=0,im=0;
  for(let i=0;i<src.length;i++){
    const s=src[i]; const dx=x-s.x,dy=y-s.y,dz=z-s.z; const r=Math.max(0.3,Math.sqrt(dx*dx+dy*dy+dz*dz));
    const ph=-(k*r+w*s.dl/1000); const a=s.pol/r; re+=a*Math.cos(ph); im+=a*Math.sin(ph);
  }
  return re*re+im*im;
}
/* arrivo "medio" dei sub, pesato con 1/r² (conta di più chi è vicino) */
function tSub(src,x,y,z,c){
  let sw=0,st=0;
  for(const s of src){ const dx=x-s.x,dy=y-s.y,dz=z-s.z; const r2=Math.max(0.09,dx*dx+dy*dy+dz*dz); const w=1/r2; sw+=w; st+=w*(Math.sqrt(r2)/c*1000+s.dl); }
  return sw? st/sw : NaN;
}
function tTop(arr,x,y,z,c){
  let best=Infinity;
  for(const A of arr){ const dx=x-A.ac.x,dy=y-A.ac.y,dz=z-A.ac.z; const t=Math.sqrt(dx*dx+dy*dy+dz*dz)/c*1000; if(t<best) best=t; }
  return isFinite(best)? best+(+S.al.paDl||0) : NaN;
}

/* ===== Griglia ===== */
let G=null;
function domain(){
  const e=S.env, arr=arrays();
  let half=Math.max(e.audW/2,e.stageW/2,...arr.map(a=>Math.abs(a.X)+1),...S.subs.map(g=>Math.abs(+g.x||0)+((g.n||1)-1)*(g.sp||0)/2))+3;
  const y0=Math.min(-e.stageD,...S.subs.map(g=>+g.y||0))-3, y1=Math.max(e.gap+e.audD,S.mic.y)+3;
  return {x0:-half,x1:half,y0,y1};
}
function compute(){
  const c=sos(S.env.temp), src=subSources(), arr=arrays(), D=domain(), ear=+S.env.earH||1.7;
  const N=window.innerWidth<700?130:190;
  const res=Math.max(D.x1-D.x0,D.y1-D.y0)/N;
  const nx=Math.max(2,Math.round((D.x1-D.x0)/res)), ny=Math.max(2,Math.round((D.y1-D.y0)/res));
  const freqs=S.f==='band'?BAND:[+S.f];
  const spl=new Float32Array(nx*ny), al=new Float32Array(nx*ny);
  const e=S.env; let mx=-Infinity;
  for(let j=0;j<ny;j++){ const y=D.y0+(j+0.5)*(D.y1-D.y0)/ny;
    for(let i=0;i<nx;i++){ const x=D.x0+(i+0.5)*(D.x1-D.x0)/nx;
      let p=0; for(const f of freqs) p+=pressure(src,x,y,ear,f,c); p/=freqs.length;
      const db=10*Math.log10(p+1e-12); spl[j*nx+i]=db;
      if(Math.abs(x)<=e.audW/2 && y>=e.gap && y<=e.gap+e.audD && db>mx) mx=db;
      al[j*nx+i]= arr.length&&src.length? tSub(src,x,y,ear,c)-tTop(arr,x,y,ear,c) : NaN;
    }
  }
  for(let k=0;k<spl.length;k++) spl[k]-=mx;
  G={nx,ny,D,spl,al,src,arr,c,mx,ear};
  // microfono
  const m=S.mic; let pm=0; for(const f of freqs) pm+=pressure(src,m.x,m.y,ear,f,c); pm/=freqs.length;
  G.mic={rel:10*Math.log10(pm+1e-12)-mx, ts:src.length?tSub(src,m.x,m.y,ear,c):NaN, tt:arr.length?tTop(arr,m.x,m.y,ear,c):NaN};
  G.mic.d=G.mic.ts-G.mic.tt;
}

/* ===== Colori ===== */
function splColor(db){ if(!isFinite(db)) return SPL_LOW; const k=Math.floor(-db/3); return k<0?SPL_COL[0]: k<SPL_COL.length? SPL_COL[k] : SPL_LOW; }
function alColor(ms){
  if(!isFinite(ms)) return '#888888';
  const T=1000/S.al.xo, ph=Math.abs(ms)/T*360;
  return ph<=45?'#1a9850': ph<=90?'#e6c229': ph<=135?'#f07c22':'#c4221b';
}
function hexRgb(h){ h=h.replace('#',''); return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]; }
function mapImage(kind){
  const {nx,ny}=G; const cv=document.createElement('canvas'); cv.width=nx; cv.height=ny;
  const cx=cv.getContext('2d'), im=cx.createImageData(nx,ny);
  for(let k=0;k<nx*ny;k++){ const col=hexRgb(kind==='al'?alColor(G.al[k]):splColor(G.spl[k])); im.data[k*4]=col[0]; im.data[k*4+1]=col[1]; im.data[k*4+2]=col[2]; im.data[k*4+3]=255; }
  cx.putImageData(im,0,0); return cv;
}

/* ===== Vista dall'alto (Sub / Allineamento) ===== */
let topXf=null;
function drawTop(cv,kind){
  const D=G.D, W=cv.parentElement.clientWidth, asp=(D.y1-D.y0)/(D.x1-D.x0);
  const H=Math.round(Math.min(W*asp, Math.max(320,window.innerHeight*0.72)));
  const dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=W*dpr; cv.height=H*dpr; cv.style.height=H+'px';
  const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
  const s=Math.min(W/(D.x1-D.x0),H/(D.y1-D.y0)), ox=(W-(D.x1-D.x0)*s)/2, oy=(H-(D.y1-D.y0)*s)/2;
  const X=x=>ox+(x-D.x0)*s, Y=y=>oy+(y-D.y0)*s;
  topXf={s,ox,oy,D};
  g.fillStyle=css('--sunk'); g.fillRect(0,0,W,H);
  if(kind==='al' && !G.arr.length){ g.globalAlpha=.25; }
  g.imageSmoothingEnabled=true; g.drawImage(mapImage(kind),X(D.x0),Y(D.y0),(D.x1-D.x0)*s,(D.y1-D.y0)*s); g.globalAlpha=1;
  const ink=css('--ink'), e=S.env;
  // palco
  g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(X(-e.stageW/2),Y(-e.stageD),e.stageW*s,e.stageD*s);
  g.strokeStyle=ink; g.lineWidth=1.5; g.strokeRect(X(-e.stageW/2),Y(-e.stageD),e.stageW*s,e.stageD*s);
  g.fillStyle='#fff'; g.font='600 11px Manrope,system-ui'; g.textAlign='center'; g.fillText('PALCO',X(0),Y(-e.stageD/2)+4);
  // pubblico
  g.setLineDash([6,4]); g.strokeStyle=ink; g.lineWidth=1.2; g.strokeRect(X(-e.audW/2),Y(e.gap),e.audW*s,e.audD*s); g.setLineDash([]);
  // casse principali
  G.arr.forEach(A=>{
    const ang=Math.atan2(A.dir.x,A.dir.y), hd=(+S.pa.hd||90)*RAD/2, L=Math.min(25,(D.y1)*0.6);
    g.strokeStyle='rgba(255,255,255,.85)'; g.lineWidth=1; g.setLineDash([3,3]);
    [ang-hd,ang+hd].forEach(t=>{ g.beginPath(); g.moveTo(X(A.X),Y(A.Y)); g.lineTo(X(A.X+Math.sin(t)*L),Y(A.Y+Math.cos(t)*L)); g.stroke(); });
    g.setLineDash([]);
    g.save(); g.translate(X(A.X),Y(A.Y)); g.rotate(-ang); g.fillStyle=css('--accent'); g.fillRect(-0.55*s,-0.3*s,1.1*s,0.6*s); g.strokeStyle='#fff'; g.strokeRect(-0.55*s,-0.3*s,1.1*s,0.6*s); g.restore();
  });
  // sub
  G.src.forEach(p=>{
    const w=Math.max(3,p.w*s), h=Math.max(3,0.75*s);
    g.fillStyle='#111'; g.fillRect(X(p.x)-w/2,Y(p.y)-h/2,w,h); g.strokeStyle='#fff'; g.lineWidth=1; g.strokeRect(X(p.x)-w/2,Y(p.y)-h/2,w,h);
    const dirY=p.face==='b'?-1:1; g.fillStyle='#fff'; g.beginPath();
    g.moveTo(X(p.x),Y(p.y)+dirY*h*0.42); g.lineTo(X(p.x)-w*0.22,Y(p.y)-dirY*h*0.05); g.lineTo(X(p.x)+w*0.22,Y(p.y)-dirY*h*0.05); g.fill();
    if(p.pol<0){ g.fillStyle='#ff5a4f'; g.fillRect(X(p.x)-w/2,Y(p.y)-h/2,Math.max(2,w*0.18),h); }
  });
  // microfono
  const mx=X(S.mic.x), my=Y(S.mic.y);
  g.strokeStyle='#000'; g.lineWidth=4; g.beginPath(); g.arc(mx,my,8,0,7); g.stroke();
  g.strokeStyle='#fff'; g.lineWidth=2; g.beginPath(); g.arc(mx,my,8,0,7); g.moveTo(mx-13,my); g.lineTo(mx+13,my); g.moveTo(mx,my-13); g.lineTo(mx,my+13); g.stroke();
  // scala
  const sl=5*s; g.fillStyle=ink; g.fillRect(10,H-14,sl,3); g.font='500 11px "DM Mono",monospace'; g.textAlign='left'; g.fillText('5 m',14+sl,H-10);
}

/* ===== Sezione (lato destro del PA) ===== */
function drawSection(cv){
  const e=S.env, W=cv.parentElement.clientWidth;
  const A=G.arr.length?G.arr[1]:null;
  const y0=-Math.min(e.stageD,4)-1, y1=e.gap+e.audD+2, zTop=Math.max(6,(A?A.top:0)+1.5);
  const pad=24, head=44, s=(W-pad*2)/(y1-y0);
  const H=Math.round(head+zTop*s+pad+6); const dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=W*dpr; cv.height=H*dpr; cv.style.height=H+'px';
  const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
  const ox=pad, base=H-pad;
  const X=y=>ox+(y-y0)*s, Z=z=>base-z*s;
  const ink=css('--ink'), mute=css('--mute'), acc=css('--accent');
  g.fillStyle=css('--panel'); g.fillRect(0,0,W,H);
  // griglia ogni 5 m
  g.strokeStyle=css('--line'); g.lineWidth=1; g.font='500 10px "DM Mono",monospace'; g.fillStyle=mute; g.textAlign='center';
  for(let y=Math.ceil(y0/5)*5;y<=y1;y+=5){ g.beginPath(); g.moveTo(X(y),Z(0)); g.lineTo(X(y),Z(zTop)); g.stroke(); g.fillText(y+' m',X(y),base+14); }
  g.textAlign='left'; for(let z=5;z<zTop;z+=5){ g.beginPath(); g.moveTo(X(y0),Z(z)); g.lineTo(X(y1),Z(z)); g.stroke(); g.fillText(z+' m',X(y0)+2,Z(z)-3); }
  // terreno, palco, pubblico
  g.strokeStyle=ink; g.lineWidth=2; g.beginPath(); g.moveTo(X(y0),Z(0)); g.lineTo(X(y1),Z(0)); g.stroke();
  g.fillStyle=css('--sunk'); const sx=Math.max(y0,-e.stageD); g.fillRect(X(sx),Z(e.stageH),(0-sx)*s,e.stageH*s); g.strokeRect(X(sx),Z(e.stageH),(0-sx)*s,e.stageH*s);
  g.setLineDash([6,4]); g.strokeStyle=css('--info'); g.lineWidth=1.5; g.beginPath(); g.moveTo(X(e.gap),Z(e.earH)); g.lineTo(X(e.gap+e.audD),Z(e.earH)); g.stroke(); g.setLineDash([]);
  g.fillStyle=css('--info'); g.fillText('orecchie '+num(e.earH,1)+' m',X(e.gap)+4,Z(e.earH)-5);
  // sub
  G.src.filter(p=>p.x>=0||G.src.length<3).forEach(p=>{ g.fillStyle='#222'; g.fillRect(X(p.y)-0.4*s,Z(p.z)-0.3*s,0.8*s,0.6*s); });
  if(!A){ g.fillStyle=mute; g.textAlign='center'; g.font='500 13px Manrope,system-ui'; g.fillText('Casse principali escluse',W/2,H/2); return; }
  // raggi
  A.el.forEach((el,i)=>{
    let ey=el.L.y, ez=el.L.z;
    if(ey>y1 && el.dir.y>1e-6){ const t=(y1-el.C.y)/el.dir.y; ey=y1; ez=el.C.z+el.dir.z*t; }
    ez=clamp(ez,0,zTop);
    g.strokeStyle=acc; g.globalAlpha=(i===0||i===A.el.length-1)?0.95:0.45; g.lineWidth=(i===0||i===A.el.length-1)?1.6:1;
    g.beginPath(); g.moveTo(X(el.C.y),Z(el.C.z)); g.lineTo(X(ey),Z(ez)); g.stroke(); g.globalAlpha=1;
    if(el.land!=null && el.L.y<=y1){ g.fillStyle=acc; g.beginPath(); g.arc(X(el.L.y),Z(e.earH),3,0,7); g.fill(); }
  });
  // elementi
  A.el.forEach(el=>{
    const ar=el.a*RAD, d=0.55; // profondità box
    const T=el.T, B=el.Bt, back={y:-Math.cos(ar)*d,z:-Math.sin(ar)*d};
    g.fillStyle=ink; g.strokeStyle=css('--panel'); g.lineWidth=1;
    g.beginPath(); g.moveTo(X(T.y),Z(T.z)); g.lineTo(X(B.y),Z(B.z)); g.lineTo(X(B.y+back.y),Z(B.z+back.z)); g.lineTo(X(T.y+back.y),Z(T.z+back.z)); g.closePath(); g.fill(); g.stroke();
  });
  // etichette primo e ultimo
  const f=A.el[0], l=A.el[A.el.length-1]; g.font='600 12px Manrope,system-ui'; g.fillStyle=ink; g.textAlign='left';
  const lab=(el,t)=> el.land!=null? `${t} atterra a ${num(el.L.y,1)} m dal palco` : `${t} non scende sul pubblico`;
  g.fillText(lab(f,'1° elemento'),pad,16);
  g.fillText(lab(l,A.el.length+'° elemento'),pad,33);
}

/* ===== Risposta al microfono ===== */
function drawFR(cv){
  const W=cv.parentElement.clientWidth, H=150, dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=W*dpr; cv.height=H*dpr; const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
  const f0=25,f1=160, pts=90, c=G.c, m=S.mic, vals=[];
  for(let i=0;i<pts;i++){ const f=f0*Math.pow(f1/f0,i/(pts-1)); vals.push([f,10*Math.log10(pressure(G.src,m.x,m.y,G.ear,f,c)+1e-12)]); }
  const top=Math.max(...vals.map(v=>v[1])); const lo=-30;
  const pl=34,pr=8,pt=8,pb=20, X=f=>pl+(Math.log(f/f0)/Math.log(f1/f0))*(W-pl-pr), Y=d=>pt+(-(d-top))/(-lo)*(H-pt-pb);
  g.fillStyle=css('--panel'); g.fillRect(0,0,W,H);
  g.strokeStyle=css('--line'); g.fillStyle=css('--mute'); g.font='500 10px "DM Mono",monospace'; g.lineWidth=1;
  [0,-6,-12,-18,-24,-30].forEach(d=>{ const y=Y(top+d); g.beginPath(); g.moveTo(pl,y); g.lineTo(W-pr,y); g.stroke(); g.textAlign='right'; g.fillText(d,pl-4,y+3); });
  g.textAlign='center'; [31.5,40,50,63,80,100,125,160].forEach(f=>{ const x=X(f); g.beginPath(); g.moveTo(x,pt); g.lineTo(x,H-pb); g.stroke(); g.fillText(f,x,H-6); });
  if(G.arr.length){ g.strokeStyle=css('--info'); g.setLineDash([4,3]); g.beginPath(); g.moveTo(X(S.al.xo),pt); g.lineTo(X(S.al.xo),H-pb); g.stroke(); g.setLineDash([]); }
  g.strokeStyle=css('--accent'); g.lineWidth=2; g.beginPath(); vals.forEach((v,i)=>{ const x=X(v[0]),y=Y(Math.max(top+lo,v[1])); i?g.lineTo(x,y):g.moveTo(x,y); }); g.stroke();
}

/* ===== 3D ===== */
let T3=null;
async function show3D(host){
  host.innerHTML='<div class="sim-load">Carico la vista 3D…</div>';
  let THREE,OC;
  try{ [THREE,OC]=await Promise.all([import('./vendor/three.module.min.js'),import('./vendor/OrbitControls.js')]); }
  catch(e){ host.innerHTML='<div class="sim-load">La vista 3D non si è caricata. Controlla la connessione e riprova.</div>'; return; }
  if(S.view!=='3d'||!host.isConnected) return;
  host.innerHTML='<canvas></canvas><div class="sim-hint">Un dito ruota · due dita zoom e spostamento</div>';
  const cv=host.querySelector('canvas');
  const W=host.clientWidth, H=Math.round(clamp(W*0.8,300,window.innerHeight*0.7));
  const r=new THREE.WebGLRenderer({canvas:cv,antialias:true}); r.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); r.setSize(W,H);
  const sc=new THREE.Scene(); sc.background=new THREE.Color(css('--bg'));
  const cam=new THREE.PerspectiveCamera(45,W/H,0.1,500);
  const e=S.env; cam.position.set(e.audW*0.28,9,e.gap+e.audD*0.75);
  const ctl=new OC.OrbitControls(cam,cv); ctl.target.set(0,2.5,0); ctl.maxPolarAngle=Math.PI*0.49; ctl.update();
  sc.add(new THREE.HemisphereLight(0xffffff,0x667788,1.6)); const dl=new THREE.DirectionalLight(0xffffff,1.6); dl.position.set(10,25,20); sc.add(dl);
  const grp=new THREE.Group(); sc.add(grp);
  T3={THREE,r,sc,cam,ctl,grp,host,ro:null};
  const draw=()=>r.render(sc,cam); T3.draw=draw;
  ctl.addEventListener('change',draw);
  T3.ro=new ResizeObserver(()=>{ const w=host.clientWidth; if(!w) return; const h=Math.round(clamp(w*0.8,300,window.innerHeight*0.7)); r.setSize(w,h); cam.aspect=w/h; cam.updateProjectionMatrix(); draw(); });
  T3.ro.observe(host);
  build3D();
}
function V(x,y,z){ return new T3.THREE.Vector3(x,z,y); } // mondo (x,y,z) → three (x, su, profondità)
function build3D(){
  if(!T3) return; const {THREE,grp}=T3; const e=S.env;
  while(grp.children.length){ const o=grp.children.pop(); o.traverse(n=>{ if(n.geometry) n.geometry.dispose(); if(n.material){ (Array.isArray(n.material)?n.material:[n.material]).forEach(m=>{ if(m.map) m.map.dispose(); m.dispose(); }); } }); }
  const mat=c=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),roughness:.8,metalness:.05});
  const D=G.D;
  // terreno
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(D.x1-D.x0+40,D.y1-D.y0+40),mat(css('--sunk'))); gr.rotation.x=-Math.PI/2; gr.position.set(0,0,(D.y0+D.y1)/2); grp.add(gr);
  // palco
  const st=new THREE.Mesh(new THREE.BoxGeometry(e.stageW,e.stageH,e.stageD),mat('#3a3d42')); st.position.copy(V(0,-e.stageD/2,e.stageH/2)); grp.add(st);
  // mappa sul piano delle orecchie
  if(S.map3d!=='none'){
    const full=mapImage(S.map3d==='al'?'al':'sub'), dy=(D.y1-D.y0)/G.ny, j0=clamp(Math.ceil((0-D.y0)/dy),0,G.ny-1), yA=D.y0+j0*dy;
    const img=document.createElement('canvas'); img.width=G.nx; img.height=G.ny-j0; img.getContext('2d').drawImage(full,0,j0,G.nx,G.ny-j0,0,0,G.nx,G.ny-j0);
    const tx=new THREE.CanvasTexture(img); tx.colorSpace=THREE.SRGBColorSpace; tx.magFilter=THREE.LinearFilter;
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(D.x1-D.x0,D.y1-yA),new THREE.MeshBasicMaterial({map:tx,transparent:true,opacity:.82,side:THREE.DoubleSide,depthWrite:false}));
    pl.rotation.x=-Math.PI/2; pl.position.set((D.x0+D.x1)/2,e.earH,(yA+D.y1)/2); grp.add(pl);
  }
  // bordo pubblico
  const ab=[V(-e.audW/2,e.gap,e.earH),V(e.audW/2,e.gap,e.earH),V(e.audW/2,e.gap+e.audD,e.earH),V(-e.audW/2,e.gap+e.audD,e.earH)];
  grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ab),new THREE.LineBasicMaterial({color:0xffffff})));
  // sub
  G.src.forEach(p=>{
    const front=mat(css('--accent')), body=mat('#1b1c1f');
    const m=new THREE.Mesh(new THREE.BoxGeometry(p.w,0.55,0.8),[body,body,body,body,front,body]);
    m.position.copy(V(p.x,p.y,p.z)); if(p.face==='b') m.rotation.y=Math.PI; grp.add(m);
  });
  // casse principali
  const rayM=new THREE.LineBasicMaterial({color:new THREE.Color(css('--accent')),transparent:true,opacity:.75});
  G.arr.forEach(A=>{
    const phi=Math.atan2(A.dir.x,A.dir.y), eh=Math.max(0.05,+S.pa.eh||0.35);
    A.el.forEach((el,i)=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(1.05,eh*0.96,0.55),[mat('#26282c'),mat('#26282c'),mat('#26282c'),mat('#26282c'),mat('#55585e'),mat('#26282c')]);
      // centro della scatola: dietro la faccia anteriore di mezza profondità
      const back=0.275, c={x:el.C.x-el.dir.x/Math.hypot(el.dir.x,el.dir.y,el.dir.z)*back, y:el.C.y-el.dir.y/Math.hypot(el.dir.x,el.dir.y,el.dir.z)*back, z:el.C.z-el.dir.z/Math.hypot(el.dir.x,el.dir.y,el.dir.z)*back};
      m.position.copy(V(c.x,c.y,c.z)); m.rotation.set(-el.a*RAD,phi,0,'YXZ'); grp.add(m);
      grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(el.C.x,el.C.y,el.C.z),V(el.L.x,el.L.y,el.L.z)]),rayM));
    });
    // tiro di sospensione
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(A.el[0].T.x,A.el[0].T.y,A.el[0].T.z),V(A.el[0].T.x,A.el[0].T.y,A.top+3)]),new THREE.LineBasicMaterial({color:0x999999})));
  });
  // microfono
  const mic=new THREE.Mesh(new THREE.SphereGeometry(0.28,16,12),mat('#ffffff')); mic.position.copy(V(S.mic.x,S.mic.y,e.earH)); grp.add(mic);
  grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(S.mic.x,S.mic.y,0),V(S.mic.x,S.mic.y,e.earH)]),new THREE.LineBasicMaterial({color:0xffffff})));
  T3.sc.background=new THREE.Color(css('--bg'));
  T3.draw();
}
function kill3D(){ if(!T3) return; try{ T3.ro&&T3.ro.disconnect(); T3.ctl.dispose(); T3.r.dispose(); T3.r.forceContextLoss(); }catch(e){} T3=null; }

/* ===== Interfaccia ===== */
const root=()=>document.getElementById('simroot');
let visible=false;
function fld(label,k,v,opt){
  opt=opt||{};
  if(opt.sel) return `<label class="f">${label}<select data-k="${k}">${opt.sel.map(o=>`<option value="${esc(o[0])}"${String(o[0])===String(v)?' selected':''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  if(opt.text) return `<label class="f">${label}<input type="text" data-k="${k}" value="${esc(v)}" autocomplete="off"></label>`;
  return `<label class="f">${label}<input type="number" step="${opt.step||'any'}" data-k="${k}" value="${v}"></label>`;
}
function subCard(g,i){
  const sm=models('sub'); const ms=[['gen','Generico'],...sm.map(m=>[m.id,m.brand+' '+m.name])];
  return `<div class="grp" data-gi="${i}">
    <div class="grp-h"><span class="grow">Fila ${i+1}</span><button type="button" class="chip" data-sa="dup:${i}">Duplica</button><button type="button" class="chip" data-sa="mir:${i}">Specchia</button><button type="button" class="iconbtn" data-sa="del:${i}" aria-label="Togli fila ${i+1}">✕</button></div>
    <div class="grid2">${fld('Modello',`subs.${i}.model`,g.model,{sel:ms})}${fld('Quanti sub',`subs.${i}.n`,g.n,{step:1})}</div>
    <div class="grid3">
      ${fld('Distanza tra i centri (m)',`subs.${i}.sp`,g.sp)}
      ${fld('Centro della fila, x (m)',`subs.${i}.x`,g.x)}
      ${fld('Dal bordo palco (m)',`subs.${i}.y`,g.y)}
      ${fld('Altezza centro (m)',`subs.${i}.z`,g.z)}
      ${fld('Ritardo (ms)',`subs.${i}.dl`,g.dl)}
      ${fld('Arco elettronico (°)',`subs.${i}.arc`,g.arc)}
    </div>
    <div class="grid2">${fld('Rivolti',`subs.${i}.face`,g.face,{sel:[['f','Verso il pubblico'],['b','Verso il palco']]})}${fld('Polarità',`subs.${i}.pol`,g.pol,{sel:[[1,'Normale (+)'],[-1,'Invertita (−)']]})}</div>
    <div class="der" id="der-sub-${i}"></div>
  </div>`;
}
function panelHTML(){
  const p=S.pa, e=S.env, am=models('top'); const pms=[['gen','Generico'],...am.map(m=>[m.id,m.brand+' '+m.name])];
  const views=[['sub','Sub'],['al','Allineamento'],['sec','Sezione'],['3d','3D']];
  return `
  <h2>Simulazione impianto</h2>
  <p class="lead">Sub calcolati come sorgenti puntiformi, casse principali solo come geometria di puntamento. Tocca la mappa per spostare il microfono.</p>
  <div class="seg" role="group" aria-label="Vista">${views.map(v=>`<button type="button" data-sv="${v[0]}" aria-pressed="${S.view===v[0]}">${v[1]}</button>`).join('')}</div>
  <div class="sim-host${S.view==='3d'?' s3d':''}" id="simhost"></div>
  <div class="sim-ctl" id="simctl"></div>
  <div class="card sim-read" id="simread"></div>
  <h3>Dati</h3>
  <div class="sim-in">
    <details class="spkd" open><summary>Sub <span class="spec" id="sum-sub"></span></summary>
      <div class="presets">
        <button type="button" class="btn" data-pre="line">Linea davanti al palco</button>
        <button type="button" class="btn" data-pre="arc">Arc delay</button>
        <button type="button" class="btn" data-pre="lr">Sinistra e destra</button>
        <button type="button" class="btn" data-pre="ef">End-fire su 2 file</button>
        <button type="button" class="btn" data-pre="card">Cardioide</button>
      </div>
      <div class="list" style="margin-top:10px">${S.subs.map(subCard).join('')}</div>
      <div class="btns"><button type="button" class="btn" data-sa="add">+ Aggiungi una fila</button></div>
      <p class="note">Nel calcolo i sub sono omnidirezionali: il verso cambia solo il disegno, quello che conta sono posizione del centro acustico, ritardo e polarità. Con "Arco elettronico" i ritardi di ogni sub vengono calcolati da soli.</p>
    </details>
    <details class="spkd"><summary>Casse principali <span class="spec" id="sum-pa"></span></summary>
      <div class="grid2">${fld('Nel calcolo',`pa.on`,p.on?1:0,{sel:[[1,'Sì'],[0,'No']]})}${fld('Modello',`pa.model`,p.model,{sel:pms})}</div>
      <div class="grid3">
        ${fld('Distanza dal centro (m)','pa.x',p.x)}
        ${fld('Dal bordo palco (m)','pa.y',p.y)}
        ${fld('Altezza del fondo (m)','pa.trim',p.trim)}
        ${fld('Elementi','pa.n',p.n,{step:1})}
        ${fld('Altezza elemento (m)','pa.eh',p.eh)}
        ${fld('Angolo 1° elemento (°)','pa.site',p.site)}
        ${fld('Apertura orizzontale (°)','pa.hd',p.hd)}
        ${fld('Rotazione verso il centro (°)','pa.yaw',p.yaw)}
      </div>
      ${fld('Angoli tra gli elementi, dall\'alto (° separati da spazio)','pa.splays',p.splays,{text:true})}
      <div class="der" id="der-pa"></div>
      <p class="note">Angolo del primo elemento negativo = puntato verso il basso. L'altezza elemento è quella del frontale della cassa, la trovi nel manuale.</p>
    </details>
    <details class="spkd"><summary>Spazio <span class="spec" id="sum-env"></span></summary>
      <div class="grid3">
        ${fld('Larghezza palco (m)','env.stageW',e.stageW)}
        ${fld('Profondità palco (m)','env.stageD',e.stageD)}
        ${fld('Altezza palco (m)','env.stageH',e.stageH)}
        ${fld('Larghezza pubblico (m)','env.audW',e.audW)}
        ${fld('Profondità pubblico (m)','env.audD',e.audD)}
        ${fld('Pubblico dal palco (m)','env.gap',e.gap)}
        ${fld('Altezza orecchie (m)','env.earH',e.earH)}
        ${fld('Temperatura (°C)','env.temp',e.temp)}
      </div>
      <div class="der" id="der-env"></div>
    </details>
    <details class="spkd"><summary>Microfono e ritardi <span class="spec" id="sum-al"></span></summary>
      <div class="grid3">
        ${fld('Microfono, x (m)','mic.x',S.mic.x)}
        ${fld('Microfono dal palco (m)','mic.y',S.mic.y)}
        ${fld('Incrocio sub/top (Hz)','al.xo',S.al.xo)}
        ${fld('Ritardo generale sub (ms)','al.subDl',S.al.subDl)}
        ${fld('Ritardo top (ms)','al.paDl',S.al.paDl)}
      </div>
    </details>
    <div class="btns"><button type="button" class="btn ghost danger" data-sa="reset">Ripristina l'esempio</button></div>
    <p class="note">Limiti della demo: campo libero senza riflessioni (niente pareti né pavimento), sub omnidirezionali, nessun calcolo di livello per le casse principali e nessun calcolo di appendimento. Per il progetto vero restano OpenArray e il software del costruttore.</p>
  </div>`;
}
function ctlHTML(){
  if(S.view==='sub') return `<div class="chips" role="group" aria-label="Frequenza">${FREQS.map(f=>`<button type="button" class="chip" data-f="${f}" aria-pressed="${String(S.f)===String(f)}">${String(f).replace('.',',')} Hz</button>`).join('')}<button type="button" class="chip" data-f="band" aria-pressed="${S.f==='band'}">Banda 31–125</button></div>
    <div class="legend"><span>0 dB</span><span class="bar">${SPL_COL.map(c=>`<i style="background:${c}"></i>`).join('')}<i style="background:${SPL_LOW}"></i></span><span>−27</span></div>
    <div class="note">Livello rispetto al punto più forte del pubblico, passi da 3 dB.</div>`;
  if(S.view==='al'){
    const T=1000/S.al.xo;
    return `<div class="chips" role="group" aria-label="Incrocio">${XOS.map(f=>`<button type="button" class="chip" data-xo="${f}" aria-pressed="${+S.al.xo===f}">${f} Hz</button>`).join('')}</div>
    <div class="legend">
      <span class="sw"><i style="background:#1a9850"></i>±${num(T/8,1)} ms</span>
      <span class="sw"><i style="background:#e6c229"></i>±${num(T/4,1)}</span>
      <span class="sw"><i style="background:#f07c22"></i>±${num(T*3/8,1)}</span>
      <span class="sw"><i style="background:#c4221b"></i>oltre</span>
    </div>
    <div class="note">Differenza di arrivo tra sub e top, letta in gradi all'incrocio: verde entro 45°, giallo entro 90°, arancio entro 135°.</div>`;
  }
  if(S.view==='3d') return `<div class="chips" role="group" aria-label="Mappa 3D">${[['sub','Mappa sub'],['al','Mappa allineamento'],['none','Senza mappa']].map(o=>`<button type="button" class="chip" data-m3="${o[0]}" aria-pressed="${S.map3d===o[0]}">${o[1]}</button>`).join('')}</div>`;
  return `<div class="note">Sezione lungo il cluster di destra: raggi = asse di ogni elemento fino all'altezza delle orecchie.</div>`;
}
function readHTML(){
  const m=G.mic, fl=S.f==='band'?'banda 31–125 Hz':String(S.f).replace('.',',')+' Hz';
  let rows=`<dt>Microfono</dt><dd>x ${num(S.mic.x,1)} m · ${num(S.mic.y,1)} m dal palco</dd>`;
  if(G.src.length) rows+=`<dt>Sub (${fl})</dt><dd>${num(m.rel,1)} dB rispetto al massimo</dd>`;
  let verdict='';
  if(G.src.length&&G.arr.length&&isFinite(m.d)){
    const T=1000/S.al.xo, ph=Math.abs(m.d)/T*360, lvl=ph<=45?'ok':ph<=90?'warn':'bad';
    rows+=`<dt>Arrivo sub</dt><dd>${num(m.ts,2)} ms</dd><dt>Arrivo top</dt><dd>${num(m.tt,2)} ms</dd>`;
    const who=m.d>0?'i sub arrivano dopo':'i sub arrivano prima';
    verdict=`<div class="verdict"><span class="led ${lvl}"></span><span>${Math.abs(m.d)<0.05?'Sub e top allineati al microfono.':`Al microfono ${who} di <b>${num(Math.abs(m.d),2)} ms</b> (${Math.round(ph)}° a ${S.al.xo} Hz).`}</span></div>
      ${Math.abs(m.d)>=0.05?`<div class="btns"><button type="button" class="btn primary" data-sa="align">${m.d>0?'Ritarda i top':'Ritarda i sub'} di ${num(Math.abs(m.d),2)} ms</button></div>`:''}`;
  } else if(!G.arr.length) verdict='<div class="note">Inserisci le casse principali per vedere l\'allineamento.</div>';
  let extra='';
  if(S.view==='sub') extra=`<h3 style="margin:6px 0 0">Risposta dei sub al microfono</h3><div class="fr"><canvas id="frcv"></canvas></div>`;
  if(S.view==='sec'&&G.arr.length){
    const A=G.arr[1];
    extra=`<h3 style="margin:6px 0 0">Dove punta ogni elemento</h3><div class="tw"><table class="land"><tr><th>Elemento</th><th>Angolo</th><th>Atterra a</th></tr>${A.el.map(el=>`<tr><td>${el.i}</td><td>${num(el.a,1)}°</td><td>${el.land!=null?num(el.L.y,1)+' m dal palco':'sopra il pubblico'}</td></tr>`).join('')}</table></div>`;
  }
  return `<dl class="kv">${rows}</dl>${verdict}${extra}`;
}
function derived(){
  const c=sos(S.env.temp);
  S.subs.forEach((g,i)=>{
    const el=document.getElementById('der-sub-'+i); if(!el) return;
    const own=G.src.filter(p=>p.gi===i); const tail=[];
    if(g.arc>0&&own.length>1) tail.push('Ritardi arco, da sinistra: '+own.map(p=>num(p.ad,2)).join(' · ')+' ms');
    tail.push(`Larghezza fila ${num((own.length-1)*(+g.sp||0),1)} m`);
    el.textContent=tail.join('  ·  ');
  });
  const dp=document.getElementById('der-pa');
  if(dp){ if(G.arr.length){ const A=G.arr[1], f=A.el[0], l=A.el[A.el.length-1];
    dp.textContent=`Altezza cluster ${num(A.height,2)} m · cima a ${num(A.top,1)} m · 1° elemento ${f.land!=null?'atterra a '+num(f.L.y,1)+' m':'non scende sul pubblico'} · ultimo ${l.land!=null?'a '+num(l.L.y,1)+' m':'non scende sul pubblico'}`; } else dp.textContent='Escluse dal calcolo'; }
  const de=document.getElementById('der-env'); if(de) de.textContent=`Velocità del suono ${num(c,1)} m/s · λ a ${S.al.xo} Hz = ${num(c/S.al.xo,2)} m · λ/4 = ${num(c/S.al.xo/4,2)} m`;
  const ss=document.getElementById('sum-sub'); if(ss) ss.textContent=`${G.src.length} sub in ${S.subs.length} fil${S.subs.length===1?'a':'e'}`;
  const sp=document.getElementById('sum-pa'); if(sp) sp.textContent=S.pa.on?`2 × ${Math.round(S.pa.n)} elementi · ${esc(modelName(S.pa.model))}`:'escluse';
  const se=document.getElementById('sum-env'); if(se) se.textContent=`palco ${num(S.env.stageW,0)}×${num(S.env.stageD,0)} m · pubblico ${num(S.env.audW,0)}×${num(S.env.audD,0)} m`;
  const sa=document.getElementById('sum-al'); if(sa) sa.textContent=`incrocio ${S.al.xo} Hz · top ${num(S.al.paDl,2)} ms · sub ${num(S.al.subDl,2)} ms`;
}
function drawView(){
  const host=document.getElementById('simhost'); if(!host) return;
  host.classList.toggle('s3d',S.view==='3d');
  if(S.view==='3d'){ if(T3&&T3.host===host&&host.isConnected) build3D(); else if(!host.dataset.loading){ kill3D(); host.dataset.loading='1'; show3D(host).finally(()=>{ delete host.dataset.loading; }); } }
  else {
    kill3D();
    let cv=host.querySelector('canvas'); if(!cv||host.childElementCount!==1){ host.innerHTML='<canvas id="simcv"></canvas>'; cv=host.querySelector('canvas'); }
    if(S.view==='sec') drawSection(cv); else drawTop(cv,S.view==='al'?'al':'sub');
  }
  document.getElementById('simctl').innerHTML=ctlHTML();
  document.getElementById('simread').innerHTML=readHTML();
  const fr=document.getElementById('frcv'); if(fr&&G.src.length) drawFR(fr);
  derived();
}
let raf=0;
function update(){ cancelAnimationFrame(raf); raf=requestAnimationFrame(()=>{ compute(); drawView(); persist(); }); }
let tmr=0; function updateSoon(){ clearTimeout(tmr); tmr=setTimeout(update,140); }
function full(){ const r=root(); const open=[...r.querySelectorAll('details.spkd')].map(d=>d.open); kill3D(); r.innerHTML=panelHTML(); if(open.length) r.querySelectorAll('details.spkd').forEach((d,i)=>{ if(i<open.length) d.open=open[i]; }); update(); }

/* ===== Preset sub ===== */
function preset(k){
  const c=sos(S.env.temp), m=(S.subs[0]&&S.subs[0].model)||'dbs', x=Math.max(4,Math.abs(S.pa.x||7));
  const base={model:m,z:0.5,face:'f',dl:0,pol:1,arc:0};
  if(k==='line') S.subs=[{...base,id:uid(),n:8,sp:1.5,x:0,y:0.6}];
  if(k==='arc') S.subs=[{...base,id:uid(),n:8,sp:1.5,x:0,y:0.6,arc:60}];
  if(k==='lr') S.subs=[{...base,id:uid(),n:2,sp:1.1,x:-x,y:0.6},{...base,id:uid(),n:2,sp:1.1,x:x,y:0.6}];
  if(k==='ef'){ const d=+(c/S.al.xo/4).toFixed(2); S.subs=[{...base,id:uid(),n:6,sp:1.8,x:0,y:0.6},{...base,id:uid(),n:6,sp:1.8,x:0,y:+(0.6+d).toFixed(2),dl:+(d/c*1000).toFixed(2)}]; }
  if(k==='card'){ const d=0.9; S.subs=[{...base,id:uid(),n:6,sp:1.5,x:0,y:0.6},{...base,id:uid(),n:6,sp:1.5,x:0,y:+(0.6-d).toFixed(2),face:'b',pol:-1,dl:+(d/c*1000).toFixed(2)}]; }
  full();
}

/* ===== Eventi ===== */
function setPath(path,val){ const k=path.split('.'); let o=S; for(let i=0;i<k.length-1;i++) o=o[k[i]]; o[k[k.length-1]]=val; }
function bind(){
  const r=root();
  r.addEventListener('input',e=>{
    const t=e.target, k=t.dataset&&t.dataset.k; if(!k) return;
    let v=t.value;
    if(t.type==='number'){ v=parseFloat(String(v).replace(',','.')); if(!isFinite(v)) return; }
    if(t.tagName==='SELECT'){ if(k==='pa.on') v=v==='1'; else if(/\.pol$/.test(k)) v=+v; }
    if(/\.n$/.test(k)) v=clamp(Math.round(v),1,48);
    if(k==='al.xo') v=clamp(v,20,250);
    setPath(k,v);
    updateSoon();
  });
  r.addEventListener('change',e=>{ const k=e.target.dataset&&e.target.dataset.k; if(k==='pa.on') full(); });
  r.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b||!r.contains(b)) return; const d=b.dataset;
    if(d.sv){ S.view=d.sv; r.querySelectorAll('[data-sv]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.sv===S.view)); update(); return; }
    if(d.f){ S.f=d.f==='band'?'band':+d.f; update(); return; }
    if(d.xo){ S.al.xo=+d.xo; const i=r.querySelector('[data-k="al.xo"]'); if(i) i.value=S.al.xo; update(); return; }
    if(d.m3){ S.map3d=d.m3; update(); return; }
    if(d.pre){ preset(d.pre); return; }
    if(d.sa){
      const [a,i]=d.sa.split(':'); const n=+i;
      if(a==='add'){ const last=S.subs[S.subs.length-1]; S.subs.push(last?{...last,id:uid(),y:+((last.y||0)-1).toFixed(2)}:{id:uid(),model:'dbs',n:4,sp:1.5,x:0,y:0.6,z:0.5,face:'f',dl:0,pol:1,arc:0}); full(); return; }
      if(a==='dup'){ S.subs.splice(n+1,0,{...S.subs[n],id:uid()}); full(); return; }
      if(a==='mir'){ const g=S.subs[n]; S.subs.splice(n+1,0,{...g,id:uid(),x:-(+g.x||0)}); full(); return; }
      if(a==='del'){ S.subs.splice(n,1); full(); return; }
      if(a==='reset'){ const v=S.view; S=defScene(); S.view=v; full(); return; }
      if(a==='align'){
        const dd=G.mic.d; if(!isFinite(dd)) return;
        if(dd>0) S.al.paDl=+((+S.al.paDl||0)+dd).toFixed(2); else S.al.subDl=+((+S.al.subDl||0)-dd).toFixed(2);
        const mn=Math.min(S.al.paDl,S.al.subDl); if(mn>0){ S.al.paDl=+(S.al.paDl-mn).toFixed(2); S.al.subDl=+(S.al.subDl-mn).toFixed(2); }
        ['al.paDl','al.subDl'].forEach(k=>{ const i=r.querySelector(`[data-k="${k}"]`); if(i) i.value=k==='al.paDl'?S.al.paDl:S.al.subDl; });
        update(); return;
      }
    }
  });
  // tocco sulla mappa = sposta il microfono
  r.addEventListener('click',e=>{
    const cv=e.target.closest('#simcv'); if(!cv||!topXf||S.view==='sec') return;
    const rc=cv.getBoundingClientRect(), px=e.clientX-rc.left, py=e.clientY-rc.top, f=topXf;
    const x=f.D.x0+(px-f.ox)/f.s, y=f.D.y0+(py-f.oy)/f.s;
    if(x<f.D.x0||x>f.D.x1||y<f.D.y0||y>f.D.y1) return;
    S.mic.x=+x.toFixed(1); S.mic.y=+y.toFixed(1);
    const ix=r.querySelector('[data-k="mic.x"]'), iy=r.querySelector('[data-k="mic.y"]'); if(ix) ix.value=S.mic.x; if(iy) iy.value=S.mic.y;
    update();
  });
}
let bound=false, lastW=0;
window.addEventListener('resize',()=>{ if(!visible) return; const w=window.innerWidth; if(Math.abs(w-lastW)<20) return; lastW=w; if(S.view!=='3d') update(); });
new MutationObserver(()=>{ if(visible) update(); }).observe(document.documentElement,{attributes:true,attributeFilter:['data-night']});

window.SIM={
  show(){ const r=root(); if(!r) return; r.hidden=false; if(!bound){ bind(); bound=true; } if(!visible){ visible=true; lastW=window.innerWidth; full(); } },
  hide(){ const r=root(); if(!r) return; if(visible){ visible=false; kill3D(); r.innerHTML=''; } r.hidden=true; }
};
})();
