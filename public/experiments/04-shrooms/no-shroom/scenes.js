/* Palettes, terrain settings and the twelve illustrated stops.
   Every scene draws around (0,0) = the point where it meets the land, y up is negative. */
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// sky top, sky bottom, far, far2, mid, near, title, track, tree
const PAL = [
  ['#f1f4ef','#b5d2cf','#a3c5c5','#7eabae','#2f707a','#17474f','#e4532b','#0f3036','#1d5560'],
  ['#f4b9a4','#fdeee2','#c3d5ea','#93b3d9','#f1f6fc','#d3e1f1','#c4152b','#1f3f77','#29558a'],
  ['#dcb670','#f3e2b6','#d2ab62','#bb9048','#7f8a6c','#434c3b','#3f2e1b','#262b20','#5b6147'],
  ['#1c78bf','#c3e8f1','#86c8da','#50a79c','#2b7c5a','#164f3b','#ffffff','#0d3328','#f3a9b4'],
  ['#0f403d','#f7904c','#c9573b','#833730','#43292a','#241b1b','#ffd23f','#120d0d','#58302c'],
  ['#fbdc93','#f7a676','#ec9263','#d26c49','#92423a','#54272b','#176a70','#33161a','#6b2f30'],
  ['#ffd93b','#fff4b0','#c6d95e','#82c04f','#2f974a','#146634','#d3202b','#0a4020','#1b7a3d'],
  ['#050918','#e0662c','#43232e','#28192a','#140f1d','#0a0812','#f4e9cf','#040309','#1b1423'],
  ['#dcebbd','#8dbd8e','#74aa7f','#418462','#1f5b48','#0d372f','#f0702a','#06211c','#2b6d50'],
  ['#f6e6c8','#eda75a','#dc8944','#b85f2e','#7e3621','#421e17','#7c1b18','#2a110d','#c9502a'],
  ['#030d18','#114661','#103a51','#0c2a3b','#08202f','#041019','#83dcd5','#02080d','#0b2a3a'],
  ['#091737','#3a6199','#2b4a7c','#1d3664','#14264e','#c4d4ea','#ffffff','#0a1530','#1a2f5a']
];
const BOARD = [ // background, text, date colour
  ['#17474f','#f3f6ef','#ffb59c'],['#1f3f77','#fff6ee','#ffc7b4'],['#33301f','#f7ebcb','#efc26a'],['#0f4d74','#ffffff','#a9e4f4'],
  ['#8f2f22','#fff3dc','#ffd23f'],['#17595e','#fff2d8','#fbd07c'],['#b11a25','#fff7da','#ffe14a'],['#2a1626','#fbeedd','#ff9c5c'],
  ['#134436','#f3f7df','#ffa566'],['#5f1d17','#fdeed6','#fbb865'],['#0c3246','#e9f8f7','#83dcd5'],['#1c3670','#ffffff','#ffd68a']
];
// [lift, amplitude, jaggedness] for far, far2, mid
const TERR = [
  [[34,26,.3],[8,20,.3],[0,0,0]], [[130,230,1],[40,130,1],[14,40,0]], [[10,60,.5],[-10,0,0],[0,0,0]],
  [[40,60,0],[25,45,0],[12,34,0]], [[40,50,0],[25,36,0],[10,22,0]], [[60,80,.2],[30,60,0],[10,30,0]],
  [[40,60,0],[26,46,0],[12,24,0]], [[50,90,.6],[30,60,.3],[14,34,0]], [[120,170,.4],[60,110,.2],[22,60,0]],
  [[60,90,.1],[40,64,0],[12,34,0]], [[30,60,.6],[16,40,.4],[6,20,0]], [[60,90,.4],[36,50,0],[14,30,0]]
];
const TREE = ['berg','fir','none','round','house','cypress','poplar','none','round','round','fir','house'];

const TAU = Math.PI*2;
const clamp = (v,a=0,b=1)=>v<a?a:v>b?b:v;
const smooth = (a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
const lerp = (a,b,t)=>a+(b-a)*t;
const hash = n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s)};
const rgb = h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const PRGB = PAL.map(p=>p.map(rgb));
const mixc = (a,b,t)=>`rgb(${a.map((v,i)=>Math.round(lerp(v,b[i],t)))})`;
const disc = (c,x,y,r,f)=>{if(f)c.fillStyle=f;c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);c.fill()};
const poly = (c,f,...p)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()};
const line = (c,s,w,...p)=>{c.strokeStyle=s;c.lineWidth=w;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()};

/* scene(c, t seconds, d progress away from this stop, ctx{mx,my pointer in local units}) */
const SCENES = [
/* January: a whale goes down in cold water */
(c,t,d)=>{
  const ice=(x,s)=>{c.save();c.translate(x,6+Math.sin(t*.7+x)*2);c.scale(s,s);
    poly(c,'#ffffff',-90,0,-70,-52,-34,-70,-8,-118,30,-88,58,-40,92,0);
    poly(c,'#c6dedd',-8,-118,30,-88,58,-40,92,0,24,0,10,-46);c.restore()};
  ice(-330,1);ice(330,1.25);ice(-215,.42);
  c.save();c.translate(0,34+Math.sin(t*.9)*7+Math.abs(d)*420);c.rotate(Math.sin(t*.5)*.03);c.scale(1.28,1.28);
  for(const m of [1,-1]){c.save();c.scale(m,1);
    c.fillStyle='#123c45';c.beginPath();c.moveTo(-1,60);c.lineTo(48,60);c.bezierCurveTo(28,-30,16,-90,20,-142);
    c.bezierCurveTo(76,-134,142,-176,214,-262);c.bezierCurveTo(150,-270,48,-262,-1,-212);c.fill();
    c.fillStyle='#e9f1ed';c.beginPath();c.moveTo(30,-166);c.bezierCurveTo(84,-166,136,-198,180,-242);c.bezierCurveTo(130,-234,64,-226,30,-196);c.fill();
    c.fillStyle='#2f707a';for(let i=0;i<5;i++)disc(c,64+i*17,-176-i*8-(i%2)*8,3.4);
    c.restore()}
  c.restore();
  c.fillStyle='#ffffff';for(let i=0;i<26;i++){const k=(t*.5+hash(i))%1,s=i%2?1:-1;disc(c,s*(34+hash(i+9)*50+k*70),-Math.sin(k*Math.PI)*(50+hash(i+3)*90),5*(1-k)+1)}
  c.fillStyle='#eaf3f0';c.beginPath();c.ellipse(0,8,132,11,0,0,TAU);c.fill();
},
/* February: skier and six golds */
(c,t,d)=>{
  const peak=(x,w,h,s)=>{poly(c,'#ffffff',x-w,60,x-w*.62,-h*.42,x-w*.44,-h*.5,x-w*.2,-h*.88,x,-h,x+w*.2,-h*.8,x+w*.34,-h*.46,x+w*.7,-h*.3,x+w,60);
    poly(c,s,x,-h,x+w*.2,-h*.8,x+w*.34,-h*.46,x+w*.7,-h*.3,x+w,60,x+w*.12,60,x+w*.2,-h*.2,x-.02*w,-h*.42,x+w*.07,-h*.7);
    poly(c,s,x-w*.44,-h*.5,x-w*.3,-h*.36,x-w*.36,-h*.1,x-w*.2,60,x-w*.5,60,x-w*.55,-h*.2)};
  peak(-250,170,300,'#7da2cf');peak(270,210,350,'#7da2cf');peak(20,240,470,'#4f7db8');
  for(let i=0;i<6;i++){const a=Math.PI*(1.13+i*.148),x=20+Math.cos(a)*300,y=-140+Math.sin(a)*330+Math.sin(t*1.4+i)*4;
    line(c,'#c4152b',7,x-9,y-46,x,y-18,x+9,y-46);disc(c,x,y,25,'#c98d15');disc(c,x,y,20,'#ffd04a')}
  c.save();c.translate(-10+Math.sin(t*2.6)*7+d*500,-6);c.scale(1.22,1.22);c.lineCap='round';c.lineJoin='round';
  const k=Math.sin(t*2.6)*.5+.5,r='#c4152b',n='#17305c';
  line(c,n,5,-92,6-k*7,74,8);line(c,n,5,-10,12,130,12);
  line(c,'#29558a',3.5,38,-104,-34-k*20,8);line(c,'#29558a',3.5,70,-96,86-k*24,10);
  line(c,n,19,-8,-76,-30,-38,-52-k*8,2);line(c,'#23477f',19,-4,-76,40,-44,46+k*8,6);
  line(c,r,30,-6,-82,24,-124);line(c,'#e84a4a',12,24,-128,52,-100,70,-98);line(c,r,12,22,-124,20,-94,38,-104);
  disc(c,42,-150,17,'#f0b48e');c.fillStyle=n;c.beginPath();c.arc(41,-152,18,Math.PI*.95,TAU*.98);c.fill();c.fillStyle='#fff';c.fillRect(24,-157,35,5);
  c.restore();
},
/* March: tankers at anchor in the haze */
(c,t)=>{
  disc(c,40,-250,172,'#f8edc9');
  const ship=(x,y,s,hull,deck)=>{c.save();c.translate(x,y+Math.sin(t*.6+x)*1.5);c.scale(s,s);
    poly(c,deck,-168,-40,-168,-104,-160,-104,-160,-122,-116,-122,-116,-104,-108,-104,-108,-40);
    c.fillStyle=hull;c.fillRect(-140,-150,14,30);c.fillRect(-164,-96,48,6);c.fillRect(-164,-80,48,6);
    line(c,deck,5,-100,-52,176,-52);for(let i=0;i<9;i++)line(c,deck,4,-90+i*31,-40,-90+i*31,-56);
    line(c,deck,5,34,-44,34,-86);line(c,deck,4,34,-84,62,-60);line(c,deck,4,178,-40,178,-76);
    poly(c,hull,-190,-44,210,-44,214,-52,228,-52,206,10,-182,10);
    poly(c,'#8d3a22',-187,-6,212,-6,206,10,-182,10);line(c,hull,2.5,206,-20,238,26);c.restore()};
  ship(-330,-8,.3,'#97834f','#a8925a');ship(-120,-9,.26,'#97834f','#a8925a');ship(150,-9,.3,'#97834f','#a8925a');ship(360,-8,.34,'#97834f','#a8925a');
  ship(-240,8,.62,'#5d5638','#6d6442');ship(300,12,.7,'#5d5638','#6d6442');ship(40,40,1.32,'#2f2a1c','#443c28');
  c.fillStyle='#f8edc955';for(let i=0;i<13;i++){const w=130-i*6+Math.sin(t+i)*16;c.fillRect(40-w,60+i*9,w*2,2.5)}
},
/* April: Artemis II climbs past the Moon */
(c,t,d)=>{
  c.save();c.translate(322,-262);c.scale(.62,.62);disc(c,0,0,128,'#f7f3e4');c.save();c.beginPath();c.arc(0,0,128,0,TAU);c.clip();disc(c,-54,-34,150,'#ffffff');
  for(const [x,y,r] of [[-40,-50,30],[30,-10,22],[-20,40,38],[60,60,18],[70,-60,14],[-85,10,13],[10,-92,11]]){disc(c,x,y,r,'#d5dccf');disc(c,x+r*.14,y+r*.14,r*.8,'#e6e9db')}c.restore();
  c.setLineDash([3,13]);c.lineCap='round';c.lineDashOffset=-t*18;c.strokeStyle='#fff';c.lineWidth=5;
  c.beginPath();c.moveTo(-250,330);c.bezierCurveTo(-250,90,-190,-40,-120,-120);c.bezierCurveTo(0,-250,190,-170,176,10);c.bezierCurveTo(166,150,10,190,-120,130);c.bezierCurveTo(-290,50,-330,150,-330,330);c.stroke();c.restore();
  const y=-92-clamp(d+.12,0,1)*640;
  for(let i=0;i<34;i++){const f=i/33,py=lerp(y+30,10,f),r=(16+f*52)*(1+.1*Math.sin(t*3+i*2));disc(c,Math.sin(i*2.4+t*1.4)*f*26,py,r,i%3?'#ffffff':'#ffe9cf')}
  for(let i=0;i<20;i++){const a=(i/19-.5);disc(c,a*560,18-Math.cos(a*3)*20+Math.sin(t*1.6+i)*5,46+hash(i)*36*(1-Math.abs(a)),i%2?'#ffffff':'#e8f3f4')}
  c.save();c.translate(Math.sin(t*30)*.8,y);
  poly(c,'#ffb52e',-20,60,20,60,Math.sin(t*40)*4,150);poly(c,'#ff7a1f',-46,56,-24,56,-35,170+Math.sin(t*36)*14);poly(c,'#ff7a1f',46,56,24,56,35,170+Math.cos(t*36)*14);
  c.fillStyle='#dd7a2b';c.fillRect(-21,-120,42,182);c.fillStyle='#b95f1e';c.fillRect(6,-120,15,182);
  for(const m of [-1,1]){c.fillStyle='#fff';c.fillRect(m*35-11,-76,22,134);poly(c,'#fff',m*35-11,-76,m*35,-104,m*35+11,-76);c.fillStyle='#23303f';c.fillRect(m*35-11,-40,22,7);poly(c,'#23303f',m*35-11,46,m*35+11,46,m*35+15,60,m*35-15,60)}
  poly(c,'#fff',-21,-120,-15,-158,15,-158,21,-120);poly(c,'#dfe7ea',-15,-158,-5,-196,5,-196,15,-158);line(c,'#fff',5,0,-196,0,-226);c.restore();
},
/* May: the Vienna wheel and a stage full of light */
(c,t,d)=>{
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<9;i++){const a=(i-4)*.2+Math.sin(t*.8+i*1.7)*.13,l=820;const col=['#e2572e','#ffb02e','#1f8c7e'][i%3];
    const g=c.createLinearGradient(0,0,Math.sin(a)*l,-Math.cos(a)*l);g.addColorStop(0,col+'dd');g.addColorStop(1,col+'00');
    poly(c,g,(i-4)*50-8,20,(i-4)*50+8,20,(i-4)*50+Math.sin(a+.075)*l,-Math.cos(a+.075)*l,(i-4)*50+Math.sin(a-.075)*l,-Math.cos(a-.075)*l)}
  c.restore();
  const R=228,cy=-280,a0=t*.07+d*2.4,ink='#1c1110';c.lineCap='round';
  line(c,ink,15,0,cy,-118,30);line(c,ink,15,0,cy,118,30);line(c,ink,8,-74,-90,74,-90);
  c.strokeStyle=ink;for(const [r,w] of [[R,9],[R-22,4],[70,4]]){c.lineWidth=w;c.beginPath();c.arc(0,cy,r,0,TAU);c.stroke()}
  for(let i=0;i<30;i++){const a=a0+i*TAU/30,b=a+(i%2?.16:-.16);line(c,ink,2.4,Math.cos(b)*14,cy+Math.sin(b)*14,Math.cos(a)*R,cy+Math.sin(a)*R)}
  disc(c,0,cy,20,ink);
  for(let i=0;i<30;i++){const a=a0+i*TAU/30;disc(c,Math.cos(a)*R,cy+Math.sin(a)*R,4.4,(i+Math.floor(t*3))%3?'#ffd23f':'#fff6d8')}
  for(let i=0;i<15;i++){const a=a0+i*TAU/15,x=Math.cos(a)*(R+2),y=cy+Math.sin(a)*(R+2);
    poly(c,'#7a1c14',x-24,y+9,x,y-3,x+24,y+9);c.fillStyle='#d3392a';c.fillRect(x-21,y+9,42,28);c.fillStyle='#ffe39a';for(let k=0;k<3;k++)c.fillRect(x-16+k*12,y+15,8,11)}
  c.fillStyle=ink;c.fillRect(-250,6,500,40);
},
/* June: the Sagrada Família */
(c,t)=>{
  disc(c,150,-330,150,'#fff0c4');
  const lit='#f6d9a4',sh='#c98a5c',dk='#7a3b32';
  const spire=(x,h,w,top)=>{const p=(s)=>{c.beginPath();c.moveTo(x-(s?0:w),30);if(!s)c.bezierCurveTo(x-w,-h*.5,x-w*.5,-h*.86,x-3,-h);else c.lineTo(x+1,-h);c.lineTo(x+3,-h);c.bezierCurveTo(x+w*.5,-h*.86,x+w,-h*.5,x+w,30);c.closePath()};
    c.fillStyle=lit;p(0);c.fill();c.fillStyle=sh;p(1);c.fill();
    c.fillStyle=dk;for(let y=60;y<h*.86;y+=17){const q=w*Math.pow(1-y/h,.52)*.62;for(const s of [-.72,0,.72])c.fillRect(x+s*q-w*.055,-y,w*.11,10)}
    disc(c,x,-h,w*.2,top);disc(c,x,-h-w*.26,w*.13,'#fff6dd')};
  // central tower with its cross
  for(const [x,h,w] of [[-74,356,27],[74,356,27],[-40,384,30],[42,384,30]])spire(x,h,w,'#e4532b');
  spire(0,498,46,'#fff6dd');
  const g=.75+.25*Math.sin(t*1.6);c.fillStyle=`rgba(255,250,225,${.35*g})`;disc(c,0,-536,46);
  c.fillStyle='#ffffff';c.fillRect(-6,-566,12,64);c.fillRect(-23,-548,46,12);
  for(const [x,h,w] of [[-206,268,24],[-164,302,26],[-122,302,26],[122,302,26],[164,302,26],[206,268,24]])spire(x,h,w,Math.abs(x)>200?'#176a70':'#ffd04a');
  // facade
  poly(c,lit,-232,40,-232,-70,-190,-112,-120,-92,-62,-168,0,-226,0,40);poly(c,sh,232,40,232,-70,190,-112,120,-92,62,-168,0,-226,0,40);
  c.fillStyle=dk;for(const [x,w,h] of [[-150,30,96],[0,42,140],[150,30,96],[-78,20,70],[78,20,70],[-206,13,52],[206,13,52]]){c.beginPath();c.moveTo(x-w,40);c.quadraticCurveTo(x-w,-h*.6,x,-h);c.quadraticCurveTo(x+w,-h*.6,x+w,40);c.fill()}
  disc(c,0,-172,17,dk);disc(c,0,-172,10,'#ffd04a');
  // birds
  for(let i=0;i<7;i++){const x=-330+((t*22+i*97)%760),y=-420+hash(i)*150,f=Math.sin(t*7+i)*7;line(c,dk,3.4,x-13,y-f,x,y,x+13,y-f)}
},
/* July: the ball drops into the final */
(c,t,d)=>{
  for(const s of [-1,1]){line(c,'#0f4f2a',11,s*330,30,s*318,-330);c.save();c.translate(s*316,-346);c.rotate(-s*.12);c.fillStyle='#0f4f2a';c.fillRect(-50,-28,100,56);for(let i=0;i<10;i++)disc(c,-38+(i%5)*19,-12+(i>4)*24,7.5,'#fffbe0');c.restore();
    const g=c.createLinearGradient(s*316,-346,-s*60,-40);g.addColorStop(0,'#ffffffb0');g.addColorStop(1,'#ffffff00');poly(c,g,s*316,-370,s*316,-322,-s*170,10,-s*20,-230)}
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(-385,40);c.lineTo(-420,-128);c.quadraticCurveTo(0,-216,420,-128);c.lineTo(385,40);c.fill();
  for(let i=0;i<44;i++){const a=i/43*2-1,x=a*414,y=-128-(1-a*a)*43;line(c,i%2?'#d3202b':'#e9e3c8',10,x,y+16,a*381,40)}
  c.fillStyle='#8c1119';c.beginPath();c.moveTo(-420,-128);c.quadraticCurveTo(0,-216,420,-128);c.quadraticCurveTo(0,-128,-420,-128);c.fill();
  for(let i=0;i<150;i++){const a=hash(i)*1.8-.9,k=.15+hash(i+50)*.7;const y=lerp(-128-(1-a*a)*43,-128-(1-a*a)*-0,k);disc(c,a*414,y-Math.abs(Math.sin(t*4+i))*5,3.6,['#ffd93b','#fff4b0','#8fd0ee'][i%3])}
  const u=clamp(.8+d*2.2+Math.sin(t*.8)*.02,0,1.3),P=q=>[lerp(-430,250,q),-60-Math.sin(q*2.35)*400];
  for(let i=1;i<16;i++){const [x,y]=P(u-i*.05);if(u-i*.05>0)disc(c,x,y,13-i*.7,'#ffffff')}
  const [bx,by]=P(u);c.save();c.translate(bx,by);c.rotate(t*.9);disc(c,0,0,70,'#1b1b1b');disc(c,0,0,65,'#ffffff');c.beginPath();c.arc(0,0,65,0,TAU);c.clip();
  const pent=(x,y,r,a)=>{c.fillStyle='#1b1b1b';c.beginPath();for(let i=0;i<5;i++)c.lineTo(x+Math.cos(a+i*TAU/5)*r,y+Math.sin(a+i*TAU/5)*r);c.fill()};
  pent(0,0,23,-Math.PI/2);for(let i=0;i<5;i++){const a=-Math.PI/2+i*TAU/5;line(c,'#1b1b1b',4,Math.cos(a)*22,Math.sin(a)*22,Math.cos(a)*46,Math.sin(a)*46);pent(Math.cos(a)*62,Math.sin(a)*62,22,a+Math.PI)}c.restore();
},
/* August: totality */
(c,t,d)=>{
  const off=clamp(Math.abs(d)-.05,0,1)*900*Math.sign(d),near=1-smooth(0,90,Math.abs(off)),Y=-330;
  c.save();c.translate(0,Y);
  const g=c.createRadialGradient(0,0,90,0,0,390);g.addColorStop(0,`rgba(255,240,214,${.85*near+.1})`);g.addColorStop(.25,`rgba(255,196,140,${.34*near+.05})`);g.addColorStop(1,'rgba(255,170,110,0)');disc(c,0,0,390,g);
  c.save();c.globalAlpha=near;for(let i=0;i<72;i++){const a=i/72*TAU,l=150+90*Math.pow(hash(i),2)+60*Math.abs(Math.cos(a+.4))+Math.sin(t*.7+i*1.3)*9;c.save();c.rotate(a);const q=c.createLinearGradient(100,0,l+50,0);q.addColorStop(0,'#fff8ea');q.addColorStop(1,'#fff8ea00');poly(c,q,98,-5,l+50,0,98,5);c.restore()}c.restore();
  disc(c,0,0,114,'#fff3d6');disc(c,-off,off*.25,113-near*3,'#050918');
  if(near>0)for(const [a,r] of [[.5,6],[2.2,4.5],[3.9,5]])disc(c,Math.cos(a)*112,Math.sin(a)*112,r,`rgba(240,90,70,${near})`);
  c.restore();
  // people on the ridge, all looking up
  for(let i=0;i<19;i++){const x=-430+i*47+hash(i)*20,h=66+hash(i+7)*34,y=36+Math.sin(i)*6,s=i%5==3?.68:1;c.save();c.translate(x,y);c.scale(s,s);
    c.fillStyle='#0a0713';c.beginPath();c.moveTo(-19,10);c.lineTo(-17,-h+34);c.quadraticCurveTo(-15,-h+20,0,-h+20);c.quadraticCurveTo(15,-h+20,17,-h+34);c.lineTo(19,10);c.fill();disc(c,0,-h+6,12.5);
    if(i%4==1){c.lineCap='round';line(c,'#0a0713',7,13,-h+30,24+Math.sin(t*2+i)*3,-h-14)}
    const lx=x<0?1:-1;c.save();c.translate(lx*2,-h+3);c.rotate(-lx*.42);c.fillStyle='#ffb35c';c.fillRect(-11,-3.4,22,6.6);c.restore();c.restore()}
},
/* September: the tilcayo looks back at you */
(c,t,d,o)=>{
  const leaf=(x,y,l,w,a,f,v)=>{c.save();c.translate(x,y);c.rotate(a+Math.sin(t*.9+x)*.025);c.fillStyle=f;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-w,-l*.3,-w*.8,-l*.78,0,-l);c.bezierCurveTo(w*.8,-l*.78,w,-l*.3,0,0);c.fill();
    line(c,v,3.5,0,0,0,-l*.94);for(let i=1;i<7;i++){const q=i/7.6;for(const s of [-1,1])line(c,v,2,0,-l*q,s*w*.6*Math.sin(q*3),-l*(q+.1))}c.restore()};
  for(let i=0;i<9;i++)leaf((i-4)*82,30,330+hash(i)*170,62,(i-4)*.17,i%2?'#4e9468':'#64a877','#3f8061');
  c.save();c.translate(0,-196+Math.sin(t*1.1)*3+clamp(Math.abs(d)-.05,0,1)*500);c.scale(1.16,1.16);
  const fur='#e2a153',lt='#fbe6c2',dk='#4a2415';
  for(const s of [-1,1]){c.save();c.scale(s,1);c.rotate(Math.max(0,Math.sin(t*.9+s))**24*.09);c.fillStyle=dk;c.beginPath();c.moveTo(44,-92);c.quadraticCurveTo(84,-178,122,-164);c.quadraticCurveTo(150,-120,122,-42);c.fill();
    c.fillStyle='#f0b9a0';c.beginPath();c.moveTo(66,-92);c.quadraticCurveTo(92,-148,114,-142);c.quadraticCurveTo(128,-108,110,-62);c.fill();c.restore()}
  c.fillStyle=fur;c.beginPath();c.moveTo(0,-118);c.bezierCurveTo(90,-122,146,-62,140,8);c.bezierCurveTo(134,76,70,112,0,114);c.bezierCurveTo(-70,112,-134,76,-140,8);c.bezierCurveTo(-146,-62,-90,-122,0,-118);c.fill();
  for(const s of [-1,1]){c.save();c.scale(s,1);
    c.fillStyle=lt;c.beginPath();c.ellipse(36,62,48,36,0,0,TAU);c.fill();c.beginPath();c.ellipse(52,-46,26,15,-.35,0,TAU);c.fill();
    c.lineCap='round';line(c,dk,8,18,-112,24,-76,18,-52);line(c,dk,7,42,-108,48,-84);line(c,dk,7,92,10,122,2);line(c,dk,7,88,30,122,34);
    c.strokeStyle=dk;c.lineWidth=7;for(const [x,y,r] of [[82,-74,10],[112,-46,8],[106,66,8],[76,-100,6]]){c.beginPath();c.arc(x,y,r,.5,5.2);c.stroke()}
    const bl=Math.sin(t*.55)>.992?.08:1;c.save();c.translate(56,-8);c.rotate(.12);c.scale(1,bl);
    c.fillStyle=dk;c.beginPath();c.ellipse(0,0,39,33,0,0,TAU);c.fill();c.fillStyle='#f6d23c';c.beginPath();c.ellipse(0,0,32,27,0,0,TAU);c.fill();
    c.fillStyle='#160c08';c.beginPath();c.ellipse(s*o.mx*11,o.my*8,13,21,0,0,TAU);c.fill();disc(c,s*(o.mx*11+7),o.my*8-9,5.5,'#fff');c.restore();
    line(c,lt,2.6,60,58,176,42);line(c,lt,2.6,60,68,178,74);c.restore()}
  c.fillStyle='#c9605a';c.beginPath();c.moveTo(-19,28);c.quadraticCurveTo(0,20,19,28);c.quadraticCurveTo(12,46,0,49);c.quadraticCurveTo(-12,46,-19,28);c.fill();
  c.strokeStyle=dk;c.lineWidth=5;c.beginPath();c.moveTo(-28,64);c.quadraticCurveTo(-8,78,0,50);c.quadraticCurveTo(8,78,28,64);c.stroke();c.restore();
  for(const [x,l,w,a,f] of [[-300,300,76,.5,'#2b6d50'],[300,320,80,-.42,'#2b6d50'],[-210,190,62,.3,'#1f5b48'],[210,186,62,-.3,'#1f5b48'],[-110,156,54,-.16,'#2f7a57'],[110,150,54,.2,'#2f7a57'],[0,128,54,.04,'#1f5b48'],[-360,190,58,-.3,'#3a8a63'],[370,200,58,.3,'#3a8a63']])leaf(x,46,l,w,a,f,'#8dbd8e66');
},
/* October: a clock tower dropping its last second */
(c,t)=>{
  const w='#f7e7c6',s='#d99a58',k='#5a2016',n=new Date();
  c.translate(0,140);disc(c,-250,-420,74,'#fbf1d8');
  poly(c,w,-86,40,-78,-330,0,-330,0,40);poly(c,s,86,40,78,-330,0,-330,0,40);
  c.fillStyle=k;for(let y=0;y<5;y++)for(const x of [-46,0,46]){c.beginPath();c.roundRect(x-9,-222+y*48,18,30,[9,9,0,0]);c.fill()}
  poly(c,k,-100,-318,100,-318,94,-338,-94,-338);poly(c,w,-94,-338,-94,-520,0,-520,0,-338);poly(c,s,94,-338,94,-520,0,-520,0,-338);
  poly(c,k,-108,-516,108,-516,98,-540,-98,-540);poly(c,'#7c1b18',-84,-540,0,-668,0,-540);poly(c,'#4d100f',84,-540,0,-668,0,-540);line(c,k,5,0,-664,0,-712);disc(c,0,-712,7,'#ffcf5c');
  c.save();c.translate(0,-429);disc(c,0,0,82,k);disc(c,0,0,73,'#fffaf0');
  for(let i=0;i<60;i++){if(i==59)continue;const a=i*TAU/60;line(c,k,i%5?2:6,Math.sin(a)*67,-Math.cos(a)*67,Math.sin(a)*(i%5?61:52),-Math.cos(a)*(i%5?61:52))}
  const H=(a,l,q,f)=>{c.lineCap='round';line(c,f,q,-Math.sin(a)*10,Math.cos(a)*10,Math.sin(a)*l,-Math.cos(a)*l)};
  H((n.getHours()%12+n.getMinutes()/60)*TAU/12,38,9,k);H((n.getMinutes()+n.getSeconds()/60)*TAU/60,56,6,k);H(n.getSeconds()*TAU/60,60,3,'#e4532b');disc(c,0,0,6,'#e4532b');c.restore();
  // discarded seconds, falling like leaves
  for(let i=0;i<34;i++){const q=(t*.07+hash(i))%1,x=-20+hash(i+3)*60+q*(hash(i+8)*560-200)+Math.sin(t+i*2)*16,y=-500+q*560;c.save();c.translate(x,y);c.rotate(t*.8+i);c.globalAlpha=smooth(0,.08,q);c.fillStyle=i%3?'#c9401f':'#7c1b18';c.fillRect(-3,-13,6,26);c.restore()}
},
/* November: Voyager 1 and the long call home */
(c,t)=>{
  const ex=-690,ey=-392;
  c.save();c.lineCap='round';c.setLineDash([1,16]);line(c,'#83dcd588',4,-60,-330,ex,ey);c.restore();
  for(let i=0;i<4;i++){const q=(t*.09+i/4)%1,x=lerp(-60,ex,q),y=lerp(-330,ey,q);c.save();c.translate(x,y);c.rotate(Math.atan2(ey+330,ex+60));c.strokeStyle=`rgba(131,220,213,${Math.sin(q*Math.PI)})`;c.lineWidth=5;c.beginPath();c.arc(-46,0,58,-.5,.5);c.stroke();c.restore()}
  disc(c,ex,ey,15,'#5fb4ff33');disc(c,ex,ey,5,'#bfe2ff');
  c.save();c.translate(30,-280+Math.sin(t*.5)*9);c.rotate(-.06+Math.sin(t*.3)*.03);c.lineCap='round';
  const m='#c9d6d8',md='#7f979d',dk='#2c4550';
  for(let i=0;i<12;i++){const x=40+i*27,y=30-i*17;line(c,md,3,x,y,x+27,y-17);line(c,md,2,x,y+12,x+27,y-17);line(c,md,2,x,y,x+27,y-5);line(c,md,3,x,y+12,x+27,y-5)}
  line(c,m,7,0,40,-150,190);for(let i=0;i<3;i++){c.save();c.translate(-92-i*30,132+i*30);c.rotate(-Math.PI/4);c.fillStyle=dk;c.fillRect(-19,-15,34,30);c.fillStyle=md;for(let k=0;k<4;k++)c.fillRect(-17+k*9,-19,4,38);c.restore()}
  line(c,m,7,20,40,150,130);c.fillStyle=m;c.fillRect(132,112,54,34);c.fillStyle=dk;c.fillRect(178,118,20,22);c.fillStyle=md;c.fillRect(110,140,34,24);
  line(c,m,3,10,60,40,250);line(c,m,3,10,60,-50,240);
  poly(c,md,-56,14,56,14,64,34,56,74,-56,74,-64,34);poly(c,m,-20,14,20,14,20,74,-20,74);poly(c,dk,-56,14,-20,14,-20,74,-56,74);
  disc(c,38,44,19,'#a87716');disc(c,38,44,16.5,'#ffcf5c');c.strokeStyle='#a87716';c.lineWidth=1.3;for(const r of [12,8.5]){c.beginPath();c.arc(38,44,r,0,TAU);c.stroke()}disc(c,38,44,3.4,'#a87716');
  c.save();c.translate(-22,-44);c.rotate(-.52);c.fillStyle='#93a9ae';c.beginPath();c.ellipse(0,0,148,62,0,0,Math.PI);c.fill();c.fillStyle='#eef5f3';c.beginPath();c.ellipse(0,0,148,52,0,0,TAU);c.fill();c.fillStyle='#cbd9da';c.beginPath();c.ellipse(0,7,112,36,0,0,TAU);c.fill();
  line(c,dk,4,-84,8,0,-92);line(c,dk,4,84,8,0,-92);line(c,dk,4,0,34,0,-92);c.fillStyle='#eef5f3';c.beginPath();c.ellipse(0,-94,25,9,0,0,TAU);c.fill();c.restore();c.restore();
},
/* December: moonrise over the city, the terminus in sight */
(c,t)=>{
  c.save();c.translate(60,-312);c.scale(.82,.82);const g=c.createRadialGradient(0,0,150,0,0,400);g.addColorStop(0,'#cfe0ff66');g.addColorStop(1,'#cfe0ff00');disc(c,0,0,400,g);disc(c,0,0,186,'#fdf6e0');c.beginPath();c.arc(0,0,186,0,TAU);c.clip();
  for(const [x,y,r] of [[-70,-60,46],[-20,-20,60],[40,-90,34],[-90,30,30],[60,20,42],[10,90,26],[100,-30,20]])disc(c,x,y,r,'#ecdfbf');disc(c,30,96,9,'#fff');c.restore();
  const col='#0e1d42';
  const B=[[-430,64,190,0],[-362,52,250,1],[-306,70,170,0],[-232,48,300,2],[-180,46,210,0],[240,56,220,0],[300,50,330,2],[354,70,230,1],[428,56,180,0]];
  for(const [x,w,h,r] of B){c.fillStyle=col;c.fillRect(x,-h,w,h+50);if(r==1){c.beginPath();c.arc(x+w/2,-h,w*.46,Math.PI,TAU);c.fill();line(c,col,4,x+w/2,-h-20,x+w/2,-h-54)}if(r==2)poly(c,col,x,-h,x+w/2,-h-90,x+w,-h);
    for(let i=0;i<(w-10)/15-0.4;i++)for(let y=0;y<h/21-1;y++){const q=hash(x*3+i*17+y*5.3);if(q>.42){c.fillStyle=q>.72?'#ffd68a':'#f2a94e';c.globalAlpha=Math.sin(t*.4+q*90)>-.86?1:.25;c.fillRect(x+8+i*15,-h+12+y*21,7,11)}}c.globalAlpha=1}
  // the terminus
  c.fillStyle='#0a1633';c.beginPath();c.moveTo(-146,50);c.lineTo(-146,-60);c.arc(50,-60,196,Math.PI,TAU);c.lineTo(246,50);c.fill();
  const w=c.createLinearGradient(0,-230,0,40);w.addColorStop(0,'#f2a94e');w.addColorStop(1,'#fff0c2');c.fillStyle=w;c.beginPath();c.moveTo(-122,50);c.lineTo(-122,-60);c.arc(50,-60,172,Math.PI,TAU);c.lineTo(222,50);c.fill();
  c.save();c.clip();for(let i=0;i<9;i++)line(c,'#0a1633',i%2?3:5,50+(i-4)*42,-60,50+(i-4)*60,-260);for(const r of [60,116])(c.strokeStyle='#0a1633',c.lineWidth=5,c.beginPath(),c.arc(50,-60,r,Math.PI,TAU),c.stroke());c.fillStyle='#0a1633';c.fillRect(-130,-66,360,11);for(let i=0;i<5;i++)c.fillRect(-60+i*52,-60,8,110);c.restore();
}
];

/* who got on at each stop: drawn into a 44x34 window, origin at bottom centre */
const RIDERS = [
  c=>{disc(c,0,-4,13,'#17474f');disc(c,0,-19,9.5,'#e7ab83');c.fillStyle='#17474f';c.fillRect(-10,-30,20,8);c.fillStyle='#8fe0ea';c.fillRect(-8,-22,16,7);line(c,'#e4532b',3,12,-32,12,-14)},
  c=>{disc(c,0,-4,13,'#c4152b');disc(c,0,-18,9.5,'#f3c7a2');c.fillStyle='#17305c';c.beginPath();c.arc(0,-19,10,Math.PI,TAU);c.fill();disc(c,0,-30,3.6,'#fff');disc(c,3,-3,4.5,'#ffd04a')},
  c=>{disc(c,0,-4,13,'#2b2f3f');disc(c,0,-17,9,'#b97a52');c.fillStyle='#fff';c.fillRect(-11,-29,22,7);c.fillStyle='#14161f';c.fillRect(-10,-23,20,3.5);disc(c,0,-11,5,'#ddd')},
  c=>{disc(c,0,-3,14,'#f0702a');disc(c,0,-18,13,'#fff');c.fillStyle='#123a63';c.beginPath();c.roundRect(-9,-25,18,13,6);c.fill();c.fillStyle='#8fd6f5';c.fillRect(-6,-23,5,3)},
  c=>{disc(c,0,-4,12,'#7a1c14');disc(c,0,-18,9,'#e7ab83');c.fillStyle='#2c1512';c.beginPath();c.arc(0,-20,11,Math.PI*.9,TAU*1.05);c.fill();disc(c,-5,-17,4.4,'#e4532b');disc(c,5,-17,4.4,'#e4532b');line(c,'#222',3,14,-2,10,-11);disc(c,10,-12,3.6,'#222')},
  c=>{disc(c,0,-4,13,'#176a70');disc(c,0,-17,9.5,'#e9b78f');disc(c,0,-11,7.5,'#f5f0e2');disc(c,0,-15,3,'#e9b78f');c.fillStyle='#f28a1e';c.beginPath();c.arc(0,-20,10.5,Math.PI,TAU);c.fill();c.fillRect(-13,-21.5,26,3)},
  c=>{disc(c,-3,-4,13,'#d3202b');disc(c,-3,-18,9,'#c98a5e');c.fillStyle='#2a1710';c.beginPath();c.arc(-3,-20,9.5,Math.PI,TAU);c.fill();c.fillStyle='#d79a10';c.fillRect(10,-13,4,12);disc(c,12,-17,6,'#e3a81c')},
  c=>{disc(c,0,-4,13,'#43232e');disc(c,0,-18,9.5,'#8a5638');c.fillStyle='#1a1018';c.beginPath();c.arc(0,-21,10,Math.PI,TAU);c.fill();c.fillStyle='#fff';c.fillRect(-11,-22,22,8);c.fillStyle='#111';c.fillRect(-9,-20.5,7.5,5);c.fillRect(1.5,-20.5,7.5,5)},
  c=>{poly(c,'#4a2415',-13,-14,-12,-32,-2,-23);poly(c,'#4a2415',13,-14,12,-32,2,-23);c.fillStyle='#e2a153';c.beginPath();c.ellipse(0,-12,15,13,0,0,TAU);c.fill();for(const s of [-1,1]){disc(c,s*6,-14,4.2,'#f6d23c');disc(c,s*6,-14,2,'#160c08');disc(c,s*3,-5,3.6,'#fbe6c2')}disc(c,0,-8,2.2,'#c9605a')},
  c=>{disc(c,0,-3,13,'#5f1d17');disc(c,0,-19,12,'#5a2016');disc(c,0,-19,10,'#fffaf0');line(c,'#5a2016',2.4,0,-19,0,-26);line(c,'#5a2016',2.4,0,-19,5,-17)},
  c=>{disc(c,0,-16,15,'#a87716');disc(c,0,-16,13.4,'#ffc63e');c.strokeStyle='#a87716';c.lineWidth=1;for(const r of [10,7]){c.beginPath();c.arc(0,-16,r,0,TAU);c.stroke()}disc(c,0,-16,3.4,'#5b3d06')},
  c=>{disc(c,0,-4,13,'#1c3670');disc(c,0,-16,9,'#f0c6a4');poly(c,'#e4532b',-9,-21,9,-21,2,-39);disc(c,2,-39,2.6,'#ffd68a');line(c,'#ffd68a',2.4,-6,-25,6,-25);line(c,'#17305c',2.6,5,-12,15,-10)}
];
