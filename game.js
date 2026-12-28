"use strict";
const $=id=>document.getElementById(id), canvas=$("scene"), gl=canvas.getContext("webgl",{antialias:false,alpha:false,preserveDrawingBuffer:false});
if(!gl){$("fallback").hidden=false;throw Error("WebGL unavailable")}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2, floor=3.4, W=7,D=5;
let tm=0, view="walk", time="sunset", lamps=true, door=true, roofVisible=true, slope=3, selected=0, yaw=.38,pitch=.24,dist=4.6,player={x:.1,z:1.7,y:floor,face:0,walk:0},keys={},drag=null, needBuild=true;
const defaults=[
 {name:"Shared platform bed",x:-3.65,z:-1.5,r:0,w:3.7,d:3.35,color:"#e6b7d6"},
 {name:"Fiji's chromatic vanity",x:-5.25,z:2.9,r:0,w:2.6,d:1.15,color:"#f7b3d0"},
 {name:"Lance's quiet cabinet",x:5.35,z:3.55,r:0,w:2.15,d:1.0,color:"#8e83b2"},
 {name:"Listening sofa",x:4.55,z:-.1,r:270,w:3.4,d:1.25,color:"#9cc5cd"},
 {name:"Pearl glass table",x:2.5,z:-.1,r:0,w:1.55,d:1.25,color:"#b9dfdc"},
 {name:"CRT & sound console",x:4.2,z:-3.65,r:180,w:2.8,d:1.0,color:"#aaa0cf"},
 {name:"Shared shelf & pink flower",x:-3.9,z:-4.35,r:0,w:3.3,d:.7,color:"#e7bbcf"},
 {name:"Window garden",x:5.9,z:-1.9,r:0,w:1.1,d:1.25,color:"#a5dcb9"},
 {name:"Bedside lamp & cabinet",x:-5.9,z:-2.75,r:0,w:.8,d:.8,color:"#ffcf9d"}
];
let furniture=structuredClone(defaults);
try{const s=JSON.parse(localStorage.getItem("cg-res01-layout-v1"));if(s&&s.length===defaults.length)furniture=defaults.map((a,i)=>({...a,x:clamp(Number(s[i].x)||0,-6,6),z:clamp(Number(s[i].z)||0,-4,4),r:[0,90,180,270].includes(s[i].r)?s[i].r:0}))}catch(e){}
const C=h=>{if(Array.isArray(h))return h;let v=parseInt(h.replace("#",""),16);return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)};
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
precision mediump float;attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute vec2 aE;
uniform mat4 uVP;uniform float uT;
varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vE;
void main(){vec3 p=aP;if(aE.y>1.5)p.y+=sin(p.x*.43+uT*.75+p.z*.32)*.055;vP=p;vN=aN;vC=aC;vE=aE;gl_Position=uVP*vec4(p,1.);}
`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float;varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vE;
uniform float uPool,uFlow;uniform vec3 uTint;uniform vec3 uSky,uSun,uAmbient,uCam;uniform float uLamp,uT,uDay;uniform vec3 uLamp1,uLamp2;
void main(){vec3 N=normalize(vN);float facing=max(dot(N,normalize(vec3(-.65,.86,-.5))),0.);float facing2=max(dot(N,normalize(vec3(.5,.2,.8))),0.);
vec3 lit=vC.rgb*(uAmbient+uSun*(.25+.75*facing)+vec3(.10,.12,.16)*facing2);
float d1=length(vP-uLamp1),d2=length(vP-uLamp2);float glow=uLamp*(1.0/(1.0+d1*d1*.63)+.55/(1.0+d2*d2*.65));
lit+=vC.rgb*vec3(.62,.37,.20)*glow;
lit=mix(lit,vC.rgb,max(0.,vE.x)*(.6+.4*uLamp));
if(vE.y>1.5){float s=sin(vP.x*.9+vP.z*1.4+uT*.6);lit+=vec3(.025,.04,.055)*s;}
if(vP.z>4.9 && vP.z<14. && abs(vP.x)<7.1){
 vec2 q=(vP.xz-vec2(0.,9.7))*vec2(1.,1.205);
 float r=length(q), t=uT*uFlow;
 float rip=sin(14.*r-t*2.+sin(q.x*4.+t)+sin(q.y*3.-t));
 float net=pow(max(0.,.5+.25*sin(q.x*9.+sin(q.y*5.+t)+t)+.25*sin(q.y*12.+sin(q.x*6.-t))),4.);
 if(abs(vP.y-.30)<.002 && vP.z>7.19 && vP.z<12.21 && abs(vP.x)<2.99){
 if(r>2.985)discard;
 lit=vec3(.028,.065,.18)+uPool*uTint*(.12+.48*pow(r/3.,3.)+.36*net+.11*rip+.08*sin(4.*r-t));
 }else{
 float g=exp(-.8*abs(r-3.)-.6*abs(vP.y-.3));
 lit+=uPool*uTint*g*(.29+.21*net+.07*rip);
 }
}
float fog=1.-exp(-max(0.,length(vP-uCam)-12.)*.014);lit=mix(lit,uSky,fog*.75);
gl_FragColor=vec4(clamp(lit,0.,1.),vC.a);}
`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const attrs=["aP","aN","aC","aE"].map(n=>gl.getAttribLocation(program,n)), uniforms=Object.fromEntries(["uPool","uFlow","uTint","uVP","uT","uSky","uSun","uAmbient","uCam","uLamp","uDay","uLamp1","uLamp2"].map(n=>[n,gl.getUniformLocation(program,n)]));
const bOpaque=gl.createBuffer(),bTrans=gl.createBuffer(),bChar=gl.createBuffer();let op=[],tr=[],dest=op,trans=false,xf=null;
function transform(p){if(!xf)return p;let a=xf.r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [xf.x+p[0]*c+p[2]*s,xf.y+p[1],xf.z-p[0]*s+p[2]*c]}
function tri(a,b,c,col,alpha=1,em=0,flag=0){a=transform(a);b=transform(b);c=transform(c);const n=norm(cross(sub(b,a),sub(c,a))),cc=C(col);const arr=[];for(let p of [a,b,c])arr.push(...p,...n,...cc,alpha,em,flag);if(alpha<.999){tr.push({v:arr,p:a.map((v,i)=>(v+b[i]+c[i])/3)})}else dest.push(...arr)}
function quad(a,b,c,d,col,alpha=1,em=0,flag=0){tri(a,b,c,col,alpha,em,flag);tri(a,c,d,col,alpha,em,flag)}
function box(x,y,z,w,h,d,col,alpha=1,em=0){const q=(a,b,c,d,...args)=>quad(d,c,b,a,...args);let a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
q([a,l,n],[a,l,f],[b,l,f],[b,l,n],col,alpha,em);
q([a,t,n],[b,t,n],[b,t,f],[a,t,f],col,alpha,em);
q([a,l,n],[b,l,n],[b,t,n],[a,t,n],col,alpha,em);
q([b,l,f],[a,l,f],[a,t,f],[b,t,f],col,alpha,em);
q([a,l,f],[a,l,n],[a,t,n],[a,t,f],col,alpha,em);
q([b,l,n],[b,l,f],[b,t,f],[b,t,n],col,alpha,em)}
function beam(a,b,w,col,alpha=1,em=0){const v=sub(b,a),u=norm(v),ref=Math.abs(u[1])>.92?[1,0,0]:[0,1,0],s=norm(cross(u,ref)).map(v=>v*w/2),t=norm(cross(u,s)).map(v=>v*w/2);
const add=(p,i,j)=>p.map((v,k)=>v+s[k]*i+t[k]*j),A=[add(a,-1,-1),add(a,1,-1),add(a,1,1),add(a,-1,1)],B=[add(b,-1,-1),add(b,1,-1),add(b,1,1),add(b,-1,1)];quad(A[3],A[2],A[1],A[0],col,alpha,em);quad(...B,col,alpha,em);for(let i=0;i<4;i++)quad(A[i],A[(i+1)%4],B[(i+1)%4],B[i],col,alpha,em)}
function cyl(x,y,z,r,h,col,n=16,topR=r,alpha=1,em=0){let a=y-h/2,b=y+h/2;for(let i=0;i<n;i++){let t=i*TAU/n,u=(i+1)*TAU/n,p=[x+r*Math.cos(t),a,z+r*Math.sin(t)],q=[x+r*Math.cos(u),a,z+r*Math.sin(u)],P=[x+topR*Math.cos(t),b,z+topR*Math.sin(t)],Q=[x+topR*Math.cos(u),b,z+topR*Math.sin(u)];quad(P,Q,q,p,col,alpha,em);tri([x,b,z],Q,P,col,alpha,em);tri([x,a,z],p,q,col,alpha,em)}}
function ell(x,y,z,rx,ry,rz,col,n=12,m=6,alpha=1,em=0){const p=(a,b)=>[x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.cos(a),z+rz*Math.sin(a)*Math.sin(b)];for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=j*Math.PI/m,b=(j+1)*Math.PI/m,t=i*TAU/n,u=(i+1)*TAU/n;quad(p(a,u),p(b,u),p(b,t),p(a,t),col,alpha,em)}}
function flat(x,y,z,w,d,col,alpha=1,em=0){quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],col,alpha,em)}
function disk(x,y,z,rx,rz,col,alpha=1,em=0,n=32){for(let i=0;i<n;i++)tri([x,y,z],[x+rx*Math.cos((i+1)*TAU/n),y,z+rz*Math.sin((i+1)*TAU/n)],[x+rx*Math.cos(i*TAU/n),y,z+rz*Math.sin(i*TAU/n)],col,alpha,em)}
function shadow(x,z,w,d){disk(x,floor+.012,z,w*.54,d*.54,"#272238",.20,0,20)}
function group(x,y,z,r,fn){let old=xf;xf={x,y,z,r};fn();xf=old}
const pearl="#c5bccd",steel="#6b728b",dark="#3c3655",mint="#a9d4cf",pink="#e1b5ce",cream="#f4e4d6",wood="#a58da8",glass="#abd6e4";
const low=()=>floor+3.2,high=()=>low()+slope,roofY=z=>mix(high(),low(),clamp((z+5)/10,0,1));
function plant(x,y,z,scale=1){cyl(x,y+.19*scale,z,.26*scale,.38*scale,"#b6c2cb",9,.34*scale);cyl(x,y+.39*scale,z,.29*scale,.04*scale,"#474253",10);for(let i=0;i<7;i++){let a=i*TAU/7,dx=Math.cos(a)*.4*scale,dz=Math.sin(a)*.4*scale,top=y+(.7+.22*Math.sin(i*2))*scale;beam([x,y+.38*scale,z],[x+dx,top,z+dz],.035*scale,"#6ca49e");const c=i%3===0?"#b5d7b1":i%3===1?"#85bdac":"#5e9f9c";ell(x+dx,top,z+dz,.23*scale,.09*scale,.16*scale,c,7,3)}}
function lamp(x,y,z,scale=1){cyl(x,y+.045*scale,z,.22*scale,.09*scale,"#9489ad",12);cyl(x,y+.29*scale,z,.032*scale,.43*scale,"#a99ac1",10);cyl(x,y+.52*scale,z,.28*scale,.35*scale,lamps?"#ffdfa8":"#b5a8b9",12,.18*scale,1,lamps?.93:.05);ell(x,y+.37*scale,z,.10*scale,.05*scale,.1*scale,"#fff0c9",8,4,1,lamps?1:0)}
function speaker(x,y,z){box(x,y+.35,z,.46,.7,.47,"#38334b");box(x,y+.35,z-.245,.38,.6,.02,"#201f38");for(let d of [.19,.08]){let Y=y+(d>.1?.28:.55);ell(x,Y,z-.26,d,d,.03,"#766b85",12,5);ell(x,Y,z-.29,d*.55,d*.55,.025,"#302a45",10,5)}}
function flower(x,y,z){cyl(x,y+.08,z,.095,.16,"#c293bc",10,.07,1,.1);beam([x,y+.12,z],[x,y+.36,z],.052,"#e8b2cf",1,.18);for(let i=0;i<5;i++){let a=i*TAU/5;ell(x+.13*Math.cos(a),y+.37+Math.sin(i)*.015,z+.13*Math.sin(a),.105,.055,.105,"#f1a8cc",8,4,1,.3)}ell(x,y+.39,z,.074,.044,.074,"#faf0ce",9,4,1,.45)}
function board(x,y,z){ell(x,y,z,.25,.075,1.1,"#332d47",10,4);ell(x,y+.055,z,.21,.025,.91,"#997da9",10,4,1,.15);for(let i of [-.62,.62])box(x,y-.09,z+i,.34,.08,.2,"#a4e4e3",1,.7)}
function scene(){
 op=[];tr=[];dest=op;xf=null;
 // coast and water
 for(let zi=-11;zi<12;zi++)for(let xi=-14;xi<14;xi++){let z=zi*5-35,x=xi*5,c=["#437994","#4a8299","#568fa7","#3f738b"][(xi*13+zi*17+4000)%4];quad([x,-.48,z],[x,-.48,z+5],[x+5,-.48,z+5],[x+5,-.48,z],c,1,0,2)}
 for(let j=0;j<34;j++){let z=-10-j*2.2;for(let i=0;i<5;i++){let x=-32+i*15+(j%3)*2.1;flat(x,-.406,z,8+(j%4),.06,"#afd8dc",.22,.25)}}
 // horizon islands and moons
 for(let i=0;i<9;i++){let x=-70+i*17,z=-65-(i%3)*6;ell(x,.05,z,10+((i*3)%6),1.4+(i%4)*.5,3.6,"#6c678d",9,3)}
 if(time==="night"){ell(-20,17,-70,3,3,.4,"#eee8d9",24,10,1,1);ell(1,14,-74,1.7,1.7,.3,"#98d7e2",18,8,1,1);for(let i=0;i<34;i++){let x=-65+(i*29%130),y=12+(i*17%32);ell(x,y,-78,.045+(i%4)*.023,.045+(i%4)*.023,.03,"#e1dbec",5,3,1,1)}}else{ell(time==="sunset"?-12:-31,time==="sunset"?9:22,-74,4.2,4.2,.5,time==="sunset"?"#fac5af":"#fff0cd",24,10,1,1)}
 // beach & promenade
 flat(0,-.16,0,70,24,"#d2b5b9");box(0,-.14,1,40,.28,14,"#a3a2b5");box(0,.02,-6.15,41,.13,1.2,"#c4b9c7");
 for(let i=-17;i<=17;i++)flat(i*1.2,.07,-6.1,.04,1.05,"#847f9d");
 for(let i=-2;i<3;i++){let x=i*8.8+1.5,z=-10.6; if(i===0)continue; palm(x,0,z,i%2===0?1.1:.85)}
 // workshop directly beneath residence
 box(0,.12,0,14.25,.25,10.3,"#5d566f");box(0,3.24,0,14.4,.34,10.4,"#9c92b0");box(0,1.62,4.98,14,.18, .16,"#88829e");
 for(let x of [-6.9,6.9])for(let z of [-4.9,4.9])box(x,1.65,z,.21,3.2,.21,"#77758d");
 for(let x of [-4.7,4.7]){box(x,1.65,4.88,4.2,3.25,.14,"#605b76");box(x,.85,3.9,3.6,.18,1.0,"#877a92");for(let dx of [-1.5,1.5])box(x+dx,.48,3.9,.12,.8,.75,"#4c485e")}
 // Workbench objects, Thornscript as display placeholder in Lance's workshop (not duplicating)
 group(-4.8,1.02,3.9,0,()=>{for(let i=0;i<4;i++){box(-1.1+i*.65,.12,0,.38,.24,.4,"#a7b4bd");box(-1.1+i*.65,.28,0,.28,.08,.3,"#bce2d7",1,.4)}});group(4.7,1.65,4.55,90,()=>board(0,0,0));
 for(let i=0;i<4;i++)box(-5+i*3.3,2.99,-.1,2.4,.045,.12,"#b7d9e3",1,.75);
 // ground side deck & greenhouse
 greenhouse();
 // bedroom platform / flooring
 box(0,floor-.12,0,14.15,.24,10.15,"#b1a0ba");
 for(let i=0;i<20;i++){let x=-6.65+i*.7;flat(x,floor+.003,0,.688,9.93,i%4===0?"#bcafc8":i%4===1?"#c6b8ce":i%4===2?"#c0b3c8":"#c9bfce")}
 // baseboards, walls (end walls solid lower, glass clerestory) 
 for(let x of [-7,7]){
  box(x,floor+.67,0,.16,1.34,10,"#b6a5be");
  quad([x,floor+1.34,-5],[x,roofY(-5),-5],[x,roofY(5),5],[x,floor+1.34,5],"#9cb8d1",.18,.12);
  beam([x,floor+1.36,-5],[x,floor+1.36,5],.10,pearl);
  for(let z of [-5,-2.5,0,2.5,5])beam([x,floor,z],[x,roofY(z),z],.09,pearl);
  beam([x,roofY(-5),-5],[x,roofY(5),5],.17,steel)
 }
 // ocean facade + opening: doorway x -1.15 to 1.15
 for(let x of [-7,-4.7,-2.36,-1.15,1.15,3.1,5.05,7])beam([x,floor,-5],[x,high(),-5],.115,pearl);
 for(let [a,b] of [[-7,-4.7],[-4.7,-2.36],[-2.36,-1.15],[1.15,3.1],[3.1,5.05],[5.05,7]])quad([a,floor+.05,-5],[b,floor+.05,-5],[b,high()-.05,-5],[a,high()-.05,-5],glass,.17,.18)
 quad([-1.15,floor+2.6,-5],[1.15,floor+2.6,-5],[1.15,high(),-5],[-1.15,high(),-5],glass,.14,.1);
 beam([-1.15,floor+2.6,-5],[1.15,floor+2.6,-5],.10,steel);
 beam([-7,high(),-5],[7,high(),-5],.20,steel);
 beam([-7,floor+.08,-5],[7,floor+.08,-5],.075,pearl);
 // door panels slide sideways
 let l=door?-2.30:-1.15,r=door?2.30:1.15;
 for(let [a,b] of [[l,l+1.15],[r-1.15,r]]){quad([a,floor+.05,-5.02],[b,floor+.05,-5.02],[b,floor+2.58,-5.02],[a,floor+2.58,-5.02],glass,.27,.15);beam([a,floor+.04,-5.02],[a,floor+2.56,-5.02],.065,pearl);beam([b,floor+.04,-5.02],[b,floor+2.56,-5.02],.065,pearl);box((a+b)/2,floor+1.1,-4.96,.04,.25,.05,"#77798f")}
 // greenhouse side glass
 for(let x=-7;x<7;x+=2){quad([x,floor+.15,5],[x+2,floor+.15,5],[x+2,low()-.06,5],[x,low()-.06,5],"#b4dece",.19,.12);beam([x,floor,5],[x,low(),5],.115,pearl)}
 beam([-7,low(),5],[7,low(),5],.17,steel);beam([-7,floor+.13,5],[7,floor+.13,5],.20,pearl);
 // actual slanted roof / repeated angled ribs. In explore view the roof is solid and camera stays underneath.
 for(let x=-7;x<=7;x+=2.0)beam([x,high(),-5.18],[x,low(),5.18],.13,"#9693aa");
 if(view!=="exterior"||roofVisible){
  for(let i=0;i<7;i++){let a=-7+i*2,b=a+2,co=i%2?"#c2b9cd":"#b8b0c6";quad([a,high()+.10,-5.2],[a,low()+.10,5.2],[b,low()+.10,5.2],[b,high()+.10,-5.2],co,1,.06);
  // underside (opposite normal)
  quad([b,high()+.06,-5.2],[b,low()+.06,5.2],[a,low()+.06,5.2],[a,high()+.06,-5.2],"#d1c8d8",1,.08)}
 }
 // luminous slender ceiling strips
 for(let x of [-4.9,4.9])beam([x,roofY(-3)-.13,-3],[x,roofY(3)-.13,3],.055,lamps?"#ffe3d1":"#7b768e",1,lamps?.95:0);
 // balcony deck and rail
 box(0,floor-.12,-6.65,14.12,.24,3.27,"#a9a0b4");
 for(let i=0;i<18;i++)flat(-6.65+i*.78,floor+.012,-6.63,.76,3.17,i%2?"#baa5bb":"#c0b1c6");
 for(let x=-7;x<7;x+=2){quad([x,floor+.09,-8.24],[x+2,floor+.09,-8.24],[x+2,floor+1.13,-8.24],[x,floor+1.13,-8.24],glass,.24,.12);beam([x,floor,-8.24],[x,floor+1.14,-8.24],.085,steel)}
 beam([-7,floor+1.16,-8.25],[7,floor+1.16,-8.25],.10,pearl);
 for(let x of [-7,7]){quad([x,floor+.1,-8.24],[x,floor+.1,-5],[x,floor+1.13,-5],[x,floor+1.13,-8.24],glass,.22,.15);beam([x,floor+1.16,-8.24],[x,floor+1.16,-5],.11,pearl)}
 for(let x of [-4.9,4.9]){cyl(x,floor+.09,-6.65,.62,.18,"#8f91ad",12);ell(x,floor+.22,-6.65,.57,.17,.52,x<0?"#efb8d1":"#ace0dc",12,5)}
 plant(-6.5,floor,-7.2,.85);plant(6.5,floor,-7.2,.85);
 // internal mats and decorative details
 flat(0,floor+.025,2.5,2.5,2.2,"#a79dbb");for(let i=0;i<6;i++)flat(0,floor+.028,1.58+i*.36,2.28,.065,"#dfccd9");
 // entry landing and stairs, cutaway indication along exterior side 
 for(let i=0;i<17;i++){let z=4.6-i*.43;box(-7.85,.11+i*.19,z,1.18,.23,.47,"#a298af")}
 beam([-8.45,.5,4.7],[-8.45,4.38,-2.25],.10,steel);for(let i=0;i<17;i+=4)beam([-8.45,.24+i*.19,4.6-i*.43],[-8.45,1.04+i*.19,4.6-i*.43],.075,steel);
 box(-7.85,floor-.12,-2.65,1.4,.24,1.2,"#a99bb3");
 // furniture and selection outline
 for(let i=0;i<furniture.length;i++){let f=furniture[i];group(f.x,floor,f.z,f.r,()=>{if(i===0)bed();if(i===1)vanity();if(i===2)cabinet();if(i===3)sofa();if(i===4)table();if(i===5)crt();if(i===6)shelf();if(i===7){plant(0,0,-.25,1.7);plant(.3,0,.35,.9)}if(i===8){box(0,.27,0,.8,.54,.75,"#9b90b0");lamp(0,.55,0,1.05)}
 if(i===selected&&view!=="exterior"&&!$("inspector").hidden){let a=f.w/2+.12,b=f.d/2+.12;for(let [p,q] of [[[ -a,.045,-b],[a,.045,-b]],[[a,.045,-b],[a,.045,b]],[[a,.045,b],[-a,.045,b]],[[-a,.045,b],[-a,.045,-b]]])beam(p,q,.025,"#f4e1a7",1,1);}
 }) }
 gl.bindBuffer(gl.ARRAY_BUFFER,bOpaque);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(op),gl.STATIC_DRAW);needBuild=false;
}
function palm(x,y,z,s){let p=[x,y,z];for(let i=1;i<=5;i++){let n=[x+.3*s*Math.sin(i*.4),y+i*.7*s,z+.15*s*i];beam(p,n,.15*s,"#857b8e");p=n}for(let k=0;k<7;k++){let a=k*TAU/7,tip=[p[0]+Math.cos(a)*1.55*s,p[1]-.48*s,p[2]+Math.sin(a)*1.55*s],mid=[p[0]+Math.cos(a)*.7*s,p[1]+.25*s,p[2]+Math.sin(a)*.7*s];tri(p,[mid[0]+Math.sin(a)*.27*s,mid[1],mid[2]-Math.cos(a)*.27*s],tip,"#719b9f");tri(p,tip,[mid[0]-Math.sin(a)*.27*s,mid[1],mid[2]+Math.cos(a)*.27*s],"#9ab6ac")}}
function greenhouse(){
 const metal="#78969f", glow="#abffef";
 box(0,.08,9.42,13.7,.24,8.35,"#525774");
 for(let i=-9;i<=9;i++)flat(i*.7,.209,9.42,.674,8.15,i%2?"#766e91":"#9287a5");
 function rim(r,y,w,c,e){for(let i=0;i<48;i++){
 let p=t=>[Math.cos(t)*r,y,9.7+Math.sin(t)*r*.83];beam(p(i*TAU/48),p((i+1)*TAU/48),w,c,1,e)}}
 disk(0,.235,9.7,3.32,2.76,"#282e52");
 rim(3.31,.27,.08,metal,0);rim(3.14,.32,.22,"#d8c7db",0);rim(2.99,.31,.055,glow,.8);
 flat(0,.30,9.7,5.96,4.96,"#205e80");
 for(let j=0;j<12;j++){let t=j*TAU/12;cyl(3.14*Math.cos(t),.446,9.7+2.61*Math.sin(t),.06,.03,"#ffdd95",8,.06,1,1)}
 function bloom(x,y,z,h,k){
 const hue=["#f496cf","#9cfeef","#c9a4ff"][k];
 for(let i=0;i<9;i++){
 let a=i*2.4+k,dx=Math.cos(a),dz=Math.sin(a),r=h*(.22+.06*(i%3)),H=h*(.27+.13*(i%4)),side=h*.102;
 let p=[x,y,z],q=[x+dx*r,y+H,z+dz*r],mid=[x+dx*r*.7,y+H*.44,z+dz*r*.7],l=[mid[0]+dz*side,mid[1],mid[2]-dx*side],b=[mid[0]-dz*side,mid[1],mid[2]+dx*side];
 quad(p,l,q,mid,i%2?"#4ca496":"#347f8e");quad(p,mid,q,b,i%2?"#7ed8be":"#629bb9");
 if(i%3===0)beam(mid,q,.013,glow,1,.42)
 }
 let top=[x+.1,y+h,z];beam([x,y,z],top,.034,"#71b7b0");
 if(k===1){cyl(x+.1,y+h,z,h*.22,.23,"#49b5b6",10,.06);for(let i=-2;i<=2;i++)beam([x+.1+i*.09,y+h-.08,z],[x+.1+i*.11,y+h-.32+.08*Math.cos(i*2),z],.022,hue,1,.9)}
 else for(let i=0;i<6;i++){let a=i*TAU/6;ell(x+.1+.145*Math.cos(a),y+h+.04,z+.145*Math.sin(a),.106,k?.19:.074,.106,hue,6,3,1,.62)}
 ell(x+.1,y+h+.1,z,.105,.12,.105,"#fff3b7",7,4,1,1)
 }
 for(let s of [-1,1]){
 box(5.18*s,.36,9.5,2.48,.35,7.1,metal);flat(5.18*s,.542,9.5,2.32,6.96,"#233952");
 for(let i=0;i<7;i++){bloom(s*(5.48+.32*Math.sin(i)),.55,6.5+i,1.24+.64*Math.sin(i*4+s),i%3);bloom(s*4.35,.55,6.78+i,.72+.28*Math.cos(i),2-i%3)}
 for(let i=0;i<4;i++)bloom(s*(1.1+i*.8),.22,12.86,1+.55*Math.sin(i+s),i%3)
 }
 for(let z of [5.3,7.3,9.4,11.5,13.6]){
 for(let x of [-6.7,6.7]){beam([x,.2,z],[x,2.8,z],.096,metal);beam([x,2.8,z],[0,3.9,z],.07,metal)}
 }
 for(let x of [-6.7,0,6.7]){let h=x?2.8:3.9;beam([x,h,5.3],[x,h,13.6],.08,metal)}
 for(let x of [-6.7,6.7]){
 quad([x,.22,5.3],[x,.22,13.6],[x,2.8,13.6],[x,2.8,5.3],glass,.14);
 quad([x,2.8,5.3],[x,2.8,13.6],[0,3.9,13.6],[0,3.9,5.3],glass,.09)
 }
}
function bed(){
 box(0,.23,0,3.7,.46,3.35,"#766b90");box(0,.48,0,3.5,.17,3.15,"#e3d8e4");box(0,.63,.18,3.39,.18,2.56,"#dbb4d0");box(0,.75,.83,3.42,.12,1.5,"#a6cad0");
 for(let i=0;i<6;i++)box(0,.817,.16+i*.24,3.40,.018,.045,"#c9e0de");box(0,.65,-1.55,3.8,.85,.16,"#a99db8");for(let x of [-.85,.85]){box(x,.72,-1.04,1.42,.30,.72,x<0?"#f0c6da":"#b6a3d2");box(x,.865,-1.04,1.28,.035,.59,x<0?"#f8d9e7":"#cbbae3")}
 box(1.23,.83,.45,.65,.07,.75,"#e3c7dd");box(1.23,.875,.45,.57,.025,.64,"#f5dbe6");
}
function vanity(){
 box(0,.68,0,2.6,.16,1.15,"#f0bdd8");for(let x of [-.99,.99]){box(x,.31,0,.37,.61,.95,"#bba4c9");for(let z of [-.38,.04,.4])box(x,.32,z,.24,.06,.09,"#e8d3e5")}
 box(0,1.30,.42,1.65,1.0,.08,"#957fae");box(0,1.30,.365,1.48,.84,.025,"#bde3e4",1,.17);
 for(let x of [-.73,.73])beam([x,.89,.32],[x,1.71,.32],.05,lamps?"#fff0d8":"#c4b8d0",1,lamps?1:.08);
 for(let i=0;i<8;i++){let x=-1.03+(i%4)*.2,z=-.29+Math.floor(i/4)*.22;cyl(x,.85,z,.065,.24,i%3===0?"#b6d8d8":i%3===1?"#de9ec7":"#b0a1d0",8,.06);box(x,.99,z,.10,.06,.10,"#efe0e4")}
 box(.65,.81,-.10,.55,.08,.35,"#9b94b9");for(let i=0;i<5;i++)box(.43+i*.11,.875,-.1,.07,.05,.19,["#f2abc0","#f7e5af","#a9ded0","#b9abdc","#afd9ef"][i]);
 cyl(0,.23,-.75,.4,.46,"#926f9e",12);cyl(0,.5,-.75,.52,.13,"#e0b4d6",12);
}
function cabinet(){
 box(0,1.07,0,2.15,2.14,.96,"#4d475f");for(let yy of [.49,1.06,1.64]){box(0,yy,-.12,2.05,.10,.99,"#867b9b");for(let i=0;i<6;i++){let x=-.85+i*.21, H=.26+(i%3)*.08;box(x,yy+.08+H/2,-.41,.16,H,.16,["#d0b3c9","#729da9","#a49ac1","#d5c7d5"][i%4])}}
 ell(.68,1.88,-.23,.21,.25,.21,"#9fcad3",10,6,1,.12);cyl(.67,1.19,-.20,.23,.1,"#a4a1bf",10);box(0,.26,-.52,1.9,.33,.05,"#756a88");box(0,.26,-.58,.29,.045,.04,"#cec3d6");
}
function sofa(){box(0,.21,0,3.4,.42,1.25,"#6b8b9c");box(0,.45,.45,3.4,.62,.32,"#94b6c0");for(let x of [-1.45,1.45])box(x,.48,0,.33,.55,1.22,"#a8ccd0");for(let i=-1;i<=1;i++){box(i*.89,.52,-.12,.85,.19,.83,"#b5d2d4");box(i*.89,.68,.34,.83,.38,.22,"#b0c7cd")}box(-1.03,.83,.23,.58,.47,.23,"#e6bbd2");box(1.05,.82,.23,.60,.42,.23,"#b4a0cd");}
function table(){for(let x of [-.55,.55])for(let z of [-.38,.38])beam([x,.02,z],[x*.85,.44,z*.9],.11,"#797b98");cyl(0,.48,0,.73,.12,"#c3e2df",16,.73,1,.12);cyl(0,.558,0,.4,.025,"#a19ab6",14);box(-.14,.595,.1,.37,.04,.27,"#c2a5cf");cyl(.28,.65,-.14,.09,.14,"#efd8dc",10,.10);}
function crt(){box(0,.31,0,2.8,.62,1.0,"#827591");box(0,.72,0,2.8,.12,1.04,"#c0b4c8");box(0,1.12,0,1.15,.76,.85,"#a49ab4");box(0,1.12,-.44,.92,.58,.05,"#34344d");box(0,1.12,-.473,.81,.47,.02,time==="night"?"#85bfc5":"#8e8aaf",1,.55);for(let i=0;i<5;i++)box(0,.93+i*.085,-.489,.78,.012,.012,"#d7dbec",1,.22);speaker(-.98,.79,0);speaker(.98,.79,0);box(0,.32,-.51,.9,.18,.05,"#3a354e");for(let i=0;i<4;i++)box(-.2+i*.14,.32,-.549,.08,.03,.01,"#bde9d3",1,.8)}
function shelf(){box(0,.5,0,3.3,.16,.7,"#d0b9d0");for(let x of [-1.4,1.4])box(x,.25,0,.095,.45,.58,"#8e849f");flower(.48,.59,-.04);for(let i=0;i<3;i++){cyl(-.78+i*.23,.69,.02,.1,.17,["#abd5dd","#b8add5","#e6c3d6"][i],10,.13,1,.12)}box(1.06,.64,.06,.32,.11,.29,"#857caa");box(1.06,.715,.06,.24,.04,.21,"#d1c0db")}
function avatar(){
 const arr=[];dest=arr;xf=null;let t=player.walk,sw=Math.sin(t*7)*.22,moving=player.moving?1:0;
 group(player.x,floor,player.z,player.face*180/Math.PI,()=>{
  disk(0,.019,0,.36,.29,"#51435f",1,.05,18);
  let y=.95+Math.abs(sw)*.14*moving;
  // low-poly Fiji stand-in: chunky platform boots, violet/pink bob and flower clip
  for(let i of [-1,1]){let z=i*sw*moving;
   beam([i*.125,.62,0],[i*.14,.34,z],.14,"#5d5182");
   beam([i*.14,.34,z],[i*.145,.15,z*.9],.145,"#3e385c");
   box(i*.145,.115,z*.9-.07,.24,.18,.34,"#434560");
   box(i*.145,.055,z*.9-.07,.26,.08,.36,"#c9b4d3");
  }
  cyl(0,.66,0,.26,.18,"#69547e",8,.22);
  cyl(0,y,0,.235,.52,"#c893bc",8,.32);
  box(0,y+.03,-.23,.30,.33,.06,"#ead4ec");box(0,y-.14,.04,.5,.12,.36,"#937bb0");
  for(let i of [-1,1]){let z=-i*sw*moving;beam([i*.28,y+.18,0],[i*.37,y-.11,z*.4],.17,"#b29bd0");beam([i*.37,y-.11,z*.4],[i*.37,y-.31,z],.13,"#ddbace");ell(i*.37,y-.34,z,.085,.10,.08,"#f4c7ba",8,4)}
  cyl(0,y+.32,0,.095,.14,"#f0c6bd",8);
  ell(0,y+.57,0,.30,.34,.27,"#b780bd",10,6);
  ell(0,y+.52,-.09,.245,.255,.229,"#f3c6c1",10,5);
  ell(0,y+.71,-.03,.29,.18,.28,"#d19acb",10,5);
  for(let i of [-1,1]){ell(i*.235,y+.47,.035,.105,.29,.26,i<0?"#d192c6":"#aa86cc",9,5);ell(i*.092,y+.55,-.291,.033,.045,.014,"#523d6b",7,4)}
  for(let i=0;i<5;i++){let a=i*TAU/5;ell(.25+Math.cos(a)*.055,y+.73+Math.sin(a)*.055,-.13,.055,.045,.03,"#f6dbab",6,3,1,.25)}ell(.25,y+.73,-.166,.028,.028,.018,"#f3a7c7",7,3,1,.3);
  box(0,y+.34,.24,.25,.22,.10,"#8d8eac");
 });
 dest=op;return arr;
}
function matmul(a,b){let c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[i*4+j]+=a[k*4+j]*b[i*4+k];return c}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function look(eye,at){let z=norm(sub(eye,at)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function drawBuffer(buf,count){gl.bindBuffer(gl.ARRAY_BUFFER,buf);let offset=0;for(let i=0;i<4;i++){const size=[3,3,4,2][i];gl.enableVertexAttribArray(attrs[i]);gl.vertexAttribPointer(attrs[i],size,gl.FLOAT,false,48,offset);offset+=size*4}gl.drawArrays(gl.TRIANGLES,0,count)}
const palettes={morning:{sky:"#aac9dc",sun:[.64,.62,.59],amb:[.72,.79,.82]},sunset:{sky:"#827baf",sun:[.54,.38,.31],amb:[.60,.54,.70]},night:{sky:"#242b50",sun:[.12,.22,.37],amb:[.39,.40,.59]}};
function cam(){
 if(view==="garden"){let d=dist;return {eye:[Math.sin(yaw)*d*Math.cos(pitch),.5+d*Math.sin(pitch),9.7+Math.cos(yaw)*d*Math.cos(pitch)],target:[0,.5,9.7]}}
 if(view==="exterior"){let target=[0,3.0,1.9];let d=dist;return {eye:[target[0]+Math.sin(yaw)*Math.cos(pitch)*d,target[1]+Math.sin(pitch)*d,target[2]+Math.cos(yaw)*Math.cos(pitch)*d],target}}
 let target=[player.x,floor+1.15,player.z];let d=dist;
 let eye=[target[0]+Math.sin(yaw)*Math.cos(pitch)*d,target[1]+.55+Math.sin(pitch)*d,target[2]+Math.cos(yaw)*Math.cos(pitch)*d];
 // Keep follow camera in room and below sloped ceiling. On balcony the view is unobstructed.
 eye[0]=clamp(eye[0],-6.75,6.75);eye[2]=clamp(eye[2],-8.05,4.72);
 if(eye[2]>=-5.1)eye[1]=Math.min(eye[1],roofY(eye[2])-.32);
 eye[1]=Math.max(floor+.6,eye[1]);if(Math.hypot(eye[0]-target[0],eye[2]-target[2])<.3)eye[2]=target[2]+.34;
 return {eye,target}
}
function fits(x,z){if(x< -6.63||x>6.63||z< -7.94||z>4.63)return false;
 if(z< -4.65&&z> -5.35&&(!door||Math.abs(x)> .88))return false;
 for(let [i,f] of furniture.entries()){let sw=f.r%180===0?f.w:f.d,sd=f.r%180===0?f.d:f.w;
  if(Math.abs(x-f.x)<sw/2+.22&&Math.abs(z-f.z)<sd/2+.22){if(Math.abs(player.x-f.x)>=sw/2+.22||Math.abs(player.z-f.z)>=sd/2+.22)return false;
  // allow escaping a moved item overlap but not moving deeper into it
  if(Math.hypot(x-f.x,z-f.z)<Math.hypot(player.x-f.x,player.z-f.z))return false;
  }
 }
 return true;
}
let last=performance.now(),fps=0;function loop(now){
 const dt=Math.min((now-last)/1000,.05);last=now;tm+=dt;
 if(view!=="exterior"&&view!=="garden"){
 let x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),z=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);player.moving=x!==0||z!==0;
 if(player.moving){let a=Math.hypot(x,z);x/=a;z/=a;let dx=(x*Math.cos(yaw)+z*Math.sin(yaw))*dt*2.65,dz=(-x*Math.sin(yaw)+z*Math.cos(yaw))*dt*2.65;
 if(fits(player.x+dx,player.z))player.x+=dx;if(fits(player.x,player.z+dz))player.z+=dz;player.face=Math.atan2(-dx,-dz);player.walk+=dt;
 }
 }else{if(keys.a||keys.arrowleft)yaw+=dt*.9;if(keys.d||keys.arrowright)yaw-=dt*.9;}
 let dpr=Math.min(devicePixelRatio||1,1.5),width=Math.max(1,Math.floor(canvas.clientWidth*dpr*.86)),height=Math.max(1,Math.floor(canvas.clientHeight*dpr*.86));if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 gl.viewport(0,0,width,height);const p=palettes[time],sky=C(p.sky);gl.clearColor(...sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);
 if(needBuild)scene();
 const {eye,target}=cam();let projection=perspective((view==="exterior"?51:67)*Math.PI/180,width/height,.06,180);if(!$("inspector").hidden&&innerWidth>850)projection[8]=.20;let vp=matmul(projection,look(eye,target));
 gl.uniform1f(uniforms.uPool,+$("pool").value);gl.uniform1f(uniforms.uFlow,+$("flow").value);gl.uniform3fv(uniforms.uTint,C($("tint").value));gl.uniformMatrix4fv(uniforms.uVP,false,vp);gl.uniform1f(uniforms.uT,tm);gl.uniform3fv(uniforms.uSky,sky);gl.uniform3fv(uniforms.uSun,p.sun);gl.uniform3fv(uniforms.uAmbient,p.amb);gl.uniform3fv(uniforms.uCam,eye);gl.uniform1f(uniforms.uLamp,lamps?1:0);gl.uniform1f(uniforms.uDay,time==="night"?0:1);gl.uniform3fv(uniforms.uLamp1,[furniture[8].x,floor+1.1,furniture[8].z]);gl.uniform3fv(uniforms.uLamp2,[furniture[1].x,floor+1.2,furniture[1].z]);
 drawBuffer(bOpaque,op.length/12);
 if(view!=="exterior"){let ch=avatar();gl.bindBuffer(gl.ARRAY_BUFFER,bChar);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ch),gl.DYNAMIC_DRAW);drawBuffer(bChar,ch.length/12)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);let sorted=tr.slice().sort((a,b)=>dot(sub(b.p,eye),sub(b.p,eye))-dot(sub(a.p,eye),sub(a.p,eye))),trans=new Float32Array(sorted.length*36);for(let i=0;i<sorted.length;i++)trans.set(sorted[i].v,i*36);gl.bindBuffer(gl.ARRAY_BUFFER,bTrans);gl.bufferData(gl.ARRAY_BUFFER,trans,gl.DYNAMIC_DRAW);drawBuffer(bTrans,trans.length/12);gl.depthMask(true);
 if((fps++%12)===0){drawPlan();updateHUD()}
 requestAnimationFrame(loop);
}
function updateHUD(){
 $("instructions").hidden=view==="garden"||view==="exterior";
 if(view==="garden"){$("location").textContent="GREENHOUSE  /  MOONPOOL";$("hint").textContent="Drag to orbit · Scroll to zoom · Explore to return to Fiji";return}const at=player.z<-5.3?"OCEAN BALCONY":player.z>3.3?"GREENHOUSE OVERLOOK":"UPPER RESIDENCE";$("location").textContent=view==="exterior"?"LANCE'S WORKSHOP / UPPER RESIDENCE":at;let f=furniture[6],near=Math.hypot(player.x-f.x,player.z-f.z)<2.1;
 $("hint").textContent=view==="exterior"?"Drag to orbit · Scroll to zoom · Sloped glass residence over workshop.":near?"E · Examine the little pink glass flower.":player.z<-5.3?"Ocean-facing balcony · Turn back to see the high glass façade.":player.z>3.3?"Look through the lower glass wall toward the moonpool.":"Walk through the central glass opening to the balcony.";
}
function setView(v){view=v;for(let b of document.querySelectorAll("[data-view]"))b.classList.toggle("active",b.dataset.view===v);if(v==="exterior"){yaw=2.28;pitch=.47;dist=31}else if(v==="ocean"){player.x=0;player.z=-6.5;yaw=0;pitch=.11;dist=3.1;player.face=0}else if(v==="garden"){player.x=.15;player.z=4.34;yaw=Math.PI;pitch=.49;dist=4.55;player.face=Math.PI}else{player.x=.1;player.z=1.7;yaw=.38;pitch=.24;dist=4.6;player.face=0}needBuild=true;updateHUD()}
function notify(msg){const m=$("message");m.textContent=msg;m.hidden=false;clearTimeout(notify.t);notify.t=setTimeout(()=>m.hidden=true,2800)}
function action(){let f=furniture[6];if(view!=="exterior"&&Math.hypot(player.x-f.x,player.z-f.z)<2.1)notify("A little pink glass flower. How long has that been there?");else if(view!=="exterior"&&Math.abs(player.z+5)<1.7&&Math.abs(player.x)<2){door=!door;$("door").checked=door;needBuild=true;notify(door?"Balcony door open":"Balcony door closed")}}
for(let b of document.querySelectorAll("[data-view]"))b.onclick=()=>setView(b.dataset.view);
for(let b of document.querySelectorAll("[data-time]"))b.onclick=()=>{time=b.dataset.time;for(let o of document.querySelectorAll("[data-time]"))o.classList.toggle("active",o===b);needBuild=true};
$("lamps").onchange=e=>{lamps=e.target.checked;needBuild=true};$("door").onchange=e=>{door=e.target.checked;needBuild=true};$("roofShow").onchange=e=>{roofVisible=e.target.checked;needBuild=true;if(!roofVisible&&view!=="exterior")setView("exterior")};
$("roofSlope").oninput=e=>{slope=+e.target.value;$("slopeRead").textContent=Math.round(Math.atan(slope/10)*180/Math.PI)+"°";needBuild=true};
function panel(open){$("inspector").hidden=!open;$("panelToggle").setAttribute("aria-expanded",String(open));$("home").style.right=open&&innerWidth>650?"345px":"23px";needBuild=true}
$("panelToggle").onclick=()=>panel($("inspector").hidden);$("closePanel").onclick=()=>panel(false);$("home").onclick=()=>setView(view);
if(innerWidth<650)panel(false);
let select=$("furniture");defaults.forEach((f,i)=>{let o=document.createElement("option");o.value=i;o.textContent=f.name;select.appendChild(o)});
function bounds(f){let w=f.r%180===0?f.w:f.d,d=f.r%180===0?f.d:f.w;return [6.8-w/2,4.85-d/2]}
function sync(){let f=furniture[selected];let [bx,bz]=bounds(f);$("posX").min=-bx;$("posX").max=bx;$("posZ").min=-bz;$("posZ").max=bz;$("posX").value=f.x;$("posZ").value=f.z;$("xRead").textContent=f.x.toFixed(1);$("zRead").textContent=f.z.toFixed(1);select.value=selected;needBuild=true;drawPlan()}
function move(x,z){let f=furniture[selected],[bx,bz]=bounds(f);f.x=clamp(Math.round(x*10)/10,-bx,bx);f.z=clamp(Math.round(z*10)/10,-bz,bz);sync();$("layoutStatus").textContent=overlaps(f)?"Furniture overlaps another item. Adjust its position.":"Layout changed · save to retain it in this browser."}
function overlaps(f){let a=f.r%180===0?f.w:f.d,b=f.r%180===0?f.d:f.w;return furniture.some(q=>q!==f&&Math.abs(q.x-f.x)<(a+(q.r%180===0?q.w:q.d))/2&&Math.abs(q.z-f.z)<(b+(q.r%180===0?q.d:q.w))/2)}
select.onchange=e=>{selected=+e.target.value;sync();$("layoutStatus").textContent="Move the selected piece using sliders or the plan."};
$("posX").oninput=e=>move(+e.target.value,furniture[selected].z);$("posZ").oninput=e=>move(furniture[selected].x,+e.target.value);
$("rotate").onclick=()=>{let f=furniture[selected];f.r=(f.r+90)%360;move(f.x,f.z)};
$("reset").onclick=()=>{furniture=structuredClone(defaults);sync();$("layoutStatus").textContent="Original arrangement restored. Save to keep it."};
$("save").onclick=()=>{try{localStorage.setItem("cg-res01-layout-v1",JSON.stringify(furniture));$("layoutStatus").textContent="Arrangement saved on this device.";notify("Layout saved")}catch(e){notify("Browser storage unavailable")}};
const plan=$("plan"),ctx=plan.getContext("2d"),sx=18,sy=33,scale=17.4;
function drawPlan(){ctx.clearRect(0,0,280,180);ctx.fillStyle="#2e4357";ctx.fillRect(sx,7,14*scale,25);ctx.fillStyle="#25283c";ctx.fillRect(sx,sy,14*scale,10*scale*.76);ctx.strokeStyle="#819ab4";ctx.strokeRect(sx,sy,14*scale,10*scale*.76);const conv=(x,z)=>[sx+(x+7)*scale,sy+(z+5)*scale*.76];for(let [i,f] of furniture.entries()){let [x,y]=conv(f.x,f.z),w=f.r%180===0?f.w:f.d,d=f.r%180===0?f.d:f.w;ctx.fillStyle=f.color;ctx.globalAlpha=i===selected?.95:.55;ctx.fillRect(x-w*scale/2,y-d*scale*.76/2,w*scale,d*scale*.76);ctx.globalAlpha=1;if(i===selected){ctx.strokeStyle="#fff2b4";ctx.lineWidth=1.5;ctx.strokeRect(x-w*scale/2,y-d*scale*.76/2,w*scale,d*scale*.76)}}let [x,y]=conv(player.x,player.z);ctx.fillStyle="#fff4c7";ctx.beginPath();ctx.arc(x,y,3.5,0,TAU);ctx.fill();ctx.fillStyle="#b7e1d2";ctx.font="10px monospace";ctx.fillText("BALCONY",sx+92,22);ctx.fillRect(sx+5.85*scale,sy-1,2.3*scale,2);ctx.fillStyle="#a9d6c6";ctx.fillRect(sx,sy+10*scale*.76+2,14*scale,9)}
plan.addEventListener("pointerdown",e=>{let r=plan.getBoundingClientRect(),x=(e.clientX-r.left)*280/r.width,y=(e.clientY-r.top)*180/r.height;move((x-sx)/scale-7,(y-sy)/(scale*.76)-5)});
window.addEventListener("keydown",e=>{if(["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName))return;let k=e.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","e"," "].includes(k)){e.preventDefault();keys[k]=true;if(k==="e"&&!e.repeat)action()}});window.addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);window.addEventListener("blur",()=>keys={});
for(let b of document.querySelectorAll("[data-key]")){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.key]=false}
canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);document.activeElement.blur()});canvas.addEventListener("pointermove",e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*.006;pitch=clamp(pitch+(e.clientY-drag.y)*.004,view==="garden"?.15:view==="exterior"?.02:-.22,view==="garden"?1.45:view==="exterior"?1.25:.68);drag={x:e.clientX,y:e.clientY}});canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.addEventListener("wheel",e=>{e.preventDefault();dist=clamp(dist+e.deltaY*.007,view==="exterior"?12:1.8,view==="garden"?4.6:view==="exterior"?42:7.5)},{passive:false});
sync();setView("garden");requestAnimationFrame(loop);
