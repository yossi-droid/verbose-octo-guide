"use strict";
(() => {
const $=id=>document.getElementById(id);
const canvas=$("game"), gl=canvas.getContext("webgl",{antialias:true,alpha:false,powerPreference:"high-performance"});
if(!gl){ $("error").textContent="This game needs WebGL. Enable hardware acceleration or try a different browser."; $("error").classList.remove("hidden");return;}
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;attribute float aGlow;uniform mat4 uVP;uniform vec3 uCam;varying vec3 vColor;varying float vFog;void main(){vec3 n=normalize(aNormal);float d=max(0.0,dot(n,normalize(vec3(-0.48,0.85,0.35))));float bounce=max(0.0,dot(n,normalize(vec3(0.46,0.32,-0.45))));vec3 lit=aColor*(0.56+0.48*d+0.12*bounce)+vec3(0.015,0.027,0.055);vColor=mix(lit,aColor,aGlow);vFog=smoothstep(23.0,86.0,length(aPos-uCam));gl_Position=uVP*vec4(aPos,1.0);}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vColor;varying float vFog;void main(){gl_FragColor=vec4(mix(vColor,vec3(0.105,0.154,0.245),vFog),1.0);}`));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const attr={p:gl.getAttribLocation(prog,"aPos"),n:gl.getAttribLocation(prog,"aNormal"),c:gl.getAttribLocation(prog,"aColor"),g:gl.getAttribLocation(prog,"aGlow")},unif={vp:gl.getUniformLocation(prog,"uVP"),cam:gl.getUniformLocation(prog,"uCam")};
gl.clearColor(.105,.154,.245,1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
const rgb=h=>{let n=parseInt(h.replace("#",""),16);return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255]};
const palette={stone:rgb("485766"),stone2:rgb("414e60"),trim:rgb("85909a"),wood:rgb("643b3d"),beam:rgb("a95c56"),roof:rgb("202e46"),roofTrim:rgb("385368"),gold:rgb("dca151"),dark:rgb("182333"),ground:rgb("3c4b58"),grass:rgb("263b40"),leaf:rgb("233f46"),leaf2:rgb("39565b"),light:rgb("ffce7b"),cyan:rgb("73f6f0"),red:rgb("ff7173"),white:rgb("c4dbe2")};
let data=[],staticBuf=gl.createBuffer(),dynamicBuf=gl.createBuffer(),staticCount=0;
function v(x,y,z,n,c,g=0){data.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],g)}
function tri(a,b,c,col,glow=0){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;for(let i=0;i<3;i++)n[i]/=l;v(...a,n,col,glow);v(...b,n,col,glow);v(...c,n,col,glow)}
function quad(a,b,c,d,col,g=0){tri(a,b,c,col,g);tri(a,c,d,col,g)}
function transform(x,y,z,ang,p){let s=Math.sin(ang),c=Math.cos(ang);return [x+p[0]*c+p[2]*s,y+p[1],z-p[0]*s+p[2]*c]}
function box(x,y,z,w,h,d,col,ang=0,g=0,rx=0,rz=0){let sx=Math.sin(rx),cx=Math.cos(rx),sz=Math.sin(rz),cz=Math.cos(rz);const pts=[];for(const p of [[-1,-1,-1],[-1,-1,1],[-1,1,-1],[-1,1,1],[1,-1,-1],[1,-1,1],[1,1,-1],[1,1,1]]){let a=p[0]*w/2,b=p[1]*h/2,c=p[2]*d/2;let q=b*cx-c*sx,r=b*sx+c*cx;pts.push(transform(x,y,z,ang,[a*cz-q*sz,a*sz+q*cz,r]))}for(let f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(...f.map(i=>pts[i]),col,g)}
function cylinder(x,y,z,r1,r2,h,col,n=12,g=0,ang=0){const top=y+h/2,bot=y-h/2;for(let i=0;i<n;i++){let a=i*TAU/n+ang,b=(i+1)*TAU/n+ang;let A=[x+Math.sin(a)*r1,bot,z+Math.cos(a)*r1],B=[x+Math.sin(b)*r1,bot,z+Math.cos(b)*r1],C=[x+Math.sin(b)*r2,top,z+Math.cos(b)*r2],D=[x+Math.sin(a)*r2,top,z+Math.cos(a)*r2];quad(A,B,C,D,col,g);if(r2>0)tri([x,top,z],D,C,col,g);if(r1>0)tri([x,bot,z],B,A,col,g)}}
function frustum(x,y,z,bw,bd,tw,td,h,col){let lo=y,hi=y+h;let a=[x-bw/2,lo,z-bd/2],b=[x+bw/2,lo,z-bd/2],c=[x+bw/2,lo,z+bd/2],d=[x-bw/2,lo,z+bd/2],e=[x-tw/2,hi,z-td/2],f=[x+tw/2,hi,z-td/2],g=[x+tw/2,hi,z+td/2],j=[x-tw/2,hi,z+td/2];quad(a,e,f,b,col);quad(d,c,g,j,col);quad(a,d,j,e,col);quad(b,f,g,c,col);quad(e,j,g,f,col)}
function ball(x,y,z,rx,ry,rz,c,n=10,m=5,g=0){for(let i=0;i<m;i++){let a=-PI/2+i*PI/m,b=-PI/2+(i+1)*PI/m;for(let j=0;j<n;j++){let u=j*TAU/n,vv=(j+1)*TAU/n;const p=(f,t)=>[x+Math.cos(f)*Math.sin(t)*rx,y+Math.sin(f)*ry,z+Math.cos(f)*Math.cos(t)*rz];quad(p(a,u),p(a,vv),p(b,vv),p(b,u),c,g)}}}
function ring(x,y,z,r,w,col,a0=0,a1=TAU,steps=32,g=1){for(let i=0;i<steps;i++){let a=mix(a0,a1,i/steps),b=mix(a0,a1,(i+1)/steps);const p=(s,rr)=>[x+Math.sin(s)*rr,y,z+Math.cos(s)*rr];quad(p(a,r-w/2),p(b,r-w/2),p(b,r+w/2),p(a,r+w/2),col,g)}}
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
const random=rng(2046);
function lantern(x,y,z){box(x,y,z,.45,.74,.45,palette.light,0,.95);box(x,y-.45,z,.64,.12,.64,palette.wood);frustum(x,y+.38,z,.78,.78,.34,.34,.32,palette.roof);box(x,y+.7,z,.12,.2,.12,palette.gold);for(let dx of [-.24,.24])for(let dz of [-.24,.24])box(x+dx,y,z+dz,.075,.78,.075,palette.beam)}
function post(x,z,h=2.4){box(x,.2,z,.85,.4,.85,palette.stone2);box(x,h/2+.2,z,.3,h,.3,palette.wood);box(x,h+.2,z,.73,.15,.73,palette.beam);lantern(x,h+.79,z)}
function roof(x,y,z,w,d,h){box(x,y+.05,z,w,.16,d,palette.roofTrim);frustum(x,y+.12,z,w,d,w*.78,d*.63,h*.42,palette.roof);frustum(x,y+.12+h*.42,z,w*.78,d*.63,w*.42,d*.12,h*.58,palette.roof);box(x,y+.12+h,z,w*.48,.16,.24,palette.roofTrim);for(let f=-1;f<=1;f+=2){for(let k=-4;k<=4;k++){let px=x+k*w/11;box(px,y+.01,z+f*d*.485,.105,.2,.25,palette.trim);}}}
function tower(x,z,levels=3){box(x,.31,z,7.5,.62,6.8,palette.stone2);box(x,.72,z,6.7,.21,6.1,palette.trim);for(let level=0;level<levels;level++){let w=6.2-level*1.4,d=5.6-level*1.15,y=.87+level*2.45;box(x,y+.8,z,w,1.6,d,palette.wood);for(let t=-1;t<=1;t++){box(x+t*w*.29,y+.85,z+d*.505,.24,1.8,.22,palette.beam);box(x+t*w*.25,y+.9,z+d*.515+t*.001,w*.19,.85,.045,palette.light,0,.62);for(let j=-1;j<=1;j++)box(x+t*w*.25+j*.17,y+.9,z+d*.54,.055,.88,.07,palette.wood);}
roof(x,y+1.68,z,w+1.7,d+1.65,.83)}box(x,.97,z+3.5,2.5,.35,1.2,palette.stone);for(let i=0;i<3;i++)box(x,.12+i*.16,z+4.32-i*.35,2.5,.3,1.0,palette.stone2);box(x,1.43,z+2.84,1.25,1.23,.05,palette.dark);box(x,.6+levels*2.45+.8,z,.13,1.2,.13,palette.gold);ball(x,.6+levels*2.45+.5,z,.18,.18,.18,palette.gold,8,4)}
function pine(x,z,s=1){let trunk=rgb("4b454c");cylinder(x,s*1.8,z,.18*s,.10*s,3.6*s,trunk,8);for(let i=0;i<4;i++){const h=(1.8+i*.72)*s,r=(1.6-i*.29)*s;cylinder(x,h,z,r,.06,1.7*s,i%2?palette.leaf2:palette.leaf,9,0,random()*PI)}}
function buildScene(){
 box(0,-.36,0,136,.62,136,palette.grass);
 // Stone plaza with individually shaded tiles.
 box(0,-.065,0,33,.14,33,palette.dark);
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){let c=rgb(["45535e","505e68","485761","455460","4d5a65","53616b"][Math.floor(random()*6)]);box(i*1.9,.015,j*1.9,1.86,.08,1.86,c)}
 // Inlay and paving.
 ring(0,.064,0,8.55,.075,palette.trim,0,TAU,96,.25);ring(0,.065,0,8.18,.045,palette.trim,0,TAU,96,.12);ring(0,.067,0,2.35,.09,palette.gold,0,TAU,64,.22);
 for(let i=0;i<8;i++){let a=i*TAU/8;box(Math.sin(a)*1.65,.068,Math.cos(a)*1.65,.07,.012,1.12,palette.gold,a,.25)}
 // Low perimeter walls, railings and entrance.
 for(let side of [-1,1]){box(side*16.7,.35,0,.65,.7,34,palette.stone2);box(side*16.7,.77,0,.85,.15,34,palette.trim);for(let j=-3;j<=3;j++)post(side*17.15,j*4.7,1.65)}
 for(let x of [-11.3,11.3]){box(x,.38,16.7,11.7,.76,.66,palette.stone2);box(x,.82,16.7,11.7,.16,.8,palette.trim)}
 box(0,.35,-16.7,34,.7,.65,palette.stone2);box(0,.78,-16.7,34,.15,.86,palette.trim);
 for(let x of [-13,-7,7,13])post(x,-17.1,1.65);
 // Ceremony gate.
 for(let x of [-3.1,3.1]){box(x,1.95,-16.2,.52,3.8,.58,palette.beam);box(x,.38,-16.2,.78,.76,.8,palette.stone2);box(x,3.55,-16.2,.75,.25,.75,palette.gold)}
 box(0,3.62,-16.2,7.65,.42,.56,palette.wood);box(0,4.18,-16.2,8.5,.46,.64,palette.beam);box(0,4.47,-16.2,9.2,.19,.8,palette.roofTrim);box(0,3.93,-16.2,.7,1.1,.72,palette.wood);box(0,3.94,-15.78,.46,.64,.08,palette.gold,0,.23);
 tower(0,-25.5,3);tower(-20.8,-16.4,2);tower(20.9,-23,2);
 // Garden lamps, rocks, pines, bamboo-like columns.
 for(let x of [-21,21])for(let j=-3;j<=3;j++){let z=j*10+random()*4;pine(x+(random()-.5)*4,z,1+random()*.65);ball(x+1,0.45,z+2,1.2,.7,.9,palette.stone2,7,3)}
 for(let i=0;i<30;i++){let x=(random()-.5)*94,z=-30-random()*22;pine(x,z,1.2+random()*1.6)}
 for(let i=0;i<21;i++){let side=i%2?-1:1,x=side*(22+random()*23),z=-15+random()*57;pine(x,z,1+random()*1.5)}
 for(let i=0;i<13;i++){let x=-68+i*11,z=-51-random()*20;frustum(x,-.5,z,26,24,0.3,0.3,12+random()*13,rgb(i%2?"28384d":"314358"))}
 for(let i=0;i<85;i++){let x=(random()-.5)*130,z=-80+random()*40,y=13+random()*32;let r=random()*.072+.025;ball(x,y,z,r,r,r,rgb("b4c9de"),4,2,1)}
 ball(-14,17,-45,3.7,3.7,3.7,rgb("e6e6cd"),24,12,1);
 staticCount=data.length/10;gl.bindBuffer(gl.ARRAY_BUFFER,staticBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);data=[];
}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]}
const norm=q=>{let l=Math.hypot(...q)||1;return q.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function lookAt(eye,at){let z=norm(eye.map((n,i)=>n-at[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function mult(a,b){let out=[];for(let i=0;i<4;i++)for(let j=0;j<4;j++)out.push(a[j]*b[i*4]+a[j+4]*b[i*4+1]+a[j+8]*b[i*4+2]+a[j+12]*b[i*4+3]);return out}
function drawBuffer(buf,count){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let [loc,size,offset] of [[attr.p,3,0],[attr.n,3,12],[attr.c,3,24],[attr.g,1,36]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset)}gl.drawArrays(gl.TRIANGLES,0,count)}
buildScene();
const C={player:rgb("26374d"),playerAlt:rgb("3b5c72"),enemy:rgb("682d42"),enemyAlt:rgb("ac4c51"),boss:rgb("403757"),bossAlt:rgb("b87d55"),skin:rgb("cead89"),mask:rgb("101a29"),sword:rgb("cee2e4"),hilt:rgb("8c7365"),cyan:palette.cyan,red:palette.red,white:palette.white,shadow:rgb("212e3b"),gold:palette.gold};
const keys=new Set(), joy={x:0,z:0,id:null}, cam={x:7.7,y:4.9,z:12.7,lookX:-1.8,lookZ:2.2}, particles=[], enemies=[], projectiles=[], pickups=[], smokeClouds=[];
const waveConfigs=[{n:4,h:2,spd:2.5,name:"THE INITIATION"},{n:6,h:2,spd:2.8,name:"THE RED CLAN"},{n:7,h:3,spd:3.0,name:"SILENT ASSASSINS"},{n:9,h:3,spd:3.2,name:"THE MOON GUARD"},{n:5,h:3,spd:3.4,name:"THE SHADOW MASTER"}];
let state="menu",wave=0,score=0,kills=0,combo=0,comboTime=0,intermission=0,announceTime=0,gameTime=0,shake=0,session=0;
const newPlayer=()=>({x:0,z:1,a:PI,hp:100,energy:100,move:0,step:0,attack:0,attackCD:0,throwCD:0,throwAnim:0,throwKind:"star",smokeCD:0,dash:0,dashCD:0,invuln:0,hit:0,dx:0,dz:-1,cast:0,jutsu:0,jutsuCD:0,jutsuHits:new Set(),jutsuX:0,jutsuZ:-1});
let player=newPlayer();
const SEAL_TIME=1.14, JUTSU_TIME=.34, JUTSU_COOLDOWN=5.5, JUTSU_COST=35, SMOKE_COST=25, SMOKE_COOLDOWN=7.5, SMOKE_DURATION=5.0, SMOKE_RADIUS=3.5, STAR_COST=15, STAR_COOLDOWN=.85;
let best=0;try{best=Number(localStorage.getItem("shadowblade-best"))||0}catch(e){}if(best)$("record").textContent="PERSONAL BEST · "+best.toLocaleString();
function changeState(s){state=s;$("hud").classList.toggle("hidden",s==="menu");$("menu").classList.toggle("hidden",s!=="menu");$("modal").classList.toggle("hidden",!["paused","lost","won"].includes(s));}
function reset(){keys.clear();joy.x=joy.z=0;session++;enemies.length=projectiles.length=particles.length=pickups.length=smokeClouds.length=0;player=newPlayer();wave=0;score=kills=combo=comboTime=gameTime=intermission=0;cam.x=player.x;cam.z=player.z+5.5;cam.y=3.2;cam.lookX=0;cam.lookZ=player.z-1.8;changeState("playing");spawnWave();updateUI()}
function announce(title,sub){$("announcement").innerHTML=title+(sub?"<small>"+sub+"</small>":"");$("announcement").style.opacity=1;announceTime=2.25}
function spawnWave(){wave++;const w=waveConfigs[wave-1];for(let i=0;i<w.n;i++){let a=i*TAU/w.n+wave*.63,dist=12.2-i%2*2.4;enemies.push({x:Math.sin(a)*dist,z:Math.cos(a)*dist,a:a+PI,hp:w.h,max:w.h,spd:w.spd*(.88+Math.random()*.2),attack:0,cool:.4+Math.random()*.85,hit:0,step:Math.random()*TAU,move:0,boss:false,dead:false});}if(wave===5)enemies.push({x:0,z:-12,a:0,hp:18,max:18,spd:2.65,attack:0,cool:.7,hit:0,step:0,move:0,boss:true,dead:false});announce("TRIAL "+String(wave).padStart(2,"0"),w.name);updateUI()}
function nearest(max=Infinity){let value=null,d=max;for(let e of enemies){if(e.dead)continue;let a=Math.hypot(e.x-player.x,e.z-player.z);if(a<d){d=a;value=e}}return value}
function frontTarget(max=17,cone=.75){let target=null,best=max;for(const e of enemies){if(e.dead)continue;let dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz)-player.a;if(d<best&&Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<cone){best=d;target=e}}return target}
function inSmoke(x,z){return smokeClouds.some(c=>c.life>.25&&Math.hypot(x-c.x,z-c.z)<SMOKE_RADIUS*Math.min(1,(SMOKE_DURATION-c.life)*2+.25))}
function spend(n){if(player.energy<n){return false}player.energy-=n;return true}
function slash(){if(state!=="playing"||player.attackCD>0||player.dash>0||player.cast>0||player.jutsu>0)return;if(player.throwAnim>.15)return;player.attack=.34;player.attackCD=.39;const base=player.a;let num=0;for(let e of enemies){let dx=e.x-player.x,dz=e.z-player.z,dist=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-base),Math.cos(angle-base));if(!e.dead&&dist<3.15&&(Math.abs(delta)<1.20||dist<1.0)){damageEnemy(e,1,Math.sin(base),Math.cos(base));num++;}}if(num)shake=.1;particles.push({type:"slash",x:player.x,z:player.z,y:1.0,a:base,time:.28,max:.28});}
function star(){
 if(state!=="playing"||player.throwCD>0||player.cast>0||player.jutsu>0||player.attack>0||player.dash>0||player.throwAnim>0||!spend(STAR_COST))return;
 const target=frontTarget(18,.55),a=target?Math.atan2(target.x-player.x,target.z-player.z):player.a;
 player.throwCD=STAR_COOLDOWN;player.throwAnim=.36;player.throwKind="star";
 const origin=transform(player.x,0,player.z,player.a,[-.43,1.23,.40]);
 projectiles.push({type:"star",x:origin[0],y:origin[1],z:origin[2],vx:Math.sin(a)*23,vz:Math.cos(a)*23,life:1.05,spin:0});
}
function smokeBomb(){
 if(state!=="playing"||player.smokeCD>0||player.dash>0||player.cast>0||player.jutsu>0||player.attack>0||player.throwAnim>0||!spend(SMOKE_COST))return;
 player.smokeCD=SMOKE_COOLDOWN;player.throwAnim=.36;player.throwKind="smoke";
 const origin=transform(player.x,0,player.z,player.a,[-.46,1.15,.35]);
 projectiles.push({type:"bomb",x:origin[0],y:origin[1],z:origin[2],vx:Math.sin(player.a)*5.0,vz:Math.cos(player.a)*5.0,vy:2.1,life:.65,spin:0});
 updateUI();
}
function detonateSmoke(x,z){
 const r=rng(Math.floor(Math.random()*0xFFFFFFFF));const puffs=Array.from({length:27},(_,i)=>{const a=r()*TAU,d=Math.sqrt(r())*2.7;return {x:Math.sin(a)*d,z:Math.cos(a)*d,y:.30+r()*1.55,r:.60+r()*.78,phase:r()*TAU,shade:.48+r()*.29}});
 smokeClouds.push({x:clamp(x,-14.8,14.8),z:clamp(z,-14.8,14.8),life:SMOKE_DURATION,puffs});
 burst(x,.24,z,rgb("c5d1d6"),12);particles.push({type:"smokePulse",x,y:.11,z,time:.6,max:.6});shake=.10;
 for(const e of enemies)if(Math.hypot(e.x-x,e.z-z)<SMOKE_RADIUS){e.attack=0;e.cool=Math.max(e.cool,1.3)}
}
function dash(){if(state!=="playing"||player.dashCD>0||player.cast>0||player.jutsu>0||!spend(26))return;let [dx,dz]=movement();if(Math.hypot(dx,dz)<.1){dx=Math.sin(player.a);dz=Math.cos(player.a)}player.dx=dx;player.dz=dz;player.dash=.2;player.dashCD=1.0;player.invuln=.45;player.attack=0;player.attackCD=.16;}
function lightningJutsu(){
 if(state!=="playing"||player.jutsuCD>0||player.cast>0||player.jutsu>0||player.dash>0||!spend(JUTSU_COST))return;
 const target=frontTarget(19,.60);let dx=target?target.x-player.x:Math.sin(player.a),dz=target?target.z-player.z:Math.cos(player.a),len=Math.hypot(dx,dz)||1;
 player.jutsuX=dx/len;player.jutsuZ=dz/len;player.cast=SEAL_TIME;player.throwAnim=0;player.jutsuCD=JUTSU_COOLDOWN;player.jutsuHits.clear();player.attack=0;player.attackCD=.2;player.invuln=Math.max(player.invuln,.22);player.move=0;
 burst(player.x,1.3,player.z,C.cyan,8);updateUI();
}
function launchLightning(){
 player.cast=0;player.jutsu=JUTSU_TIME;player.a=Math.atan2(player.jutsuX,player.jutsuZ);player.invuln=.55;player.attackCD=.45;shake=.21;
 particles.push({type:"pulse",x:player.x,y:.12,z:player.z,time:.42,max:.42});burst(player.x,1.05,player.z,C.cyan,17);
}
function lightningMove(dt){
 const oldX=player.x,oldZ=player.z,moveDt=Math.min(dt,player.jutsu),dx=player.jutsuX,dz=player.jutsuZ;
 player.x=clamp(player.x+dx*29*moveDt,-14.7,14.7);player.z=clamp(player.z+dz*29*moveDt,-14.7,14.7);
 player.jutsu=Math.max(0,player.jutsu-dt);player.move=1.2;player.a=Math.atan2(dx,dz);
 const sx=player.x-oldX,sz=player.z-oldZ,seg=sx*sx+sz*sz;
 for(const e of enemies){if(e.dead||player.jutsuHits.has(e))continue;const t=seg?clamp(((e.x-oldX)*sx+(e.z-oldZ)*sz)/seg,0,1):0;const gap=Math.hypot(e.x-oldX-sx*t,e.z-oldZ-sz*t);
  if(gap<(e.boss?2.2:1.65)){player.jutsuHits.add(e);damageEnemy(e,e.boss?5:4,dx,dz);particles.push({type:"bolt",from:[player.x,.85,player.z],to:[e.x,1.45,e.z],time:.35,max:.35,seed:Math.random()*1000});particles.push({type:"pulse",x:e.x,y:.12,z:e.z,time:.35,max:.35});burst(e.x,1.0,e.z,C.cyan,13);shake=.16}
 }
 if(seg>.01){particles.push({type:"bolt",from:[oldX,.60,oldZ],to:[player.x,1.18,player.z],time:.30,max:.30,seed:Math.random()*1000});if(Math.random()<.7)particles.push({type:"spark",x:oldX,y:.8,z:oldZ,vx:-dx*3+(Math.random()-.5)*4,vz:-dz*3+(Math.random()-.5)*4,vy:2,col:C.cyan,time:.3,max:.3})}
}
function turnInput(){return clamp((keys.has("KeyD")||keys.has("ArrowRight")?1:0)-(keys.has("KeyA")||keys.has("ArrowLeft")?1:0)+joy.x,-1,1)}
function movement(){const forward=clamp((keys.has("KeyW")||keys.has("ArrowUp")?1:0)-(keys.has("KeyS")||keys.has("ArrowDown")?1:0)-joy.z,-1,1);return [Math.sin(player.a)*forward,Math.cos(player.a)*forward]}
function burst(x,y,z,col,n=9){for(let i=0;i<n;i++){let a=Math.random()*TAU,v=1+Math.random()*4;particles.push({type:"spark",x,y,z,vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:2+Math.random()*3,col,time:.3+Math.random()*.35,max:.65})}}
function damageEnemy(e,d,dx,dz){if(e.dead)return;e.hp-=d;e.hit=.25;e.attack=0;e.cool=Math.max(e.cool,.55);e.x=clamp(e.x+dx*.65,-14.7,14.7);e.z=clamp(e.z+dz*.65,-14.7,14.7);burst(e.x,1.1,e.z, C.gold,6);if(e.hp<=0){e.dead=true;kills++;combo++;comboTime=3;score+=100+(combo-1)*30+(e.boss?1200:0);burst(e.x,1.0,e.z,e.boss?C.gold:C.red,16);if(kills%4===0)pickups.push({x:e.x,z:e.z,life:12})}else score+=15;}
function hurt(n){if(player.invuln>0||player.dash>0)return;player.hp=Math.max(0,player.hp-n);player.invuln=.65;player.hit=.25;combo=0;comboTime=0;shake=.27;$("damage").style.opacity=1;setTimeout(()=>$("damage").style.opacity=0,110);if(player.hp<=0)finish(false)}
function finish(win){if(state!=="playing")return;changeState(win?"won":"lost");if(score>best){best=score;try{localStorage.setItem("shadowblade-best",best)}catch(e){}$("record").textContent="PERSONAL BEST · "+best.toLocaleString()}$("result-kicker").textContent=win?"ALL FIVE TRIALS COMPLETE":"THE BATTLE ENDS";$("result-title").textContent=win?"SHADOW MASTER":"FALLEN WARRIOR";$("result-text").textContent=win?"The temple is safe. Your name echoes through the moonlit courtyard.":"The rival clan overpowered you. Return stronger, move constantly, and use your shadow dash to avoid strikes.";$("result-stats").innerHTML="<div><strong>"+score.toLocaleString()+"</strong><span>FINAL SCORE</span></div><div><strong>"+kills+"</strong><span>ENEMIES DEFEATED</span></div>";$("resume").classList.add("hidden");$("restart").textContent="PLAY AGAIN";}
function pause(){if(state==="playing"){changeState("paused");$("result-kicker").textContent="AGE OF NINJA";$("result-title").textContent="PAUSED";$("result-text").textContent="The courtyard can wait.";$("result-stats").innerHTML="";$("resume").classList.remove("hidden");$("restart").textContent="RESTART TRIAL";keys.clear();joy.x=joy.z=0;$("stick").style.transform="translate(0,0)"}else if(state==="paused")changeState("playing")}
function tick(dt){
 gameTime+=dt;
 if(announceTime>0){announceTime-=dt;if(announceTime<=0)$("announcement").style.opacity=0}
 player.attackCD=Math.max(0,player.attackCD-dt);player.attack=Math.max(0,player.attack-dt);player.throwCD=Math.max(0,player.throwCD-dt);player.throwAnim=Math.max(0,player.throwAnim-dt);player.smokeCD=Math.max(0,player.smokeCD-dt);player.dashCD=Math.max(0,player.dashCD-dt);player.jutsuCD=Math.max(0,player.jutsuCD-dt);player.invuln=Math.max(0,player.invuln-dt);player.hit=Math.max(0,player.hit-dt);player.energy=Math.min(100,player.energy+dt*18);comboTime-=dt;if(comboTime<=0)combo=0;
 if(player.cast<=0&&player.jutsu<=0&&player.dash<=0)player.a+=turnInput()*dt*2.70;
 let [dx,dz]=movement(),moving=Math.hypot(dx,dz);player.move=moving;if(player.cast>0){player.move=0;player.cast=Math.max(0,player.cast-dt);if(player.cast<=0)launchLightning()}else if(player.jutsu>0){lightningMove(dt)}else if(player.dash>0){player.dash-=dt;dx=player.dx;dz=player.dz;player.x+=dx*22*dt;player.z+=dz*22*dt;player.move=1.35;if(Math.random()<.75)particles.push({type:"spark",x:player.x-dx*.6,y:.55,z:player.z-dz*.6,vx:-dx*3,vz:-dz*3,vy:.7,col:C.cyan,time:.35,max:.35})}else{let speed=player.attack>0?4.9:7.1;if(keys.has("KeyS")||keys.has("ArrowDown")||joy.z>.2)speed*=.7;player.x+=dx*speed*dt;player.z+=dz*speed*dt}
 player.x=clamp(player.x,-14.7,14.7);player.z=clamp(player.z,-14.7,14.7);player.step+=dt*(5+player.move*8);
 if(keys.has("Space"))slash();if(keys.has("KeyQ"))star();if(keys.has("ShiftLeft")||keys.has("ShiftRight"))dash();
 for(let i=smokeClouds.length-1;i>=0;i--){smokeClouds[i].life-=dt;if(smokeClouds[i].life<=0)smokeClouds.splice(i,1)}
 const hidden=inSmoke(player.x,player.z);
 for(let e of enemies){if(e.dead)continue;e.hit=Math.max(0,e.hit-dt);e.cool-=dt;let dx=player.x-e.x,dz=player.z-e.z,dist=Math.hypot(dx,dz)||.001,range=e.boss?2.5:1.7;e.move=0;
  if(hidden||inSmoke(e.x,e.z)){
   e.attack=0;e.cool=Math.max(e.cool,.35);e.blind=true;e.a+=dt*.85;const wander=.55;e.x=clamp(e.x+Math.sin(e.a)*wander*dt,-15,15);e.z=clamp(e.z+Math.cos(e.a)*wander*dt,-15,15);e.move=.30;e.step+=dt*3;continue;
  }e.blind=false;e.a=Math.atan2(dx,dz);
  if(e.attack>0){e.attack-=dt;if(e.attack<=0){if(dist<range+0.85)hurt(e.boss?23:10+(wave>3?3:0));e.cool=e.boss?.8:1.05+Math.random()*.35;particles.push({type:"enemySlash",x:e.x,z:e.z,y:.98,a:e.a,time:.2,max:.2})}}
  else if(dist<range&&e.cool<=0&&e.hit<=0){e.attack=e.boss?.68:.48;e.cool=2}
  else if(dist>range*.78&&e.hit<=0){let sepX=0,sepZ=0;for(let b of enemies){if(b===e||b.dead)continue;let xx=e.x-b.x,zz=e.z-b.z,d=Math.hypot(xx,zz);if(d<1.2&&d>.001){sepX+=xx/d*(1.2-d)*2.5;sepZ+=zz/d*(1.2-d)*2.5}}let speed=e.spd*(dist<3.5?.84:1);e.x+=((dx/dist)*speed+sepX)*dt;e.z+=((dz/dist)*speed+sepZ)*dt;e.move=1}
  e.x=clamp(e.x,-15,15);e.z=clamp(e.z,-15,15);e.step+=dt*(4+e.move*8);
 }
 for(let i=projectiles.length-1;i>=0;i--){let p=projectiles[i];const ox=p.x,oz=p.z;p.x+=p.vx*dt;p.z+=p.vz*dt;p.spin+=dt*24;p.life-=dt;
  if(p.type==="bomb"){p.y+=p.vy*dt;p.vy-=dt*16;if(p.life<=0||p.y<.18||Math.abs(p.x)>14.8||Math.abs(p.z)>14.8){detonateSmoke(p.x,p.z);projectiles.splice(i,1)}continue}
  const sx=p.x-ox,sz=p.z-oz,seg=sx*sx+sz*sz;let hit=null,hitT=2;for(let e of enemies){if(e.dead)continue;const t=seg?clamp(((e.x-ox)*sx+(e.z-oz)*sz)/seg,0,1):0;if(t<hitT&&Math.hypot(e.x-ox-sx*t,e.z-oz-sz*t)<(e.boss?1.15:.77)){hit=e;hitT=t}}
  if(hit){damageEnemy(hit,2,p.vx/23,p.vz/23);p.life=0;burst(hit.x,1.15,hit.z,C.white,4)}if(p.life<=0||Math.abs(p.x)>21||Math.abs(p.z)>21)projectiles.splice(i,1)
 }
 for(let i=enemies.length-1;i>=0;i--)if(enemies[i].dead)enemies.splice(i,1);
 for(let i=pickups.length-1;i>=0;i--){let p=pickups[i];p.life-=dt;if(Math.hypot(player.x-p.x,player.z-p.z)<1.2){player.hp=Math.min(100,player.hp+18);player.energy=Math.min(100,player.energy+25);burst(p.x,.6,p.z,C.cyan,14);pickups.splice(i,1)}else if(p.life<0)pickups.splice(i,1)}
 if(enemies.length===0&&state==="playing"){if(wave===5){finish(true)}else if(intermission<=0){intermission=2.7;player.hp=Math.min(100,player.hp+20);announce("TRIAL CLEARED","+20 VITALITY");}else{intermission-=dt;if(intermission<=0){intermission=0;spawnWave()}}}
 updateUI();
}
function updateUI(){ $("health").style.width=player.hp+"%";$("healthnum").textContent=Math.floor(player.hp)+" / 100";$("energy").style.width=player.energy+"%";$("energynum").textContent=Math.floor(player.energy)+"%";$("wave").textContent="WAVE "+String(wave).padStart(2,"0")+" / 05";$("enemyCount").textContent=enemies.length?"Enemies remaining: "+enemies.length:"Next trial incoming…";$("score").textContent=String(score).padStart(6,"0");$("combo").textContent=combo>1?combo+"× COMBO":"";$("starCool").style.transform="scaleX("+clamp(player.throwCD/STAR_COOLDOWN,0,1)+")";$("dashCool").style.transform="scaleX("+clamp(player.dashCD/1,0,1)+")";$("smokeCool").style.transform="scaleX("+clamp(player.smokeCD/SMOKE_COOLDOWN,0,1)+")";const smokeReady=player.smokeCD<=0&&player.energy>=SMOKE_COST;
 $("smokeAbility").classList.toggle("unavailable",!smokeReady);$("touchSmoke").classList.toggle("unavailable",!smokeReady);$("smokeKey").textContent=player.smokeCD>0?player.smokeCD.toFixed(1)+"s":player.energy<SMOKE_COST?"25 FOCUS":"R";$("touchSmokeLabel").textContent=player.smokeCD>0?Math.ceil(player.smokeCD)+"s":"SMOKE";
 $("smokeStatus").classList.toggle("hidden",!inSmoke(player.x,player.z));
 const active=player.cast>0||player.jutsu>0,ready=player.jutsuCD<=0&&player.energy>=JUTSU_COST;
 $("jutsuAbility").classList.toggle("ready",ready);$("jutsuAbility").classList.toggle("charging",active);$("jutsuAbility").classList.toggle("unavailable",!active&&!ready);$("touchJutsu").classList.toggle("unavailable",!ready&&!active);
 $("jutsuCool").style.transform="scaleX("+clamp(player.jutsuCD/JUTSU_COOLDOWN,0,1)+")";
 $("jutsuKey").textContent=active?"CHARGING":player.jutsuCD>0?player.jutsuCD.toFixed(1)+"s":player.energy<JUTSU_COST?"35 FOCUS":"RMB / E";
 $("touchJutsuLabel").textContent=active?"CAST":player.jutsuCD>0?Math.ceil(player.jutsuCD)+"s":"JUTSU";
 $("jutsuStatus").classList.toggle("hidden",!active);
 if(active){const f=clamp(1-player.cast/SEAL_TIME,0,1);$("jutsuStage").textContent=player.jutsu>0?"RELEASE":f<.33?"SEAL 1 · GATHER":f<.66?"SEAL 2 · CROSS":"SEAL 3 · CHANNEL";$("jutsuProgress").style.transform="scaleX("+f+")"}
 $("lightningFlash").style.opacity=player.jutsu>0?.9:player.cast>0?.25*(1-player.cast/SEAL_TIME):0;
 if($("waveTicks").dataset.wave!==String(wave)){$("waveTicks").dataset.wave=String(wave);$("waveTicks").innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i+1<wave?"done":i+1===wave?"current":"")+'"></i>').join("");}}
function updateParticles(dt){for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.time-=dt;if(p.time<=0){particles.splice(i,1);continue}if(p.type==="spark"){p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=dt*8}}}
function beam3(a,b,width,depth,col,g=0){let d=norm(b.map((v,i)=>v-a[i])),side=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),up=norm(cross(d,side));let pts=[];for(let p of [a,b])for(let u of [-1,1])for(let v of [-1,1])pts.push(p.map((t,i)=>t+side[i]*u*width/2+up[i]*v*depth/2));for(let f of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])quad(...f.map(i=>pts[i]),col,g)}
function legacyNinja(e,isPlayer=false,menu=false){
 let size=e.boss?1.52:menu&&isPlayer?1.5:1,a=e.a,x=e.x,z=e.z,walk=e.move||0,step=e.step||0,attack=e.attack||0,
 col=isPlayer?C.player:e.boss?C.boss:C.enemy,alt=isPlayer?C.playerAlt:e.boss?C.bossAlt:C.enemyAlt,accent=isPlayer?C.cyan:e.boss?C.gold:C.red;
 const casting=isPlayer&&!menu&&e.cast>0,bolting=isPlayer&&!menu&&e.jutsu>0;
 if(e.hit>0){col=rgb("a1b8c1");alt=rgb("e1d5bc")}
 let bob=casting?-.025:walk*Math.abs(Math.sin(step))*.055;let y=bob+.08;
 const pt=(p)=>transform(x,y,z,a,p.map(n=>n*size));
 function b(px,py,pz,w,h,d,c,ang=0,g=0,rx=0,rz=0){let q=pt([px,py,pz]);box(...q,w*size,h*size,d*size,c,a+ang,g,rx,rz)}
 function limb(p,q,w,d,c,g=0){beam3(pt(p),pt(q),w*size,d*size,c,g)}
 cylinder(x,.075,z,.55*size,.55*size,.018,C.shadow,18);
 if(isPlayer)ring(x,.091,z,.68*size,.06,accent,0,TAU,28,.9);
 if(!isPlayer&&e.attack>0){ring(x,.09,z,(e.boss?2.6:1.9),.12,C.red,a-1.05,a+1.05,18,.9);ring(x,.088,z,.82*size,.06,C.red,0,TAU,18,.7)}
 // Legs, boot armor, waist-wrap.
 for(let side of [-1,1]){let swing=Math.sin(step+side*PI/2)*.32*walk;let knee=[side*.22,.38,.11+swing*.6],foot=[side*.23,.11,swing];limb([side*.21,.81,0],knee,.30,.28,col);limb(knee,foot,.24,.26,C.mask);b(side*.23,.095,swing+.06,.29,.17,.43,C.mask);b(side*.22,.32,swing*.73+.12,.25,.20,.09,alt)}
 b(0,.77,0,.62,.25,.39,col);b(0,.93,.018,.64,.18,.44,C.mask);b(0,.93,.251,.30,.12,.075,accent,0,.55);
 b(0,1.26,0,.72,.63,.42,col,0,0,0);b(0,1.50,.01,.73,.20,.48,alt);b(0,1.23,.232,.105,.60,.06,alt,0,0,0,.48);b(.16,1.26,.238,.07,.47,.055,C.mask,0,0,0,-.46);
 // Layered protective back armor.
 b(0,1.29,-.252,.47,.48,.095,alt);b(0,1.20,-.312,.12,.39,.045,accent,0,.48);
 // Hood and face strip. No exposed hair.
 b(0,1.81,.015,.47,.49,.45,C.mask);b(0,2.03,-.01,.4,.10,.39,col);b(0,1.84,.242,.44,.12,.043,C.skin);b(0,1.72,.25,.45,.16,.06,col);b(0,1.93,.238,.45,.09,.05,alt);
 b(-.115,1.85,.272,.095,.046,.022,accent,0,.95);b(.115,1.85,.272,.095,.046,.022,accent,0,.95);b(0,1.87,.272,.08,.06,.03,C.mask);
 // Swept headband ties.
 limb([-.18,1.94,-.19],[-.35+Math.sin(step)*.09,1.76,-.57],.11,.06,alt);limb([-.18,1.95,-.20],[-.08,1.79,-.67],.09,.05,alt);
 let phase=isPlayer?clamp(1-attack/.34,0,1):clamp(1-attack/(e.boss?.68:.48),0,1);
 let swingAngle=attack>0?(-1.25+3.2*phase):.18;
 let rightShoulder=[.40,1.45,.015],rightElbow=attack>0?[.5+Math.sin(swingAngle)*.30,1.35,.30+Math.cos(swingAngle)*.27]:[.47,1.14,-Math.sin(step)*.13*walk],
 rightHand=attack>0?[Math.sin(swingAngle)*.78,1.18+.25*Math.sin(PI*phase),.42+Math.cos(swingAngle)*.63]:[.48,1.0,.30-Math.sin(step)*.15*walk];
 let leftShoulder=[-.4,1.45,0],leftHand=[-.49,1.02,.12+Math.sin(step)*.28*walk],leftElbow=[-.49,1.22,.06+Math.sin(step)*.12*walk];
 // Three distinct paired hand seals: palms together, crossed wrists, two upright fingers.
 let sealPhase=0;
 if(casting){
   const f=clamp(1-e.cast/SEAL_TIME,0,1),st=f*3,idx=Math.min(2,Math.floor(st));sealPhase=idx;
   const frames=[
     {r:[.095,1.42,.58],l:[-.095,1.42,.58],re:[.39,1.15,.38],le:[-.39,1.15,.38]},
     {r:[-.19,1.59,.52],l:[.19,1.49,.66],re:[.36,1.20,.45],le:[-.36,1.20,.45]},
     {r:[.06,1.65,.60],l:[-.06,1.57,.66],re:[.35,1.27,.43],le:[-.35,1.27,.43]}
   ];
   const from=frames[Math.max(0,idx-1)],to=frames[idx],u=clamp((st-idx)*3.7,0,1),t=u*u*(3-2*u),interp=(p,q)=>p.map((n,i)=>mix(n,q[i],t));
   rightHand=interp(from.r,to.r);leftHand=interp(from.l,to.l);rightElbow=interp(from.re,to.re);leftElbow=interp(from.le,to.le);
 }else if(bolting){
   rightElbow=[.44,1.22,.36];rightHand=[.32,1.16,.83];leftElbow=[-.47,1.10,-.26];leftHand=[-.60,.99,-.53];
 }
 limb(rightShoulder,rightElbow,.25,.25,col);limb(rightElbow,rightHand,.22,.23,C.mask);limb(leftShoulder,leftElbow,.25,.25,col);limb(leftElbow,leftHand,.22,.23,C.mask);
 b(.42,1.48,0,.29,.19,.48,alt,0,0,0,-.10);b(-.42,1.48,0,.29,.19,.48,alt,0,0,0,.10);limb(leftElbow,leftHand,.23,.13,alt);
 if(casting){
   // Separate gloved palms and articulated fingers, with the first two fingers extended on the final seal.
   for(let side of [-1,1]){
     const h=side>0?rightHand:leftHand,roll=sealPhase===1?side*.95:side*.11;
     b(h[0],h[1],h[2],.18,.21,.15,C.skin,0,.16,0,roll);
     b(h[0],h[1]-.055,h[2]-.008,.19,.09,.17,alt,0,.2,0,roll);
     const dir=[Math.sin(roll),Math.cos(roll),0],across=[Math.cos(roll),-Math.sin(roll),0];
     for(let i=0;i<4;i++){
       const long=sealPhase===2?(i<2?.21:.085):sealPhase===1?(i<2?.17:.085):.13-i*.015;
       const root=h.map((n,j)=>n+dir[j]*.10+across[j]*(i-1.5)*.041),tip=root.map((n,j)=>n+dir[j]*long);
       limb(root,tip,.039,.045,C.skin,.22);
     }
     const thumb=[h[0]-side*.12,h[1]+.055,h[2]+.06];limb(h,thumb,.052,.060,C.skin,.18);
   }
 }else if(bolting){
   b(rightHand[0],rightHand[1],rightHand[2],.23,.24,.24,C.cyan,0,1);
 }else{
 // Wrapped grip, crossguard and polished blade.
 let swordDir=attack>0?[Math.sin(swingAngle),.10,Math.cos(swingAngle)]:[.42,.30,.86];
 swordDir=norm(swordDir);let p0=rightHand.map((n,i)=>n-swordDir[i]*.18),p1=rightHand.map((n,i)=>n+swordDir[i]*.21),p2=p1.map((n,i)=>n+swordDir[i]*(e.boss?1.5:1.10));
 limb(p0,p1,.11,.11,C.hilt);const crossdir=[swordDir[2],0,-swordDir[0]];limb(p1.map((n,i)=>n-crossdir[i]*.16),p1.map((n,i)=>n+crossdir[i]*.16),.10,.095,C.gold);limb(p1,p2,.105,.048,C.sword,.45);
 let p3=p2.map((n,i)=>n+swordDir[i]*.15);limb(p2,p3,.05,.035,C.white,.55);
 }
 if(e.boss){b(0,2.12,0,.56,.14,.49,C.gold);limb([-.22,2.09,0],[-.37,2.4,-.08],.1,.11,C.gold);limb([.22,2.09,0],[.37,2.4,-.08],.1,.11,C.gold)}
 if(!isPlayer&&!menu){let top=2.31*size;box(x,top,z,.94*size,.075,.09,C.mask);let hp=e.hp/e.max;box(x-(.94*size*(1-hp))/2,top+.004,z+.012,.94*size*hp,.047,.095,accent,0,1)}
}
let modelRenderer=null,actors=[],renderScale=1,avgFrame=16,perfWindow=0;
try{modelRenderer=window.createNinjaRenderer(gl)}catch(err){console.error("Detailed ninja renderer failed; using fallback.",err)}
function ninja(e,isPlayer=false,menu=false){
 if(!modelRenderer){legacyNinja(e,isPlayer,menu);return}
 const size=e.boss?1.52:menu&&isPlayer?1.98:1.05,a=e.a,x=e.x,z=e.z,accent=isPlayer?C.cyan:e.boss?C.gold:C.red;
 cylinder(x,.075,z,.42*size,.42*size,.018,C.shadow,20);
 if(isPlayer)ring(x,.091,z,.65*size,.047,accent,0,TAU,32,.9);
 if(!isPlayer&&e.attack>0){ring(x,.09,z,(e.boss?2.6:1.9),.12,C.red,a-1.05,a+1.05,18,.9);ring(x,.088,z,.8*size,.06,C.red,0,TAU,18,.7)}
 if(!isPlayer&&!menu){const top=2.19*size;box(x,top,z,.84*size,.068,.09,C.mask);let hp=e.hp/e.max;box(x-(.84*size*(1-hp))/2,top+.004,z+.012,.84*size*hp,.041,.095,accent,0,1)}
 actors.push({e,isPlayer,menu});
}
const electricity=rgb("55bafa"),electricWhite=rgb("d1fbff");
function jaggedBolt(start,end,seed,segments=6,width=.05){
 const r=rng(Math.floor(seed*1691)>>>0),delta=end.map((v,i)=>v-start[i]),dist=Math.hypot(...delta),pts=[start];
 for(let i=1;i<segments;i++){const f=i/segments,jitter=Math.sin(f*PI)*Math.min(.32,dist*.28);pts.push(start.map((v,j)=>v+delta[j]*f+(r()-.5)*jitter*2))}
 pts.push(end);for(let i=0;i<pts.length-1;i++){beam3(pts[i],pts[i+1],width,width,i%3===0?electricWhite:electricity,1);if(i%3===1&&dist>1){const p=pts[i+1],off=[p[0]+(r()-.5)*.65,p[1]+(r()-.5)*.7,p[2]+(r()-.5)*.65];beam3(p,off,width*.52,width*.52,C.cyan,1)}}
}
function renderLightning(now){
 const f=player.cast>0?1-player.cast/SEAL_TIME:1,cc=player.cast>0,j=player.jutsu>0;
 if(!cc&&!j)return;
 const visual=player.a,
 origin=transform(player.x,0,player.z,visual,[cc?0:.32,cc?1.69:1.25,cc?.44:.85]),seed=Math.floor(now/68);
 const radius=cc?.38+f*.73:1.25;
 ball(origin[0],origin[1],origin[2],.08+f*.04,.08+f*.04,.08+f*.04,electricWhite,8,4,1);
 for(let i=0;i<(cc?7:12);i++){const ang=i*TAU/7+Math.sin(seed+i)*.72,reach=radius*(.55+.4*Math.sin(seed*1.1+i*2.1)**2),end=[origin[0]+Math.sin(ang)*reach,origin[1]+Math.sin(seed*.7+i)*reach*.82,origin[2]+Math.cos(ang)*reach];jaggedBolt(origin,end,seed*.19+i*37,5,cc?.025+.018*f:.065)}
 if(cc){ring(player.x,.105,player.z,.78+.95*f,.055,electricity,0,TAU,32,1);ring(player.x,.112,player.z,.60+.78*f,.035,electricWhite,seed*.18,seed*.18+PI*1.4,24,1)}
 else{ring(player.x,.10,player.z,1.25,.14,C.cyan,0,TAU,28,1);const back=[player.x-player.jutsuX*2.8,.38,player.z-player.jutsuZ*2.8];jaggedBolt(origin,back,seed*.7,9,.085);}
}
// Bevelled steel throwing star with central open ring; each point is tapered.
function renderShuriken(p){
 const steel=rgb("99b1bb"),edge=rgb("e3f4fa"),dark=rgb("4e6c7d"),angle=Math.atan2(p.vx,p.vz);
 const point=(x,y,z)=>{const c=Math.cos(p.spin),s=Math.sin(p.spin),u=x*c-z*s,w=x*s+z*c;return transform(p.x,p.y,p.z,angle,[u,y+w*.32,w*.95])};
 for(let i=0;i<4;i++){const a=i*PI/2,rot=(x,z)=>[x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a)];const q=(x,z,y=0)=>{const v=rot(x,z);return point(v[0],y,v[1])};const A=q(-.12,.09),B=q(.10,.12),T=q(.095,.39),R=q(.014,.19,.027),L=q(.014,.19,-.027);tri(A,T,R,edge,.78);tri(T,B,R,steel,.62);tri(A,R,B,dark,.55);tri(A,L,T,steel,.42);tri(T,L,B,edge,.64);tri(A,B,L,dark,.4);}
 for(let i=0;i<16;i++){let a=i*TAU/16,b=(i+1)*TAU/16;const q=(a,r,y)=>point(Math.sin(a)*r,y,Math.cos(a)*r);quad(q(a,.055,.025),q(b,.055,.025),q(b,.135,.025),q(a,.135,.025),steel,.62);quad(q(a,.135,.025),q(b,.135,.025),q(b,.135,-.025),q(a,.135,-.025),dark,.35)}
 const tail=[p.x-Math.sin(angle)*.70,p.y,p.z-Math.cos(angle)*.70];beam3(tail,[p.x,p.y,p.z],.025,.025,edge,.92);
}
// Soft, alpha-blended camera-facing volumetric puffs. Depth test stays on so smoke
// hides distant actors but doesn't draw through nearby ones or the courtyard.
let smokeProgram=null,smokeBuffer=null,smokeAttr=null,smokeUniform=null;
try{smokeProgram=gl.createProgram();gl.attachShader(smokeProgram,shader(gl.VERTEX_SHADER,`attribute vec3 aP;attribute vec2 aUV;attribute float aAlpha;attribute float aShade;uniform mat4 uVP;varying vec2 vUV;varying float vA;varying float vS;void main(){vUV=aUV;vA=aAlpha;vS=aShade;gl_Position=uVP*vec4(aP,1.);}`));gl.attachShader(smokeProgram,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 vUV;varying float vA;varying float vS;void main(){float r=length(vUV);float n=sin(vUV.x*8.9+vUV.y*5.6)*sin(vUV.y*7.1-vUV.x*3.4);float f=(1.-smoothstep(.16,1.,r+.07*n));vec3 c=vec3(.64,.72,.77)*vS+vec3(.09,.10,.12);gl_FragColor=vec4(c,f*vA);}`));gl.linkProgram(smokeProgram);if(!gl.getProgramParameter(smokeProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(smokeProgram));smokeBuffer=gl.createBuffer();smokeAttr={p:gl.getAttribLocation(smokeProgram,"aP"),uv:gl.getAttribLocation(smokeProgram,"aUV"),a:gl.getAttribLocation(smokeProgram,"aAlpha"),shade:gl.getAttribLocation(smokeProgram,"aShade")};smokeUniform=gl.getUniformLocation(smokeProgram,"uVP")}catch(e){smokeProgram=null;console.warn("Smoke shader unavailable",e)}
function renderSmoke(vp,eye,at,now){if(!smokeClouds.length||!smokeProgram)return;const view=norm(eye.map((n,i)=>n-at[i])),right=norm(cross([0,1,0],view)),up=norm(cross(view,right)),sprites=[];
 for(const cloud of smokeClouds){const age=SMOKE_DURATION-cloud.life,spread=Math.min(1,age*2.1+.12),fade=Math.min(1,cloud.life*1.2),alpha=Math.min(.56,age*1.7)*fade;for(const p of cloud.puffs){const x=cloud.x+p.x*spread+Math.sin(now*.0013+p.phase)*.15,z=cloud.z+p.z*spread+Math.cos(now*.001+p.phase)*.15,y=p.y*spread+.17+age*.075,r=p.r*(.45+spread*.55+age*.07),center=[x,y,z];sprites.push({center,r,alpha,shade:p.shade,dist:Math.hypot(x-eye[0],y-eye[1],z-eye[2])})}}
 sprites.sort((a,b)=>b.dist-a.dist);const buf=[];for(const s of sprites)for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])buf.push(...s.center.map((n,i)=>n+right[i]*u*s.r+up[i]*v*s.r),u,v,s.alpha,s.shade);
 gl.useProgram(smokeProgram);gl.uniformMatrix4fv(smokeUniform,false,new Float32Array(vp));gl.bindBuffer(gl.ARRAY_BUFFER,smokeBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(buf),gl.DYNAMIC_DRAW);for(const [loc,size,offset] of [[smokeAttr.p,3,0],[smokeAttr.uv,2,12],[smokeAttr.a,1,20],[smokeAttr.shade,1,24]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,offset)}gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,buf.length/7);gl.depthMask(true);gl.disable(gl.BLEND);
}
function renderScene(now,dt){
 gl.useProgram(prog);actors=[];
 const menu=state==="menu";
 let eye,at;
 if(menu){const smooth=1-Math.exp(-dt*2);cam.x=mix(cam.x,8.8+Math.sin(now*.00018)*1.5,smooth);cam.y=mix(cam.y,4.9,smooth);cam.z=mix(cam.z,12+Math.cos(now*.00014)*.7,smooth);cam.lookX=mix(cam.lookX,-1.8,smooth);cam.lookZ=mix(cam.lookZ,2.2,smooth);eye=[cam.x,cam.y,cam.z];at=[cam.lookX,1.6,cam.lookZ-3.7]}
 else{
   // Fixed chase camera: local forward follows the body, never a free orbit.
   const fx=Math.sin(player.a),fz=Math.cos(player.a),rearX=-fx,rearZ=-fz;
   const limit=(pos,dir)=>Math.abs(dir)<.0001?99:(dir>0?16.0-pos:-16.0-pos)/dir;
   const dist=clamp(Math.min(5.7,limit(player.x,rearX),limit(player.z,rearZ)),1.2,5.7);
   cam.x=player.x+rearX*dist;cam.z=player.z+rearZ*dist;cam.y=3.15+(1-dist/5.7)*.8;
   cam.lookX=player.x+fx*1.7;cam.lookZ=player.z+fz*1.7;
   eye=[cam.x,cam.y,cam.z];at=[cam.lookX,1.45,cam.lookZ];
 }
 shake=Math.max(0,shake-dt);if(shake>0){eye[1]+=(Math.random()-.5)*shake*.22;}
 let width=canvas.clientWidth,height=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,1.65)*renderScale;if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);gl.viewport(0,0,canvas.width,canvas.height)}
 let aspect=canvas.width/Math.max(1,canvas.height),fov=aspect<.9?1.20:1.02;
 let vp=mult(perspective(fov,aspect,.1,150),lookAt(eye,at));gl.uniformMatrix4fv(unif.vp,false,new Float32Array(vp));gl.uniform3fv(unif.cam,eye);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 drawBuffer(staticBuf,staticCount);data=[];
 if(menu){let hero={x:3.6,z:3.0,a:.32,step:now*.002,move:0.04,attack:0};ninja(hero,true,true);ninja({x:-3.6,z:-5,a:.3,step:0,move:0,attack:0,hp:2,max:2},false,true);ninja({x:5.8,z:-7,a:-.1,step:0,move:0,attack:0,hp:2,max:2},false,true);}
 else{ninja(player,true);for(let e of enemies)ninja(e);renderLightning(now)}
 for(const p of projectiles){if(p.type==="bomb"){ball(p.x,p.y,p.z,.15,.15,.15,rgb("393f46"),12,7);ring(p.x,p.y+.055,p.z,.135,.038,rgb("bca887"),0,TAU,18,.3);cylinder(p.x,p.y+.16,p.z,.045,.035,.07,rgb("c09c67"),8);continue}renderShuriken(p)}
 for(let p of pickups){let y=.58+Math.sin(now*.004+p.x)*.18;ring(p.x,.078,p.z,.48,.06,C.cyan,0,TAU,20,.9);box(p.x,y,p.z,.23,.65,.20,C.cyan,now*.002,1);box(p.x,y,p.z,.65,.23,.20,C.cyan,now*.002,1)}
 for(let p of particles){let t=p.time/p.max;if(p.type==="bolt"){jaggedBolt(p.from,p.to,p.seed+Math.floor(now/65)*.9,5,.022+.055*t);continue}
 if(p.type==="smokePulse"){ring(p.x,p.y,p.z,.45+(1-t)*3.3,.032+.11*t,rgb("aab8be"),0,TAU,32,.55);continue}
 if(p.type==="pulse"){ring(p.x,p.y,p.z,.45+(1-t)*2.35,.035+.12*t,electricity,0,TAU,24,1);continue}
 if(p.type==="spark"){let r=.055+.06*t;box(p.x,p.y,p.z,r,r,r,p.col,now*.009,1)}else{let a=p.a+1.1-(t*2.2);ring(p.x,p.y+Math.sin(t*PI)*.13,p.z,1.8+(1-t)*.65,.12+.13*t,p.type==="slash"?rgb("c2e4ec"):C.red,a-.85,a+.85,16,1);ring(p.x,p.y+.03,p.z,2.3+(1-t)*.4,.045,C.white,a-.71,a+.71,16,1)}}
 // Floating ember motes travel through the night air.
 for(let i=0;i<28;i++){let phase=now*.0005+i*9.91,x=Math.sin(i*19.3)*15+Math.sin(phase)*.55,z=Math.cos(i*7.6)*15+Math.cos(phase)*.45,y=.45+((now*.00033+i*.71)%3);let r=.025+.015*Math.sin(phase*2);box(x,y,z,r,r,r,palette.light,0,.95)}
 if(data.length){gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);drawBuffer(dynamicBuf,data.length/10)}
 if(modelRenderer)modelRenderer.draw(actors,vp,eye,now);
 renderSmoke(vp,eye,at,now);
}
const map=$("map"),mc=map.getContext("2d");
function minimap(){if(state==="menu")return;mc.clearRect(0,0,144,144);mc.fillStyle="#162837";mc.fillRect(5,5,134,134);mc.strokeStyle="#8fa4ae6b";mc.lineWidth=1;mc.strokeRect(5.5,5.5,133,133);mc.beginPath();mc.arc(72,72,34,0,TAU);mc.stroke();const pos=(x,z)=>[72+x*4,72+z*4];for(const c of smokeClouds){let [x,y]=pos(c.x,c.z);mc.fillStyle="#aeb8c55e";mc.beginPath();mc.arc(x,y,SMOKE_RADIUS*4,0,TAU);mc.fill()}for(let p of pickups){let [x,y]=pos(p.x,p.z);mc.fillStyle="#8ff1d2";mc.fillRect(x-2,y-2,4,4)}for(let e of enemies){let [x,y]=pos(e.x,e.z);mc.fillStyle=e.boss?"#ffca70":"#ed6b76";mc.beginPath();mc.arc(x,y,e.boss?5:3,0,TAU);mc.fill()}let [x,y]=pos(player.x,player.z);mc.fillStyle="#8eece9";mc.beginPath();mc.moveTo(x+Math.sin(player.a)*7,y+Math.cos(player.a)*7);mc.lineTo(x+Math.sin(player.a+2.3)*5,y+Math.cos(player.a+2.3)*5);mc.lineTo(x+Math.sin(player.a-2.3)*5,y+Math.cos(player.a-2.3)*5);mc.closePath();mc.fill()}
window.addEventListener("keydown",e=>{if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"].includes(e.code))e.preventDefault();if(e.code==="Escape"){if(!e.repeat)pause();return}keys.add(e.code);if(!e.repeat&&state==="playing"){if(e.code==="Space")slash();if(e.code==="KeyQ")star();if(e.code==="KeyE")lightningJutsu();if(e.code==="KeyR")smokeBomb();if(e.code==="ShiftLeft"||e.code==="ShiftRight")dash()}if(state==="menu"&&e.code==="Enter")reset()});
window.addEventListener("keyup",e=>keys.delete(e.code));window.addEventListener("blur",()=>{keys.clear();if(state==="playing")pause()});
$("start").addEventListener("click",reset);$("pause").addEventListener("click",pause);$("resume").addEventListener("click",pause);$("restart").addEventListener("click",reset);$("home").addEventListener("click",()=>{changeState("menu");enemies.length=particles.length=projectiles.length=pickups.length=smokeClouds.length=0;keys.clear();});
canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button===0)slash();if(e.pointerType==="mouse"&&e.button===2){e.preventDefault();lightningJutsu()}});canvas.addEventListener("contextmenu",e=>e.preventDefault());
$("bladeAbility").addEventListener("click",slash);$("starAbility").addEventListener("click",star);$("dashAbility").addEventListener("click",dash);$("smokeAbility").addEventListener("click",smokeBomb);$("touchSmoke").addEventListener("pointerdown",e=>{e.preventDefault();smokeBomb()});$("jutsuAbility").addEventListener("click",lightningJutsu);$("touchJutsu").addEventListener("pointerdown",e=>{e.preventDefault();lightningJutsu()});
const joystick=$("joystick");function handleJoy(e){const r=joystick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2,max=r.width*.34,mag=Math.hypot(dx,dz),f=Math.min(1,max/(mag||1));joy.x=dx*f/max;joy.z=dz*f/max;$("stick").style.transform="translate("+dx*f+"px,"+dz*f+"px)"}
joystick.addEventListener("pointerdown",e=>{joy.id=e.pointerId;joystick.setPointerCapture(e.pointerId);handleJoy(e)});joystick.addEventListener("pointermove",e=>{if(joy.id===e.pointerId)handleJoy(e)});function endJoy(e){if(e.pointerId!==joy.id)return;joy.id=null;joy.x=joy.z=0;$("stick").style.transform="translate(0,0)"}joystick.addEventListener("pointerup",endJoy);joystick.addEventListener("pointercancel",endJoy);
$("touchSlash").addEventListener("pointerdown",e=>{e.preventDefault();keys.add("Space");$("touchSlash").setPointerCapture(e.pointerId);slash()});for(let evt of ["pointerup","pointercancel","lostpointercapture"])$("touchSlash").addEventListener(evt,()=>keys.delete("Space"));
$("touchStar").addEventListener("pointerdown",e=>{e.preventDefault();star()});$("touchDash").addEventListener("pointerdown",e=>{e.preventDefault();dash()});
let last=performance.now(),mapTimer=0;function loop(now){let elapsed=Math.max(1,now-last),dt=Math.min(.20,elapsed/1000);last=now;if(state==="playing"){avgFrame=mix(avgFrame,Math.min(elapsed,250),.06);perfWindow+=elapsed;if(perfWindow>1250){if(avgFrame>65)renderScale=Math.max(.68,renderScale-.08);else if(avgFrame<28)renderScale=Math.min(1,renderScale+.04);perfWindow=0}}else if(state==="menu"){renderScale=1;avgFrame=16;perfWindow=0}if(state==="playing"){let chunks=Math.ceil(dt/.035);for(let i=0;i<chunks&&state==="playing";i++){tick(dt/chunks);updateParticles(dt/chunks)}}renderScene(now,dt);mapTimer+=dt;if(mapTimer>.09){mapTimer=0;minimap()}requestAnimationFrame(loop)}requestAnimationFrame(loop);
})();
