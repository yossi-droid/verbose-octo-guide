/* Original articulated ninja models. The geometry is generated once, then animated
   by a sixteen-joint rigid-skin rig on the GPU. No external model or texture assets. */
window.createNinjaRenderer=function(gl){
"use strict";
const PI=Math.PI,T=PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const rgb=h=>{let n=parseInt(h,16);return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255]};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,f)=>a.map(v=>v*f),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let n=Math.hypot(...a)||1;return mul(a,1/n)},lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aG;attribute float aB;attribute float aM;
uniform mat4 uVP;uniform mat4 uBone[16];varying vec3 vP;varying vec3 vN;varying vec3 vC;varying vec3 vLocal;varying float vG;varying float vM;
void main(){mat4 b=uBone[int(aB+0.5)];vec4 p=b*vec4(aP,1.0);vec3 x=b[0].xyz,y=b[1].xyz,z=b[2].xyz;vN=normalize(x*aN.x/max(dot(x,x),0.0001)+y*aN.y/max(dot(y,y),0.0001)+z*aN.z/max(dot(z,z),0.0001));vP=p.xyz;vC=aC;vLocal=aP;vG=aG;vM=aM;gl_Position=uVP*p;}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float;varying vec3 vP;varying vec3 vN;varying vec3 vC;varying vec3 vLocal;varying float vG;varying float vM;uniform vec3 uEye;uniform float uHit;uniform float uCharge;
void main(){vec3 n=normalize(vN);vec3 view=normalize(uEye-vP);vec3 key=normalize(vec3(-.47,.84,.41));vec3 fill=normalize(vec3(.72,.30,-.48));float d=max(dot(n,key),0.0);float f=max(dot(n,fill),0.0);float rim=pow(1.0-max(dot(n,view),0.0),2.1)*(.3+.7*f);float spec=pow(max(0.0,dot(n,normalize(key+view))),mix(12.0,52.0,vM))*vM;
float cloth=(sin(vLocal.x*330.0)*sin(vLocal.y*184.0)*sin(vLocal.z*210.0))*.025*(1.0-vM);
vec3 lit=vC*(.72+.58*d+.20*f+cloth)+vec3(.018,.028,.044)+vec3(.32,.47,.61)*rim*.35+vec3(.77,.88,1.)*spec*.49;
lit=mix(lit,vC,vG);lit=mix(lit,lit+vec3(.14,.53,.62)*rim,uCharge*.7);lit=mix(lit,vec3(.92,.81,.62),uHit*.38);float fog=smoothstep(23.,86.,length(vP-uEye));gl_FragColor=vec4(mix(lit,vec3(.105,.154,.245),fog),1.0);}`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
const A={p:gl.getAttribLocation(program,"aP"),n:gl.getAttribLocation(program,"aN"),c:gl.getAttribLocation(program,"aC"),g:gl.getAttribLocation(program,"aG"),b:gl.getAttribLocation(program,"aB"),m:gl.getAttribLocation(program,"aM")};
const U={vp:gl.getUniformLocation(program,"uVP"),eye:gl.getUniformLocation(program,"uEye"),bones:gl.getUniformLocation(program,"uBone[0]"),hit:gl.getUniformLocation(program,"uHit"),charge:gl.getUniformLocation(program,"uCharge")};
let verts=[],B=0,DETAIL=1;
function vert(p,n,c,g,m){verts.push(...p,...norm(n),...c,g,B,m)}
function tri(a,b,c,col,g=0,m=.1,n=null){const face=norm(cross(sub(b,a),sub(c,a)));vert(a,n?n[0]:face,col,g,m);vert(b,n?n[1]:face,col,g,m);vert(c,n?n[2]:face,col,g,m)}
function quad(a,b,c,d,col,g=0,m=.1){tri(a,b,c,col,g,m);tri(a,c,d,col,g,m)}
// A smooth, closed elliptical profile. Rings taper and bend to follow the anatomy.
function loft(profile,col,n=18,g=0,m=.1,cx=0,cz=0){
 n=Math.max(6,Math.round(n*DETAIL));
 const rings=profile.map((r,k)=>{const prev=profile[Math.max(0,k-1)],next=profile[Math.min(profile.length-1,k+1)],dy=Math.max(.0001,next[0]-prev[0]);return Array.from({length:n},(_,i)=>{const a=i*T/n,cs=Math.cos(a),sn=Math.sin(a),rx=Math.max(.0008,r[1]),rz=Math.max(.0008,r[2]),x=cx+(r[3]||0),z=cz+(r[4]||0);const drx=(next[1]-prev[1])/dy,drz=(next[2]-prev[2])/dy;let nn=norm([cs/rx,-(drx*cs*cs/rx+drz*sn*sn/rz),sn/rz]);return {p:[x+cs*rx,r[0],z+sn*rz],n:nn}})});
 for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const a=rings[k][i],b=rings[k][(i+1)%n],c=rings[k+1][(i+1)%n],d=rings[k+1][i];tri(a.p,d.p,c.p,col,g,m,[a.n,d.n,c.n]);tri(a.p,c.p,b.p,col,g,m,[a.n,c.n,b.n])}
 for(let k of [0,rings.length-1])for(let i=0;i<n;i++){let a=rings[k][i],b=rings[k][(i+1)%n],r=profile[k],p=[cx+(r[3]||0),r[0],cz+(r[4]||0)];let nn=[0,k?1:-1,0];tri(p,a.p,b.p,col,g,m,[nn,nn,nn]);}
}
function ell(x,y,z,rx,ry,rz,c,n=16,m=8,g=0,mat=.1){let span=Math.max(rx,ry,rz);if(span<.04){n=Math.min(n,8);m=Math.min(m,4)}else if(span<.10){n=Math.min(n,12);m=Math.min(m,6)}m=Math.max(3,Math.round(m*DETAIL));let profile=[];for(let i=0;i<=m;i++){let a=-PI/2+i*PI/m;profile.push([y+Math.sin(a)*ry,Math.max(.0008,Math.cos(a)*rx),Math.max(.0008,Math.cos(a)*rz)])}loft(profile,c,n,g,mat,x,z)}
function cuboid(x,y,z,w,h,d,c,g=0,m=.15){let p=[];for(let i of [-1,1])for(let j of [-1,1])for(let k of [-1,1])p.push([x+i*w/2,y+j*h/2,z+k*d/2]);for(let f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>p[i]),c,g,m)}
function beam(a,b,w,d,col,m=.15,g=0,ref=[0,0,1]){let y=norm(sub(b,a)),z=norm(sub(ref,mul(y,dot(ref,y))));if(Math.hypot(...z)<.2)z=norm(cross([1,0,0],y));let x=norm(cross(y,z)),p=[];for(let q of [a,b])for(let ix of [-1,1])for(let iz of [-1,1])p.push(add(q,add(mul(x,ix*w/2),mul(z,iz*d/2))));for(let f of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])quad(...f.map(i=>p[i]),col,g,m)}
function band(y,rx,rz,h,c,mat=.12,cz=0){loft([[y-h/2,rx*.97,rz*.97,0,cz],[y-h*.29,rx,rz,0,cz],[y+h*.29,rx,rz,0,cz],[y+h/2,rx*.97,rz*.97,0,cz]],c,18,0,mat)}
function line(a,b,w,c,mat=.12){beam(a,b,w,w,c,mat)}
function angledPlate(x,y,z,w,h,d,c,mat=.45){ell(x,y,z,w*.5,h*.5,d*.5,c,10,4,0,mat)}
function seam(a,b,c,w=.012){beam(a,b,w,.016,c,.10)}
const colors={
 player:{base:"263746",cloth:"394d5c",mid:"465d6b",dark:"141d28",edge:"5c7a82",wrap:"344650",band:"294756",accent:"70d8d7",metal:"7d9aa4",plate:"304654",hood:"26343e"},
 enemy:{base:"592e37",cloth:"71424a",mid:"89545a",dark:"221f29",edge:"ad6969",wrap:"5c3942",band:"7f303b",accent:"e29082",metal:"a17f78",plate:"613941",hood:"483039"},
 boss:{base:"3f384e",cloth:"514862",mid:"655973",dark:"201c2a",edge:"b48e53",wrap:"493b50",band:"5b4262",accent:"e1ad69",metal:"c59d58",plate:"55425e",hood:"302b40"}
};
function model(kind,pose){
 verts=[];DETAIL=kind==="enemy"?.67:kind==="boss"?.83:1;const p=Object.fromEntries(Object.entries(colors[kind]).map(([k,v])=>[k,rgb(v)]));const skin=rgb("bb987a"),skinLight=rgb("d5af8a"),skinShade=rgb("9e7b63"),black=rgb("10181f"),silver=rgb("d7e5e6"),steel=rgb("819eaa"),bronze=rgb("aa8559"),light=rgb("e5e8df");
 // Torso: a tailored layered gi, padded vest, crossed lapels and thick waist sash.
 B=0;
 loft([[.80,.176,.132],[.87,.211,.15],[1.00,.223,.157],[1.13,.245,.174],[1.31,.278,.183],[1.46,.291,.158],[1.55,.225,.131]],p.base,24,0,.05);
 loft([[.91,.218,.158],[1.02,.231,.167],[1.16,.263,.184],[1.31,.288,.188],[1.45,.29,.168],[1.51,.224,.14]],p.cloth,24,0,.08);
 // Angular padded front panels follow the chest's curved surface.
 for(let sign of [-1,1]){
  const chest=[[sign*.02,1.34,.193],[sign*.245,1.39,.139],[sign*.225,1.13,.150],[sign*.055,1.04,.189]];
  quad(...chest,p.plate,0,.22);
  seam([sign*.245,1.39,.149],[sign*.225,1.13,.160],p.edge,.018);
  for(let j=0;j<3;j++){let y=1.12+j*.069;seam([sign*.05,y,.194],[sign*.219,y+.04,.165],p.mid,.011)}
  // Folded jacket flaps hang over the hips, with raised stitched edges.
  let a=[sign*.04,.91,.176],b=[sign*.207,.91,.111],c=[sign*.241,.69,.13],d=[sign*.054,.72,.179];quad(a,b,c,d,p.base,0,.08);seam(b,c,p.edge,.013);seam(c,d,p.dark,.016);
  // Back split seam and raised shoulder guard.
  seam([sign*.04,1.48,-.158],[sign*.18,.96,-.153],p.mid,.014);
  ell(sign*.275,1.435,.003,.120,.101,.143,p.base,18,7,0,.06);
  if(kind==="boss"){ell(sign*.292,1.465,.007,.146,.071,.159,p.plate,18,6,0,.34);ell(sign*.302,1.416,.02,.153,.039,.150,p.metal,16,4,0,.64)}
  else{ell(sign*.277,1.469,.015,.122,.058,.140,p.cloth,18,6,0,.08);seam([sign*.252,1.496,.112],[sign*.349,1.45,.092],p.mid,.010);}
  for(let z of [-.06,.075])ell(sign*.342,1.448,z,.013,.012,.012,p.metal,8,4,0,.55);
 }
 // Continuous overlapping lapels following the curved chest. Unlike box straps,
 // each edge lies against the clothing surface and bends across the folds.
 function lapel(path,w,c,edgeColor,depth){
   const surface=(x,y)=>.203-.040*Math.pow(Math.abs(x)/.245,1.5)-Math.max(0,y-1.39)*.12+depth;
   for(let j=0;j<path.length-1;j++){
     const a=path[j],b=path[j+1],dir=norm([b[0]-a[0],b[1]-a[1],0]),side=[-dir[1]*w/2,dir[0]*w/2],pt=(p,k)=>{const x=p[0]+side[0]*k,y=p[1]+side[1]*k;return [x,y,surface(x,y)]};
     let a0=pt(a,-1),a1=pt(a,1),b0=pt(b,-1),b1=pt(b,1);quad(a0,b0,b1,a1,c,0,.09);seam(a1,b1,edgeColor,.008);
   }
 }
 lapel([[-.174,1.50],[-.08,1.39],[.025,1.24],[.17,1.02]],.068,p.dark,p.cloth,.015);
 lapel([[.166,1.50],[.075,1.39],[-.075,1.225]],.067,p.cloth,p.mid,.022);
 // Waist binding, belt fastening and a pair of small pouches.
 band(.914,.234,.178,.105,p.dark,.16);band(.956,.237,.18,.033,p.wrap,.11);band(.888,.23,.174,.026,p.mid,.08);
 angledPlate(.012,.923,.193,.124,.053,.031,p.metal,.57);angledPlate(.012,.923,.209,.069,.024,.011,p.accent,.34);
 for(let side of [-1,1]){
   ell(side*.224,.867,-.04,.061,.103,.107,p.dark,12,6,0,.18);
   ell(side*.23,.902,.015,.066,.023,.077,p.cloth,12,5,0,.16);
   ell(side*.244,.861,.038,.019,.018,.020,p.metal,8,4,0,.65);
 }
 // Spine armour and diagonal empty sword scabbard.
 for(let j=0;j<3;j++)ell(0,1.10+j*.119,-.172,.126,.072,.045,p.plate,12,5,0,.26);
 beam([-.29,.91,-.201],[.34,1.57,-.226],.094,.093,p.dark,.4);
 beam([-.31,.90,-.235],[.36,1.59,-.253],.049,.030,p.mid,.40);
 for(let t of [.12,.75,.92]){let v=lerp([-.31,.90,-.235],[.36,1.59,-.253],t);ell(...v,.055,.031,.047,p.metal,10,4,0,.65)}
 // Player's belt carries two compact smoke bombs and a steel throwing-star rack.
 if(kind==="player"){
  for(let j=0;j<2;j++){let x=-.185+j*.105,y=.88,z=-.20;ell(x,y,z,.058,.066,.060,p.dark,12,6,0,.22);ell(x,y+.047,z,.024,.018,.025,bronze,10,4,0,.66);beam([x-.045,y-.004,z-.034],[x+.045,y-.004,z-.034],.013,.024,p.edge,.32)}
  for(let j=0;j<2;j++){const x=.16+j*.045,y=.88,z=-.255;for(let k=0;k<4;k++){let a=k*T/4,fx=Math.cos(a),fy=Math.sin(a),sx=-fy,sy=fx;tri([x+sx*.025,y+sy*.025,z],[x+fx*.072,y+fy*.072,z],[x-sx*.025,y-sy*.025,z],silver,0,.85)}ell(x,y,z,.024,.024,.012,steel,8,4,0,.75)}
 }
 // Neck guard / scarf.
 loft([[1.47,.113,.124],[1.50,.138,.132],[1.56,.126,.119],[1.6,.101,.101]],p.dark,18,0,.08);band(1.52,.143,.134,.072,p.wrap,.10);
 // Head: smaller human proportions, fitted hood, chiselled brow and covered nose/mouth.
 B=1;
 loft([[.012,.088,.092],[.054,.120,.125],[.097,.145,.15],[.17,.161,.164],[.25,.164,.162],[.32,.151,.149],[.37,.118,.116],[.401,.055,.055],[.408,.006,.006]],p.hood,28,0,.08);
 // Eye opening is a shallow horizontal slit framed by folded fabric.
 ell(0,.247,.135,.139,.049,.040,p.dark,24,8,0,.06);
 ell(0,.247,.153,.125,.037,.031,skinShade,24,8,0,.06);
 ell(0,.250,.165,.116,.030,.025,skin,22,8,0,.06);
 for(let side of [-1,1]){
   ell(side*.056,.251,.189,.038,.0105,.008,black,14,6,0,.06);
   ell(side*.056,.251,.196,.029,.0065,.0055,light,14,5,0,.09);
   ell(side*.055,.251,.201,.0105,.0075,.0038,rgb("4e584d"),10,5,0,.14);
   ell(side*.055,.251,.204,.0058,.006,.0029,black,9,4,0,.05);
   ell(side*.051,.254,.206,.0024,.0024,.0025,light,8,3,.28,.09);
   // Narrow angled brow casts a shadow over the eyes.
   beam([side*.018,.263,.195],[side*.090,.272,.179],.013,.010,p.dark,.06);
 }
 // Fitted, continuous lower mask and shallow diagonal fabric creases.
 loft([[.035,.103,.113,0,.007],[.075,.134,.135,0,.010],[.125,.153,.155,0,.012],[.184,.161,.163,0,.012],[.214,.158,.162,0,.005],[.224,.133,.152,0,.005]],p.dark,26,0,.06);
 for(let i=0;i<3;i++){let y=.11+i*.032;beam([-.094,y,.143],[.021,y+.009,.173],.0055,.007,p.base,.07);beam([.021,y+.009,.173],[.096,y+.004,.145],.0055,.007,p.base,.07);}
 // A fabric forehead band with a quiet, engraved original badge.
 band(.299,.164,.167,.037,p.band,.08);
 ell(0,.299,.164,.083,.024,.012,p.metal,18,6,0,.60);
 beam([-.025,.302,.176],[.027,.302,.176],.014,.006,p.dark,.25);beam([-.010,.308,.177],[.013,.291,.177],.007,.006,p.accent,.32);
 for(let s of [-1,1])ell(s*.065,.300,.172,.006,.006,.004,bronze,8,4,0,.53);
 seam([-.04,.394,-.025],[-.04,.329,-.134],p.mid,.009);
 if(kind==="boss"){
   // Original ceremonial lamellar helmet with a ridged crown and brass temples.
   loft([[.29,.17,.17],[.345,.175,.173],[.394,.136,.133],[.43,.091,.087],[.44,.01,.01]],p.plate,24,0,.38);
   band(.325,.182,.176,.035,p.metal,.72);
   for(let side of [-1,1]){ell(side*.161,.246,-.008,.038,.075,.10,p.plate,12,6,0,.32);seam([side*.14,.33,.068],[side*.17,.23,.07],p.metal,.024)}
   angledPlate(0,.40,.125,.077,.098,.042,p.metal,.8);
 }
 // Upper arms and forearms. Profiles give them organic taper, and armour wraps
 // are individual rings rather than painted-on blocks.
 for(let side of [1,-1]){
   B=side>0?2:5;
   loft([[-.06,.102,.117],[.10,.117,.128],[.28,.113,.126],[.48,.101,.108],[.76,.084,.088],[1.04,.079,.081]],p.base,18,0,.06);
   loft([[.09,.129,.14],[.17,.135,.147],[.34,.128,.136],[.49,.105,.117]],p.plate,18,0,.22);
   band(.43,.113,.12,.055,p.mid,.12);
   B=side>0?3:6;
   loft([[-.06,.082,.083],[.17,.092,.092],[.44,.079,.082],[.72,.065,.072],[1.025,.056,.057]],p.cloth,18,0,.07);
   loft([[.15,.096,.097],[.19,.101,.105],[.62,.076,.08],[.70,.071,.074]],p.dark,18,0,.13);
   for(let j=0;j<5;j++){let t=.3+j*.12,rr=mix(.097,.062,j/5);band(t,rr,rr*.98,.047,p.wrap,.1);}
   // Raised wrist binding and forearm brace.
   band(.91,.066,.068,.10,p.mid,.15);
   ell(0,.43,.082,.064,.25,.019,p.plate,12,7,0,.28);
   ell(0,.20,.097,.015,.025,.010,p.metal,8,4,0,.65);ell(0,.64,.077,.014,.021,.009,p.metal,8,4,0,.65);
   B=side>0?4:7;
   // Gloved palm, individual knuckles and articulated exposed fingertips.
   loft([[0,.055,.05],[.045,.074,.052],[.113,.072,.047],[.14,.06,.037]],p.dark,16,0,.08);
   ell(0,.087,.04,.058,.057,.011,p.wrap,12,6,0,.1);
   for(let j=0;j<4;j++){
     let xx=(j-1.5)*.035;
     if(pose===0){ell(xx,.118,.041,.019,.032,.024,p.dark,10,5,0,.09);ell(xx,.134,.064,.016,.015,.010,skin,9,4,0,.06);}
     else{
       let extended=pose===1||j<2,ln=extended?.105-j*.009:.035;
       ell(xx,.143,.020,.015,.025,.018,p.wrap,10,5,0,.1);
       ell(xx,.158+ln*.35,.018,.014,ln*.48,.014,skin,10,6,0,.10);
       if(extended)ell(xx,.16+ln*.77,.015,.012,ln*.31,.012,skinLight,10,5,0,.09);
     }
   }
   ell(-side*.062,.068,.035,.023,.042,.026,p.dark,12,6,0,.1);
   ell(-side*.070,.09,.054,.017,.027,.019,skin,10,5,0,.1);
 }
 // Full anatomical legs: gently tapered cloth trousers, tucked gaiters, tabi boots.
 for(let side of [1,-1]){
   B=side>0?8:11;
   loft([[-.06,.131,.135],[.13,.139,.146],[.34,.125,.137],[.59,.112,.122],[.84,.092,.100],[1.05,.086,.088]],p.base,20,0,.06);
   for(let k=0;k<3;k++){let t=.35+k*.13,r=mix(.126,.097,k/3);band(t,r,r*1.02,.019,p.cloth,.08)}
   // Kneepad.
   ell(0,.92,.067,.078,.105,.026,p.wrap,16,7,0,.09);
   ell(0,.923,.085,.064,.064,.017,p.plate,14,6,0,.22);
   B=side>0?9:12;
   loft([[-.07,.085,.087],[.19,.093,.088],[.4,.083,.086],[.65,.065,.071],[.85,.052,.060],[1.03,.052,.056]],p.dark,20,0,.06);
   for(let j=0;j<7;j++){let t=.21+j*.103,r=mix(.093,.054,j/6);band(t,r,r*1.04,.079,j%2?p.wrap:p.cloth,.06)}
   ell(0,.36,.077,.058,.26,.024,p.plate,14,7,0,.17);
   B=side>0?10:13;
   // Formed leather ankle boot, elongated toe, sole and split-toe seam.
   ell(0,.056,.045,.077,.073,.145,p.dark,20,8,0,.10);
   ell(0,.11,-.035,.063,.092,.074,p.dark,16,7,0,.08);
   ell(0,.018,.059,.082,.025,.153,black,18,5,0,.17);
   ell(0,.048,.115,.075,.043,.075,p.base,16,6,0,.13);
   beam([0,.073,.13],[0,.055,.189],.010,.011,black,.07);
   for(let j=0;j<3;j++)beam([-.047,.102+j*.012,.026+j*.022],[.047,.102+j*.012,.026+j*.022],.014,.014,p.wrap,.08);
 }
 // Hand-forged curved blade, wrap handle and elliptical tsuba, attached to independent grip.
 B=14;
 loft([[-.15,.027,.026],[-.13,.034,.033],[.10,.034,.033],[.125,.03,.03]],p.dark,12,0,.2);
 for(let i=0;i<7;i++)band(-.126+i*.037,.036,.035,.014,i%2?p.wrap:p.metal,.30);
 ell(0,-.156,0,.039,.025,.039,p.metal,14,5,0,.67);
 ell(0,.13,0,.100,.023,.070,p.metal,22,6,0,.75);
 ell(0,.155,0,.064,.018,.05,bronze,16,5,0,.67);
 const blade=[];for(let i=0;i<=16;i++){let t=i/16,y=.17+t*1.16,x=.13*t*t,w=.050*(1-.22*t);if(i===16)w=.0009;blade.push({edge:[x+w,y,0],ridge:[x-w*.14,y,.013*(1-t*.36)],back:[x-w,y,0],low:[x-w*.14,y,-.013*(1-t*.36)]})}
 for(let i=0;i<blade.length-1;i++){let a=blade[i],b=blade[i+1];quad(a.edge,b.edge,b.ridge,a.ridge,silver,0,.96);quad(a.ridge,b.ridge,b.back,a.back,steel,0,.93);quad(a.back,b.back,b.low,a.low,steel,0,.92);quad(a.low,b.low,b.edge,a.edge,silver,0,.9);}
 // Two fabric ties trail from the rear headband (moving ribbon joint).
 B=15;
 for(let j=0;j<2;j++){let x=j?.06:-.06;const a=[x,0,0],b=[x-.06,.19,.01],c=[x+.035,.19,-.01],d=[x+.025,0,0],e=[x-.08,.33,.035],f=[x+.008,.34,.035];quad(a,b,c,d,p.band,0,.08);quad(b,e,f,c,p.cloth,0,.08);seam(a,b,p.edge,.009);seam(b,e,p.edge,.009)}
 // Boss-only ornamental breastplate emblem on root, not a borrowed character design.
 if(kind==="boss"){B=0;ell(0,1.30,.207,.091,.101,.026,p.metal,16,7,0,.7);ell(0,1.30,.230,.056,.064,.018,p.plate,14,6,0,.32);angledPlate(0,1.30,.246,.036,.043,.012,p.accent,.6)}
 const unique=[],indices=[],seen=new Map();for(let j=0;j<verts.length;j+=12){const record=verts.slice(j,j+12),key=record.map(n=>Math.round(n*100000)).join(",");let at=seen.get(key);if(at===undefined){at=unique.length/12;seen.set(key,at);unique.push(...record)}indices.push(at)}
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(unique),gl.STATIC_DRAW);
 const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);const type=unique.length/12>65535?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;
 if(type===gl.UNSIGNED_INT&&!gl.getExtension("OES_element_index_uint")){const fallback=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fallback);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);return {buf:fallback,count:verts.length/12}}
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,type===gl.UNSIGNED_INT?new Uint32Array(indices):new Uint16Array(indices),gl.STATIC_DRAW);return {buf,index,type,count:indices.length};
}
const mesh={player:[model("player",0),model("player",1),model("player",2),model("player",3)],enemy:[model("enemy",0)],boss:[model("boss",0)]};
function mat(pos,x,y,z){return [x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,pos[0],pos[1],pos[2],1]}
function mm(a,b){let r=[];for(let k=0;k<4;k++)for(let j=0;j<4;j++)r.push(a[j]*b[k*4]+a[j+4]*b[k*4+1]+a[j+8]*b[k*4+2]+a[j+12]*b[k*4+3]);return r}
const identity=(p=[0,0,0])=>mat(p,[1,0,0],[0,1,0],[0,0,1]);
function turn(p,yaw,scale=1,tilt=0){let c=Math.cos(yaw),s=Math.sin(yaw),cx=Math.cos(tilt),sx=Math.sin(tilt);return mat(p,[c*scale,0,-s*scale],[s*sx*scale,cx*scale,c*sx*scale],[s*cx*scale,-sx*scale,c*cx*scale])}
function orient(p,dir,length=1,ref=[0,0,1]){const y=norm(dir);let z=norm(sub(ref,mul(y,dot(ref,y))));if(Math.hypot(...z)<.1)z=norm(cross([1,0,0],y));const x=norm(cross(y,z));return mat(p,x,mul(y,length),z)}
function segment(a,b){let dir=sub(b,a);return orient(a,dir,Math.max(.01,Math.hypot(...dir)))}
function rig(e,isPlayer,menu,eye,now){
 const casting=isPlayer&&!menu&&e.cast>0,bolting=isPlayer&&!menu&&e.jutsu>0,attack=e.attack||0,walk=clamp(e.move||0,0,1.4),step=e.step||0;
 let a=e.a,scale=e.boss?1.52:menu&&isPlayer?1.98:1.05;
 let motion=walk>.12?Math.min(1,walk):0,bodyBob=motion*Math.abs(Math.sin(step))*.035,lean=bolting?.30:motion*.065;
 let root=turn([e.x,.07+bodyBob,e.z],a,scale,lean);
 let bones=new Array(16);bones[0]=root;
 // Local joint positions. Motion is anatomically continuous and interpolated.
 const attackPhase=clamp(1-attack/(isPlayer?.34:(e.boss?.68:.48)),0,1),strike=attack>0&&!casting&&!bolting;
 const swing=strike?-1.4+3.3*attackPhase:0;
 let armR=[.30,1.45,0],armL=[-.30,1.45,0];
 let re=[.35,1.13,-Math.sin(step)*.15*motion],le=[-.36,1.13,Math.sin(step)*.14*motion],
     rh=[.35,.88,.11-Math.sin(step)*.22*motion],lh=[-.35,.88,.09+Math.sin(step)*.23*motion];
 let handRDir=norm(sub(rh,re)),handLDir=norm(sub(lh,le)),swordDir=isPlayer?[.78,.18,.60]:[.40,.40,.82],pose=0;
 if(strike){
   let r=Math.sin(swing),c=Math.cos(swing);re=[.30+r*.26,1.32,.24+c*.22];rh=[r*.71,1.18+Math.sin(PI*attackPhase)*.25,.27+c*.62];le=[-.36,1.16,.14];lh=[-.47,1.00,.12];handRDir=norm([r,.07,c]);handLDir=norm(sub(lh,le));swordDir=norm([r,.13,c]);
 }else if(casting){
  const f=clamp(1-e.cast/1.14,0,1),st=f*3,idx=Math.min(2,Math.floor(st));pose=idx+1;
  const frames=[
   {r:[.067,1.39,.355],l:[-.067,1.39,.355],re:[.32,1.16,.28],le:[-.32,1.16,.28],rd:[-.08,1,.06],ld:[.08,1,.06]},
   {r:[-.069,1.48,.342],l:[.07,1.40,.40],re:[.28,1.19,.34],le:[-.29,1.18,.33],rd:[-.66,.72,.02],ld:[.64,.75,.05]},
   {r:[.052,1.48,.38],l:[-.041,1.43,.419],re:[.29,1.22,.33],le:[-.30,1.21,.35],rd:[-.07,1,.03],ld:[.11,1,.02]}];
  const from=frames[Math.max(0,idx-1)],to=frames[idx],u=clamp((st-idx)*3.8,0,1),t=u*u*(3-2*u);rh=lerp(from.r,to.r,t);lh=lerp(from.l,to.l,t);re=lerp(from.re,to.re,t);le=lerp(from.le,to.le,t);handRDir=norm(lerp(from.rd,to.rd,t));handLDir=norm(lerp(from.ld,to.ld,t));
 }else if(bolting){
   re=[.36,1.26,.26];rh=[.26,1.18,.66];le=[-.40,1.14,-.35];lh=[-.47,.95,-.55];handRDir=norm([.02,.04,1]);handLDir=norm(sub(lh,le));
 }else if(isPlayer&&!menu&&e.throwAnim>0){const phase=clamp(1-e.throwAnim/.36,0,1),reach=Math.sin(Math.PI*phase)*.55;le=[-.42,1.24,.10+reach*.35];lh=[-.39,1.30,.14+reach];handLDir=norm([-.12,.12,1]);rh=[.42,.95,.03];handRDir=norm(sub(rh,re));swordDir=norm([.80,.13,.58]);
 }else if(menu){re=[.38,1.14,.06];rh=[.49,.99,.19];le=[-.36,1.15,.06];lh=[-.24,.94,.18];handRDir=norm([.70,.65,.31]);handLDir=norm([.65,-.30,.35]);swordDir=norm([.68,.71,.21]);}
 const attach=(i,m)=>bones[i]=mm(root,m);
 attach(1,turn([0,1.57,0],menu?.03:Math.sin(step*.4)*motion*.022,1,-lean*.5));
 attach(2,segment(armR,re));attach(3,segment(re,rh));attach(4,orient(rh,handRDir));
 attach(5,segment(armL,le));attach(6,segment(le,lh));attach(7,orient(lh,handLDir));
 for(let side of [1,-1]){
  let k=side>0?8:11,phase=step+(side>0?0:PI),s=Math.sin(phase),swingZ=s*.36*motion,footUp=Math.max(0,Math.cos(phase))*.105*motion;
  let hip=[side*.115,.855,0],knee=[side*.135,.463,.085+swingZ*.62],ankle=[side*.139,.095+footUp,swingZ];
  if(menu){knee=[side*.15,.46,side===1?.12:-.055];ankle=[side*.20,.095,side===1?.18:-.09]}
  if(strike){let forward=side===1?.27:-.16;knee=[side*.14,.43,.09+forward*.5];ankle=[side*.17,.105,forward]}
  if(bolting){knee=[side*.13,.49,side>0?.24:-.29];ankle=[side*.14,.14,side>0?.39:-.40]}
  attach(k,segment(hip,knee));attach(k+1,segment(knee,ankle));attach(k+2,turn([ankle[0],ankle[1]-.095,ankle[2]],side*.02,1,footUp*.6));
 }
 // Sword is held through normal play, but moves out of the visible rig while
 // forming seals or executing the lightning-powered hand attack.
 if(casting||bolting)bones[14]=identity([0,-50,0]);
 else{let grip=add(rh,mul(handRDir,.09));attach(14,orient(grip,swordDir))}
 let headPos=[0,1.873,-.150],tail=norm([Math.sin(now*.006+e.x)*.20,-.38,-.90-motion*.3]);attach(15,orient(headPos,tail));
 const out=new Float32Array(16*16);for(let i=0;i<16;i++)out.set(bones[i],i*16);
 return {bones:out,pose,casting,bolting}
}
function bindMesh(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);for(const [loc,n,offset] of [[A.p,3,0],[A.n,3,12],[A.c,3,24],[A.g,1,36],[A.b,1,40],[A.m,1,44]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,48,offset)}}
return {
 draw(actors,vp,eye,now){gl.useProgram(program);gl.uniformMatrix4fv(U.vp,false,new Float32Array(vp));gl.uniform3fv(U.eye,eye);
   for(const {e,isPlayer,menu} of actors){
    let kind=isPlayer?"player":e.boss?"boss":"enemy",r=rig(e,isPlayer,menu,eye,now);let m=mesh[kind][r.pose]||mesh[kind][0];
    bindMesh(m);gl.uniformMatrix4fv(U.bones,false,r.bones);gl.uniform1f(U.hit,clamp((e.hit||0)*4,0,1));gl.uniform1f(U.charge,r.casting?.7:r.bolting?1:0);if(m.index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.index);gl.drawElements(gl.TRIANGLES,m.count,m.type,0)}else gl.drawArrays(gl.TRIANGLES,0,m.count);
   }
 }
};
};
