(() => {
const $ = s=>document.querySelector(s), $$ = s=>[...document.querySelectorAll(s)];
const world=$('#world'), front=$('#front'), wc=world.getContext('2d'), fc=front.getContext('2d');
const boards=$$('.board'), depart=$('#depart'), arrive=$('#arrive'), nav=$('#train');
const sky=$('#sky'),sc=sky.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const N=12, INTRO=1.5, SEG=1.35, OUT=2.1, TOTAL=INTRO+N*SEG+OUT;
let titles=[],train={},W,H,u,Wu,Hu,tall,SP,B,RAIL,titleX,setX,cur=0,p=0,vel=0,T=0,mx=0,my=0,photo={};

boards.forEach((b,i)=>{b.style.setProperty('--bg',BOARD[i][0]);b.style.setProperty('--ink',BOARD[i][1]);b.style.setProperty('--hi',BOARD[i][2])});
const btns=MONTHS.map((m,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',m);b.innerHTML=`<span aria-hidden="true">${m}</span>`;b.onclick=()=>goTo(i);nav.append(b);return b});

/* ---------- layout ---------- */
function layout(){
  W=innerWidth;H=$('#stage').clientHeight;tall=W/H<.95;
  u=tall?Math.min(W/600,H/1080):Math.min(H/900,W/1080);
  Wu=W/u;Hu=H/u;SP=Math.max(2300,Wu*1.55);
  RAIL=Hu-(tall?104:112);B=tall?Math.max(455,Hu*.44):RAIL-142;
  titleX=Wu*.05;setX=tall?Wu*.5:Wu*(Wu>1350?.685:.71);
  const dpr=Math.min(devicePixelRatio||1,2);
  for(const c of [world,front]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
  world.k=dpr*u;
  $('#ride').style.height=(TOTAL+1)*H+'px';
  const bw=tall?W*.92:Math.min(470,W*.355);
  $('#boards').style.setProperty('--bw',bw+'px');
  $('#boards').style.setProperty('--b',(Hu-RAIL+(tall?92:94))*u+'px');
  const iw=Math.max(W,H*1.5),ih=iw/1.5;
  photo={w:iw,h:ih,x:Math.min(0,Math.max(W-iw,W/2-iw*.509)),y:(H-ih)*(tall?.5:.82)};
  $$('.photo').forEach(e=>{Object.assign(e.style,{width:iw+'px',height:ih+'px',left:photo.x+'px',top:photo.y+'px'});
    e.style.setProperty('--iw',iw+'px');e.style.setProperty('--pf',tall?.07:.1);e.style.setProperty('--pt',tall?'80%':'79%')});
  sky.width=1200;sky.height=800;
  titles=MONTHS.map(m=>{const t=m.toUpperCase();wc.font='400 100px Dela';const M=wc.measureText(t);const maxH=tall?150:228;
    const s=Math.min(Wu*.9/M.width,maxH/M.actualBoundingBoxAscent);return{t,size:100*s,h:M.actualBoundingBoxAscent*s}});
  trainBox();
}
function trainBox(){const L=952,s=tall?Wu*.95/L:.94;train={s,L:L*s,x:(Wu-L*s)/2,y:RAIL}}
const winX=i=>{const car=Math.floor(i/4);return 34+car*304+[20,68,158,206][i%4]+22};

/* ---------- terrain ---------- */
const vn=x=>{const i=Math.floor(x),f=x-i,s=f*f*(3-2*f);return lerp(hash(i),hash(i+1),s)};
const ln=x=>{const i=Math.floor(x);return lerp(hash(i),hash(i+1),x-i)};
function height(layer,wx,depth){
  const m=clamp((wx-setX)/(SP*depth),0,N-1),i=Math.min(N-2,Math.floor(m)),f=smooth(.25,.75,m-i);
  const a=TERR[i][layer],b=TERR[i+1][layer],lift=lerp(a[0],b[0],f),amp=lerp(a[1],b[1],f),j=lerp(a[2],b[2],f),k=layer*31.7;
  const soft=vn(wx/310+k)*.7+vn(wx/120+k)*.3, sharp=ln(wx/200+k)*.66+ln(wx/72+k)*.26+ln(wx/29+k)*.08;
  return lift+amp*lerp(soft,sharp,j);
}
const stip=(()=>{const c=document.createElement('canvas');c.width=c.height=420;const x=c.getContext('2d');
  for(let i=0;i<30000;i++){const y=Math.pow(Math.random(),.55)*420;x.fillStyle=`rgba(0,0,0,${.25+Math.random()*.5})`;x.fillRect(Math.random()*420,y,1.5,1.5)}return c})();
let stipP;
function ridge(c,layer,depth,col){
  const cam=p*SP*depth;c.fillStyle=col;c.beginPath();c.moveTo(-10,Hu);
  for(let x=-10;x<=Wu+14;x+=7)c.lineTo(x,B-height(layer,x+cam,depth));
  c.lineTo(Wu+10,Hu);c.closePath();c.fill();
  stipP??=c.createPattern(stip,'repeat');const oy=B-[190,130,60][layer];
  c.save();c.clip();c.translate(-(cam%420),oy);c.globalAlpha=.2;c.fillStyle=stipP;c.fillRect(0,0,Wu+440,420);c.restore();
}
function tree(c,kind,x,y,s,col,i){
  c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=col;
  if(kind=='fir'){poly(c,col,-26,4,0,-60,26,4);poly(c,col,-21,-26,0,-84,21,-26);poly(c,col,-14,-54,0,-108,14,-54)}
  else if(kind=='round'){c.fillRect(-3,-44,6,50);disc(c,0,-66,28);disc(c,-18,-52,19);disc(c,19,-54,18)}
  else if(kind=='poplar'){c.beginPath();c.ellipse(0,-56,15,60,0,0,TAU);c.fill()}
  else if(kind=='cypress'){c.beginPath();c.moveTo(-13,4);c.quadraticCurveTo(-17,-62,0,-118);c.quadraticCurveTo(17,-62,13,4);c.fill()}
  else if(kind=='house'){const h=36+hash(i)*50,w=26+hash(i+4)*14;c.fillRect(-w,-h,w*2,h+30);poly(c,col,-w-6,-h,0,-h-30,w+6,-h);c.fillStyle='#ffd68a';for(let k=0;k<4;k++)if(hash(i+k)>.35)c.fillRect(-w+8+(k%2)*(w+2),-h+10+(k>1)*22,9,12)}
  else if(kind=='berg'){poly(c,'#fff',-34,3,-20,-24,2,-38,14,-20,36,3);poly(c,'#b9d6d6',2,-38,14,-20,36,3,8,3)}
  c.restore();
}

/* ---------- world ---------- */
function drawWorld(){
  const c=wc,P=clamp(p,0,N-1),i=Math.min(N-2,Math.floor(P)),f=smooth(.12,.88,P-i),col=k=>mixc(PRGB[i][k],PRGB[i+1][k],f);
  c.setTransform(world.k,0,0,world.k,0,0);
  const g=c.createLinearGradient(0,0,0,B+30);g.addColorStop(0,col(0));g.addColorStop(1,col(1));c.fillStyle=g;c.fillRect(0,0,Wu,Hu);
  // stars
  const st=Math.max(1-Math.abs(p-7)*1.4,smooth(9.4,10,p)*(1-.45*smooth(10.3,11,p)),0);
  if(st>0)for(let k=0;k<170;k++){const x=((hash(k)*Wu*1.2-p*60)%(Wu*1.2)+Wu*1.2)%(Wu*1.2),y=hash(k+400)*B;c.globalAlpha=st*(.35+.65*Math.abs(Math.sin(T*.7+k)))*(1-y/B*.7);c.fillStyle='#fff';c.fillRect(x,y,1+hash(k+9)*2.6,1+hash(k+9)*2.6)}
  c.globalAlpha=1;
  ridge(c,0,.28,col(2));ridge(c,1,.46,col(3));
  // month names stand between the hills
  const tb=tall?64:58;
  for(let k=Math.max(0,Math.floor(p-1));k<=Math.min(N-1,Math.ceil(p+1));k++){
    const x=titleX+(k-p)*SP*.78;if(x>Wu||x<-Wu*1.05)continue;const M=titles[k];c.font=`400 ${M.size}px Dela`;c.fillStyle=PAL[k][6];c.textBaseline='alphabetic';c.fillText(M.t,x,tb+M.h)}
  const D=.86,near=[];
  for(let k=0;k<N;k++){const d=p-k,x=setX+(k-p)*SP*D;if(Math.abs(x-setX)<Wu*.5+setX+460)near.push([k,d,x])}
  const cam=p*SP*D,mcol=col(4);
  // small scenery on the middle hills
  for(let k=Math.floor((cam-80)/88);k<(cam+Wu+80)/88;k++){
    if(hash(k*3.1)<.38)continue;const wx=k*88+hash(k)*60,m=clamp((wx-setX)/(SP*D),0,N-1),mi=Math.round(m),kind=TREE[mi];
    if(kind=='none'||Math.abs(wx-setX-mi*SP*D)<430)continue;
    tree(c,kind,wx-cam,B-height(2,wx,D)+4,.55+hash(k+2)*.5,PAL[mi][8],k)}
  for(const [k,d,x] of near){c.save();c.translate(x,B-(TERR[k][2][0]+TERR[k][2][1]*.4));const s=tall?Math.min(.84,(B-150)/560):Math.min(1,(B-70)/590);c.scale(s,s);
    SCENES[k](c,T,d,{mx:clamp((mx*Wu-x)/420,-1,1),my:clamp((my*Hu-B+230)/320,-1,1)});c.restore()}
  // land or water in front of the scene
  frontHill(c,D,cam,mcol);
  // waves
  const sea=Math.max(1-Math.abs(p)*2.2,1-Math.abs(p-2)*2.2,0);
  if(sea>0){c.save();c.globalAlpha=sea*.5;c.strokeStyle=col(3);c.lineWidth=3;c.lineCap='round';for(let r=0;r<5;r++)for(let q=-1;q<Wu/130+1;q++){const x=q*130+r*53-(cam*(1+r*.05))%130+Math.sin(T*.8+r)*9,y=B+52+r*21;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+12,y-9,x+24,y);c.quadraticCurveTo(x+36,y+7,x+48,y);c.stroke()}c.restore()}
  // near bank
  const nc=p*SP,nb=tall?B+150:B+92;c.fillStyle=col(5);c.beginPath();c.moveTo(-5,Hu);for(let x=-5;x<Wu+12;x+=9)c.lineTo(x,nb-vn((x+nc)/260)*44);c.lineTo(Wu+9,Hu);c.fill();
  c.save();c.clip();c.translate(-(nc%420),nb-60);c.globalAlpha=.2;c.fillStyle=stipP;c.fillRect(0,0,Wu+440,420);if(tall){c.globalAlpha=.35;c.fillRect(0,420,Wu+440,420)}c.restore();
  air(c,col(7),nc);
}
function air(c,ink,cam){
  // masts and wire
  c.strokeStyle=ink;c.fillStyle=ink;const wy=RAIL-(tall?92:128);
  for(let k=Math.floor(cam/680);k*680<cam+Wu+100;k++){const x=k*680-cam+340;c.fillRect(x-4,wy-14,8,Hu-wy);c.fillRect(x-4,wy-8,70,5);line(c,ink,3,x,wy+22,x+60,wy-6)}
  line(c,ink,2.5,0,wy,Wu,wy);
  // weather: snow in winter, confetti in May and July
  const snow=Math.max(1-Math.abs(p)*1.6,1-Math.abs(p-1)*1.6,smooth(10.45,11,p),0),party=Math.max(1-Math.abs(p-4)*2.4,1-Math.abs(p-6)*2.4,0);
  if(snow>0){c.fillStyle='#fff';for(let k=0;k<110;k++){const s=.4+hash(k)*1.1,x=((hash(k+5)*Wu*1.3-cam*.5*s+Math.sin(T*.8+k)*20-T*14*s)%(Wu*1.3)+Wu*1.3)%(Wu*1.3)-30,y=(hash(k+77)*Hu+T*38*s)%Hu;c.globalAlpha=snow*.85;disc(c,x,y,1.4+s*2.2)}}
  if(party>0){const q=p<5?['#ffd23f','#e4532b','#fff3dc','#2ea392']:['#d3202b','#ffb800','#ffffff'];for(let k=0;k<90;k++){const x=((hash(k)*Wu*1.3-cam*.6+Math.sin(T+k)*24)%(Wu*1.3)+Wu*1.3)%(Wu*1.3)-30,y=(hash(k+31)*Hu+T*(46+hash(k)*50))%Hu;c.save();c.globalAlpha=party;c.translate(x,y);c.rotate(T*2+k);c.scale(1,Math.cos(T*4+k));c.fillStyle=q[k%q.length];c.fillRect(-6,-3.5,12,7);c.restore()}}
  c.globalAlpha=1;
}
function frontHill(c,D,cam,col){
  // the scene stands behind this lip of land, so its base is always hidden
  c.fillStyle=col;c.beginPath();c.moveTo(-10,Hu);
  for(let x=-10;x<=Wu+14;x+=7){const h=height(2,x+cam,D);c.lineTo(x,B-h*.55+14)}
  c.lineTo(Wu+10,Hu);c.closePath();c.fill();
  c.save();c.clip();c.translate(-(cam%420),B-30);c.globalAlpha=.2;c.fillStyle=stipP??=c.createPattern(stip,'repeat');c.fillRect(0,0,Wu+440,420);c.restore();
}

/* ---------- track, train, weather ---------- */
function drawFront(out){
  const c=fc,P=clamp(p,0,N-1),i=Math.min(N-2,Math.floor(P)),f=smooth(.12,.88,P-i),ink=mixc(PRGB[i][7],PRGB[i+1][7],f),cam=p*SP;
  c.setTransform(world.k,0,0,world.k,0,0);c.clearRect(0,0,Wu,Hu);
  // viaduct
  c.beginPath();c.rect(-5,RAIL,Wu+10,Hu-RAIL+5);
  for(let k=Math.floor(cam/170)-1;k*170<cam+Wu+170;k++){const x=k*170-cam;c.moveTo(x+146,Hu+6);c.lineTo(x+146,RAIL+84);c.arc(x+85,RAIL+84,61,0,Math.PI,true);c.lineTo(x+24,Hu+6);c.closePath()}
  c.fillStyle=ink;c.fill('evenodd');c.fillRect(-5,RAIL-5,Wu+10,5);
  drawTrain(c,out);
  c.globalAlpha=1;
}
function drawTrain(c,out){
  const bob=calm.matches?0:Math.sin(T*9)*Math.min(1.6,Math.abs(vel)*2.4),x0=train.x+(smooth(-.25,-.02,p)-1)*(Wu)+smooth(0,.42,out)*Wu*1.25;
  train.now=x0;c.save();c.translate(x0,train.y-5+bob);c.scale(train.s,train.s);
  const navy='#1d2250';
  for(let k=0;k<3;k++){const x=10+k*304,w=300;
    for(const b of [x+38,x+92,x+208,x+262]){disc(c,b,-9,11,'#0b0d1c');disc(c,b,-9,4.5,'#59608a')}
    c.fillStyle='#0b0d1c';c.fillRect(x+24,-20,82,9);c.fillRect(x+194,-20,82,9);
    // body: tapered cab at both ends of the set
    c.beginPath();
    if(k==0){c.moveTo(x+w,-18);c.lineTo(x+6,-18);c.quadraticCurveTo(x-8,-22,x-4,-42);c.quadraticCurveTo(x+4,-84,x+34,-93);c.lineTo(x+w,-93)}
    else if(k==2){c.moveTo(x,-18);c.lineTo(x+w+18,-18);c.quadraticCurveTo(x+w+34,-22,x+w+29,-42);c.quadraticCurveTo(x+w+18,-84,x+w-14,-93);c.lineTo(x,-93)}
    else{c.rect(x,-93,w,75)}
    c.closePath();c.fillStyle=navy;c.fill();c.save();c.clip();
    // the ribbon livery from the train on platform 6
    c.lineWidth=5;for(const [q,o,a] of [['#e0407c',0,1],['#2f9fd0',7,1.2],['#7fd0d8',13,1.4]]){c.strokeStyle=q;c.beginPath();for(let s=0;s<=w+40;s+=10)c.lineTo(x+s,-31+o*.4+Math.sin((s+k*300)/90+o*.2)*7*a);c.stroke()}
    c.fillStyle='#fff';c.fillRect(x-20,-22,w+60,4);c.fillStyle='#8d97a8';c.fillRect(x-20,-95,w+60,9);
    if(k==0)poly(c,'#f2b632',x-20,-100,x+30,-100,x+12,-18,x-20,-18);
    if(k==2){poly(c,'#f2b632',x+w-16,-100,x+w+60,-100,x+w+60,-18,x+w+6,-18);poly(c,'#141a33',x+w-6,-82,x+w+10,-82,x+w+26,-48,x+w+2,-48)}
    c.restore();
    if(k==0)poly(c,'#141a33',x+22,-82,x+10,-82,x-2,-48,x+15,-48);
    c.fillStyle='#e9edf4';c.fillRect(x+w/2+7,-82,20,60);c.fillStyle='#141a33';c.fillRect(x+w/2+10.5,-78,13,28);
    if(k<2){c.fillStyle='#0b0d1c';c.fillRect(x+w,-84,4,62)}
  }
  if(p>-.2){const lx=952;disc(c,lx-9,-33,5,'#fffbe0');const g=c.createLinearGradient(lx-6,0,lx+260,0);g.addColorStop(0,'#fff3c099');g.addColorStop(1,'#fff3c000');poly(c,g,lx-6,-38,lx+260,-74,lx+260,6,lx-6,-28)}
  const at=Math.round(clamp(p,0,11));
  for(let i=0;i<N;i++){const x=winX(i),on=p>i-.42;
    c.save();c.beginPath();c.roundRect(x-22,-80,44,37,5);c.fillStyle=on?'#ffe6ab':'#33407c';c.fill();c.clip();
    if(on){const k=smooth(-.42,-.12,p-i);c.translate(x,-42+(1-k)*36);RIDERS[i](c)}
    else{c.fillStyle='#c3cdf2';c.font='800 21px Overpass';c.textAlign='center';c.fillText(MONTHS[i][0],x,-53)}
    c.restore();
    if(i==at&&p>-.1){c.strokeStyle='#ffd23f';c.lineWidth=4;c.beginPath();c.roundRect(x-22,-80,44,37,5);c.stroke()}}
  c.restore();
}

/* ---------- dot-matrix clocks ---------- */
const G={0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',3:'1f02040201110e',4:'02060a121f0202',5:'1f101e0101110e',6:'0608101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01020c',':':'00040400040400',D:'1e11111111111e',' ':'00000000000000'};
function dots(cv,str,col='#ffc83d',off='#ffffff0d'){
  const cw=[...str].map(s=>s==':'?3:6),cols=cw.reduce((a,b)=>a+b,0)+1,rows=9,w=cv.clientWidth*Math.min(devicePixelRatio||1,2)*(cv.boost||1);
  if(!w)return;const s=w/cols,h=Math.round(s*rows);if(cv.width!=Math.round(w)||cv.height!=h){cv.width=Math.round(w);cv.height=h}
  const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);let x=1;
  [...str].forEach((ch,n)=>{const g=G[ch],c0=ch==':'?2:0,wd=ch==':'?2:5;for(let r=0;r<7;r++){const bits=parseInt(g.substr(r*2,2),16);for(let k=0;k<wd;k++){const on=ch==':'?(k==0&&bits&4):bits&(16>>k);if(on||off){c.fillStyle=on?col:off;c.beginPath();c.arc((x+k+.5)*s,(r+1.5)*s,s*.43,0,TAU);c.fill()}}}x+=cw[n]});
}
const two=n=>String(n).padStart(2,'0');

/* ---------- midnight ---------- */
const MIDNIGHT=+new Date(2027,0,1);let preview=0,party=false,lastSec=-1,said='';
const ring=$('#ring');
ring.onclick=()=>{if(party&&preview){preview=0;setParty(false);return}if(party){for(let i=0;i<6;i++)setTimeout(launch,i*160);return}preview=Date.now()+10400;ring.hidden=true;lastSec=-1};
function setParty(on){party=on;ring.hidden=false;
  $('#endtitle').textContent=on?'Happy New Year':'2026 terminates here';$('#paintyear').textContent=on?'2027':'2026';
  $('#endtext').textContent=on?'The 2027 is now boarding on platform 7. Three hundred and sixty-five stops, all of them new.':'Please take your belongings with you. 2027 leaves from platform 7 at midnight.';
  ring.textContent=on?(preview?'Back to the real countdown':'More fireworks'):'Ring it in early';
  if(on)for(let i=0;i<10;i++)setTimeout(launch,i*130)}
function clocks(){
  const now=Date.now(),s=Math.floor(now/250);if(s===lastSec)return;lastSec=s;
  const d=new Date(),hms=[d.getHours(),d.getMinutes(),d.getSeconds()].map(two).join(':');
  const target=preview||MIDNIGHT,left=Math.max(0,Math.ceil((target-now)/1000));
  if(!left&&!party)setParty(true);
  if(depart.style.visibility!='hidden')$$('#depart .led').forEach(e=>{e.boost=3;dots(e,hms,'#ffd75a',0)});
  if(arrive.style.visibility=='visible'){
    $$('#arrive .led').forEach(e=>{e.boost=3;dots(e,preview?(left?'23:59:'+two(60-left):'00:00:00'):hms,'#ffd75a',0)});
    const days=Math.floor(left/86400),h=Math.floor(left/3600)%24,str=party?'2027':(days?days+'D ':'')+[h,Math.floor(left/60)%60,left%60].map(two).join(':');
    const cv=$('#count');dots(cv,party?'  2027  ':str,party?'#ffe08a':'#ffc83d');cv.setAttribute('aria-label',party?'2027':'Time until midnight: '+str);
    const msg=party?'Happy New Year':(left<=10?String(left):'');if(msg&&msg!=said)$('#live').textContent=said=msg}
}

/* ---------- fireworks behind the station's glass roof ---------- */
let sparks=[],shells=[],flash=0,next=0;
const FC=['#ffb01f','#ff4a1c','#25b8ff','#ff2f74','#5fe35a','#ffe08a'];
// aim for the parts of the roof the hanging sign leaves free
function aim(x,y){if(x!=null)return{x,y:430,ty:y};const r=Math.random(),q=Math.random();return r<.4?{x:190+q*190,y:300,ty:30+q*110}:r<.8?{x:1010-q*190,y:300,ty:30+q*110}:{x:480+q*240,y:430,ty:290+Math.random()*50}}
function launch(x,y){shells.push({...aim(x,y),c:FC[Math.random()*FC.length|0],k:Math.random()*3|0})}
function burst(s){const n=s.k==1?70:110,c2=FC[Math.random()*FC.length|0];flash=1;$('.flash').style.setProperty('--fc',s.c);
  for(let i=0;i<n;i++){const a=i/n*TAU+Math.random()*.1,v=s.k==1?(i%2?210:130):s.k==2?200*Math.sqrt(Math.random()):170+Math.random()*50;sparks.push({x:s.x,y:s.y,px:s.x,py:s.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,f:.42+Math.random()*.3,c:i%3?s.c:c2})}
  if(sparks.length>1400)sparks.splice(0,sparks.length-1400)}
function drawSky(dt){
  if(calm.matches){if(sky.still!==party){sky.still=party;sc.clearRect(0,0,1200,800);if(party)for(let i=0;i<9;i++){const x=300+hash(i)*600,y=60+hash(i+3)*230;for(let k=0;k<40;k++){const a=k/40*TAU;line(sc,FC[i%6],4,x+Math.cos(a)*26,y+Math.sin(a)*26,x+Math.cos(a)*92,y+Math.sin(a)*92)}}}return}
  next-=dt;if(next<0){launch();next=party?.25+Math.random()*.4:1.5+Math.random()*1.8}
  sc.globalCompositeOperation='destination-out';sc.fillStyle=`rgba(0,0,0,${1-Math.exp(-dt*4.2)})`;sc.fillRect(0,0,1200,800);sc.globalCompositeOperation='source-over';sc.lineCap='round';
  shells=shells.filter(s=>{const y=s.y;s.y+=(s.ty-60-s.y)*dt*2.6;line(sc,'#ffdf9e',4,s.x,y,s.x,s.y);if(s.y<=s.ty){burst(s);return false}return true});
  sparks=sparks.filter(s=>{s.l-=dt*s.f;s.px=s.x;s.py=s.y;const q=Math.exp(-dt*1.35);s.vx*=q;s.vy=s.vy*q+46*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.l<=0)return false;sc.globalAlpha=Math.min(1,s.l*1.6);line(sc,s.c,2+s.l*3,s.px,s.py,s.x,s.y);return true});
  sc.globalAlpha=1;flash*=Math.exp(-dt*3);$('.flash').style.opacity=flash*.9;
}
arrive.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,.hang,.foot'))return;const r=sky.getBoundingClientRect();launch((e.clientX-r.left)/r.width*1200,clamp((e.clientY-r.top)/r.height*800,30,380))});

/* ---------- the journey ---------- */
const stopAt=i=>(INTRO+(i+.14)*SEG)*H;
function goTo(i){scrollTo({top:stopAt(i),behavior:calm.matches?'auto':'smooth'})}
$('#go').onclick=()=>goTo(0);$('#again').onclick=()=>scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});
$('#src').onclick=()=>$('#sources').showModal();
$('#sources').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
addEventListener('keydown',e=>{if($('#sources').open||e.metaKey||e.ctrlKey||e.altKey)return;const s=e.key=='ArrowRight'?1:e.key=='ArrowLeft'?-1:0;if(!s)return;e.preventDefault();
  const k=Math.round((scrollY/H-INTRO)/SEG-.14)+s;k<0?scrollTo({top:0,behavior:'smooth'}):k>=N?scrollTo({top:TOTAL*H,behavior:'smooth'}):goTo(k)});
addEventListener('pointermove',e=>{mx=e.clientX/W;my=e.clientY/H},{passive:true});
const ease=f=>f<.42?f/.42*.012:.012+smooth(0,1,(f-.42)/.58)*.988;
function photoZoom(cam,ox,oy,z){const x=photo.x+photo.w*ox,y=photo.y+photo.h*oy;cam.style.transformOrigin=`${x}px ${y}px`;cam.style.transform=`scale(${z})`}

let last=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(!calm.matches)T+=dt;
  const goal=scrollY/H;cur=calm.matches||Math.abs(goal-cur)<.0004?goal:cur+(goal-cur)*(1-Math.exp(-dt*8));
  const q=clamp(cur/INTRO),j=(cur-INTRO)/SEG,out=clamp((cur-INTRO-N*SEG)/OUT),was=p;
  if(j<0)p=-.3*(1-smooth(.72,1,q));else if(j<N-1){const k=Math.floor(j);p=k+ease(j-k)}else p=N-1+clamp(j-N+1)*.05+smooth(0,.5,out)*.3;
  vel=lerp(vel,(p-was)/dt,.1);
  // leaving: fly through the bright arch at the end of the platform
  const showD=q<1;depart.style.visibility=showD?'visible':'hidden';depart.inert=q>.3;
  if(showD){photoZoom($('#depart .cam'),.468,.482,Math.exp(Math.pow(clamp(q/.8),1.5)*Math.log(17)));$('#depart .cam').style.visibility=q>.8?'hidden':'inherit';
    $('.white').style.opacity=q<.8?smooth(.46,.76,q):1-smooth(.82,1,q)}
  // arriving: an arch opens onto the same platform, now at night
  const open=smooth(.1,.5,out),showA=open>0;arrive.style.visibility=showA?'visible':'hidden';arrive.inert=out<.75;
  if(showA){arrive.style.clipPath=open>=1?'none':`ellipse(${open*W*.95}px ${open*H*1.5}px at 50% 100%)`;
    photoZoom($('#arrive .cam'),.509,.565,lerp(3.4,1,smooth(.22,.92,out)));$('#arrive .hang').style.transform=`translateY(${-(1-smooth(.55,.95,out))*110}%)`;$('.foot').style.transform=`translateY(${(1-smooth(.8,1,out))*110}%)`;drawSky(dt)}
  if(q>.7&&open<1){drawWorld();drawFront(out)}
  boards.forEach((b,i)=>{const x=(tall?W*.04:W*.045)+(i-p)*SP*u,on=x>-W*.99&&x<W&&q>.7&&open<1;b.style.visibility=on?'visible':'hidden';if(on)b.style.transform=`translate3d(${x}px,0,0)`});
  const navOn=q>=.9&&out<.05;nav.style.visibility=navOn?'visible':'hidden';
  if(navOn){const s=train.s*u;btns.forEach((b,i)=>{const w=(tall?50:50)*s,h=Math.max(44,48*s);b.style.width=w+'px';b.style.height=h+'px';b.style.transform=`translate(${(train.now??train.x)*u+winX(i)*s-w/2}px,${(train.y-5)*u-61.5*s-h/2}px)`;
    if(i==Math.round(clamp(p,0,11)))b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')})}
  clocks();requestAnimationFrame(frame);
}
addEventListener('resize',()=>{const at=scrollY/(H||1);layout();scrollTo(0,at*H);cur=at});
history.scrollRestoration='auto';layout();
Promise.all([document.fonts.load('400 100px Dela'),document.fonts.load('800 20px Overpass')]).catch(()=>{}).then(()=>{layout();cur=scrollY/H;requestAnimationFrame(frame)});
})();
