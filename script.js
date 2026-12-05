(() => {
const canvas=document.getElementById('battlefield');let ctx=canvas.getContext('2d');const wrap=document.getElementById('battlefieldWrap');
const $=id=>document.getElementById(id);
const defs={
 soldier:{name:'Soldier',cat:'army',team:'red',hp:100,damage:13,speed:58,range:27,rate:.72,kind:'human'},
 archer:{name:'Archer',cat:'army',team:'red',hp:68,damage:10,speed:48,range:145,rate:1.25,kind:'archer'},
 knight:{name:'Knight',cat:'army',team:'red',hp:165,damage:22,speed:38,range:30,rate:1.05,kind:'knight'},
 boar:{name:'Boar',cat:'animals',team:'red',hp:110,damage:17,speed:55,range:26,rate:.85,kind:'boar'},
 rat:{name:'Rat',cat:'animals',team:'red',hp:35,damage:5,speed:85,range:16,rate:.45,kind:'rat'},
 ant:{name:'Ant',cat:'animals',team:'red',hp:24,damage:4,speed:72,range:13,rate:.35,kind:'ant'},
 ape:{name:'Ape',cat:'animals',team:'red',hp:145,damage:21,speed:43,range:25,rate:.9,kind:'ape'},
 crocodile:{name:'Crocodile',cat:'animals',team:'red',hp:175,damage:24,speed:35,range:31,rate:1.1,kind:'croc'},
 snake:{name:'Snake',cat:'animals',team:'red',hp:60,damage:11,speed:65,range:20,rate:.6,kind:'snake'},
 tiger:{name:'Tiger',cat:'animals',team:'red',hp:130,damage:23,speed:78,range:27,rate:.72,kind:'tiger'},
 dragon:{name:'Dragon',cat:'mythical',team:'red',hp:260,damage:32,speed:54,range:115,rate:1.35,kind:'dragon'},
 skeleton:{name:'Skeleton',cat:'mythical',team:'red',hp:75,damage:12,speed:48,range:24,rate:.8,kind:'skeleton'},
 golem:{name:'Golem',cat:'mythical',team:'red',hp:320,damage:35,speed:23,range:35,rate:1.5,kind:'golem'}
};
const palettes={red:'#e36a60',blue:'#5899dc',green:'#68a87c'};
const state={units:[],terrain:new Map(),tool:'unit',category:'army',type:'soldier',team:'red',terrainType:'grass',terrainSize:1,teamBattle:true,running:false,paused:false,zoom:1,offsetX:0,offsetY:0,drag:null,last:0,elapsed:0,id:1,history:[],redo:[],brushOpen:false};
let dpr=1,toastTimer=0,selectedId=null;
const world={w:5000,h:3200};
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1500)}
function resize(){const r=wrap.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);draw()}
function dims(){return {w:canvas.width/dpr,h:canvas.height/dpr}}
function screenToWorld(x,y){const r=canvas.getBoundingClientRect();return {x:(x-r.left-dims().w/2)/state.zoom+world.w/2-state.offsetX,y:(y-r.top-dims().h/2)/state.zoom+world.h/2-state.offsetY}}
function worldToScreen(x,y){const v=dims();return {x:v.w/2+(x-world.w/2+state.offsetX)*state.zoom,y:v.h/2+(y-world.h/2+state.offsetY)*state.zoom}}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function snap(){state.history.push(JSON.stringify({units:state.units,terrain:[...state.terrain]}));if(state.history.length>30)state.history.shift();state.redo=[];updateHistoryButtons()}
function restore(s){const o=JSON.parse(s);state.units=o.units;state.terrain=new Map(o.terrain);selectedId=null;refresh()}
function undo(){if(!state.history.length)return;state.redo.push(JSON.stringify({units:state.units,terrain:[...state.terrain]}));restore(state.history.pop());updateHistoryButtons()}
function redo(){if(!state.redo.length)return;state.history.push(JSON.stringify({units:state.units,terrain:[...state.terrain]}));restore(state.redo.pop());updateHistoryButtons()}
function updateHistoryButtons(){$('undoBtn').disabled=!state.history.length;$('redoBtn').disabled=!state.redo.length}
function addUnit(x,y,type=state.type){const d=defs[type];const u={id:state.id++,type,x,y,team:state.team,hp:d.hp,maxHp:d.hp,damage:d.damage,speed:d.speed,range:d.range,rate:d.rate,attack:Math.random()*.5,anim:Math.random()*6,phase:Math.random()*6,dead:false,hit:0,angle:0};state.units.push(u);refresh();return u}
function terrainAt(x,y){return state.terrain.get(`${Math.floor(x/35)},${Math.floor(y/35)}`)||'grass'}
function enemyOf(u){let best=null,bd=Infinity;for(const v of state.units){if(v===u||v.dead)continue;if(state.teamBattle&&v.team===u.team)continue;const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<bd){best=v;bd=d}}return best}
function damage(u,n){u.hp-=n;u.hit=.22;if(u.hp<=0){u.hp=0;u.dead=true;u.death=0}}
function update(dt){dt=Math.min(dt,.04);const speed=1;for(const u of state.units){u.anim+=dt*(u.moving?9:2);u.hit=Math.max(0,u.hit-dt);if(u.dead){u.death+=dt;continue}const target=enemyOf(u);u.moving=false;if(!target)continue;const dx=target.x-u.x,dy=target.y-u.y,d=Math.hypot(dx,dy)||1;u.angle=Math.atan2(dy,dx);u.attack-=dt;if(d<=u.range){if(u.attack<=0){u.attack=u.rate;u.attacking=.24;if(u.range>70){u.projectile={x:u.x,y:u.y,tx:target.x,ty:target.y,t:0}}else{damage(target,u.damage);target.knock={x:dx/d*9,y:dy/d*9}}}}else{const mult=terrainAt(u.x,u.y)==='water'?.35:terrainAt(u.x,u.y)==='sand'?.8:1;u.x+=dx/d*u.speed*mult*dt;u.y+=dy/d*u.speed*mult*dt;u.moving=true}if(u.projectile){u.projectile.t+=dt*3;if(u.projectile.t>=1){damage(target,u.damage);u.projectile=null}}if(u.knock){u.x+=u.knock.x*dt*4;u.y+=u.knock.y*dt*4;u.knock=null}}
state.elapsed+=dt;const alive=state.units.filter(u=>!u.dead);if(state.units.length>1&&alive.length<=1){state.running=false;$('startBtn').classList.remove('running');$('startBtn').innerHTML='▶ <span>Start battle</span>';toast(alive.length?`${defs[alive[0].type].name} wins!`:'No survivors')}}
function drawTerrain(){const tile=35;for(const [k,t] of state.terrain){const [x,y]=k.split(',').map(Number),px=x*tile,py=y*tile;ctx.fillStyle=({grass:'#86a96c',sand:'#d5bd88',water:'#78b5d0',stone:'#a6a8a8',snow:'#e2ebf0'})[t]||'#86a96c';ctx.fillRect(px,py,tile+1,tile+1);if(t==='water'){ctx.strokeStyle='#d0eff8';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px+5,py+12);ctx.quadraticCurveTo(px+16,py+7,px+29,py+12);ctx.stroke()}}}
function path(points,fill,stroke='#34312f',width=1.5){ctx.beginPath();points(ctx);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}}
function ellipse(x,y,rx,ry,fill,stroke='#393632',width=1.3){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function line(x1,y1,x2,y2,color='#393632',width=2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke()}
function drawHuman(u,t){const walk=Math.sin(t*9)*2.3,attack=u.attacking>0?Math.sin((.24-u.attacking)/.24*Math.PI)*.8:0;u.attacking=Math.max(0,(u.attacking||0)-1/60);ctx.rotate(u.angle+Math.PI/2);
const armor=u.type==='knight',cloth=armor?'#8795a6':'#527caa',skin='#e9c5a3';
ellipse(0,3,8,10,cloth);ellipse(0,-10,6.5,7,skin);ellipse(-6,2,3,7,'#b4bdc9');ellipse(6,2,3,7,'#b4bdc9');
line(-4,9,-5+walk,17,'#45434a',3);line(4,9,5-walk,17,'#45434a',3);
line(-6,-1,-10,5+walk,'#d8c3a5',3);line(6,-1,10+attack*7, -7-attack*5,'#d8c3a5',3);
if(armor){path(c=>{c.moveTo(-7,-14);c.lineTo(-5,-21);c.lineTo(0,-24);c.lineTo(6,-20);c.lineTo(7,-13);c.closePath()},'#aeb8c4');line(0,-24,0,-29,'#c3a76e',2)}
else{path(c=>{c.moveTo(-6,-14);c.lineTo(-5,-19);c.lineTo(0,-23);c.lineTo(6,-18);c.lineTo(6,-13)},'#5e6b7d')}
if(u.type==='archer'){line(10,-8,13,-23,'#795b39',1.5);path(c=>{c.moveTo(13,-23);c.quadraticCurveTo(20,-14,13,-8)},null,'#795b39',1)}
else{line(10+attack*7,-8-attack*5,15+attack*7,-24-attack*5,'#7b603d',2);line(12+attack*7,-24-attack*5,18+attack*7,-24-attack*5,'#b4b9c0',2)}
}
function drawAnimal(u,t){const w=u.moving?Math.sin(t*11)*3:Math.sin(t*2)*.8,kind=u.type;ctx.rotate(u.angle);
if(kind==='snake'){path(c=>{c.moveTo(-17,3);c.bezierCurveTo(-10,-8,-4,12,3,0);c.bezierCurveTo(8,-9,12,4,19,-4)},'#8cb64c','#39402e',2.4);for(let i=-12;i<14;i+=7)line(i,0,i+3,4,'#465c34',1);ellipse(21,-4,5,4,'#a7c76b');ellipse(23,-5,1,1,'#171717',null)}
else if(kind==='rat'){ellipse(0,0,13,7,'#aaa5a0');ellipse(10,-3,6,5,'#b8ada8');line(-11,3,-22,9,'#bd918e',1.5);ellipse(12,-8,3,3,'#dba8a5');ellipse(13,-4,1,1,'#242424',null)}
else if(kind==='ant'){ellipse(-7,0,5,4,'#a64d37');ellipse(0,0,4,4,'#a64d37');ellipse(8,-1,5,4,'#9d4431');for(let i=-1;i<=1;i++){line(i*3,2,i*7,10+w,'#3e2925',1.2);line(i*3,-2,i*7,-9-w,'#3e2925',1.2)}line(10,-4,14,-10,'#3e2925',1)}
else if(kind==='boar'||kind==='tiger'||kind==='ape'||kind==='croc'||kind==='bear'){const fur=kind==='boar'?'#926b4d':kind==='tiger'?'#d99a42':kind==='ape'?'#705344':kind==='croc'?'#718b59':'#75523e';ellipse(-1,0,15,9,fur);ellipse(11,-3,7,6,fur);ellipse(16,-1,4,3,kind==='boar'?'#c69b83':fur);ellipse(13,-7,2,2,'#e6d5b5');ellipse(14,-7,1,1,'#202020',null);line(-8,6,-9+w,12,'#4c3b32',2.5);line(3,6,4-w,12,'#4c3b32',2.5);line(-13,-2,-19,-6,'#4c3b32',2);if(kind==='tiger'){for(let i=-7;i<9;i+=7)line(i,-7,i-2,6,'#513b2b',2)}if(kind==='boar'){path(c=>{c.moveTo(11,-8);c.lineTo(14,-14);c.lineTo(17,-7)},'#e8d9bf');path(c=>{c.moveTo(16,0);c.lineTo(20,-4);c.lineTo(19,2)},'#e8d9bf')}}
}
function drawMyth(u,t){ctx.rotate(u.angle);if(u.type==='dragon'){const flap=Math.sin(t*8)*5;path(c=>{c.moveTo(-3,-3);c.lineTo(-20,-18-flap);c.lineTo(-13,2);c.lineTo(-4,7)},'#8a9a68','#374334',1.6);path(c=>{c.moveTo(2,-3);c.lineTo(19,-18+flap);c.lineTo(13,3);c.lineTo(4,7)},'#8a9a68','#374334',1.6);ellipse(0,2,10,13,'#708451');ellipse(9,-9,7,5,'#81975a');line(14,-9,19,-10,'#38422e',1.5);ellipse(11,-11,1.3,1.3,'#1d2019',null);path(c=>{c.moveTo(-6,9);c.lineTo(-15,16);c.lineTo(-5,13)},'#708451')}
else if(u.type==='skeleton'){ellipse(0,-9,6,7,'#e6dfc9');ellipse(0,2,6,9,'#e6dfc9');for(let y=-1;y<9;y+=4)line(-5,y,5,y,'#827e72',1);line(-4,8,-7,16,'#e6dfc9',2);line(4,8,7,16,'#e6dfc9',2);line(6,-1,14,-14,'#75644d',2);line(14,-14,18,-16,'#d2d0c4',2)}
else{ellipse(0,1,13,14,'#8d928e');ellipse(0,-12,10,8,'#a5aaa4');ellipse(-4,-13,2,2,'#e8c66c');ellipse(4,-13,2,2,'#e8c66c');line(-8,8,-13,17,'#747a77',4);line(8,8,13,17,'#747a77',4)}}
function drawUnit(u){const p={red:'#e36a60',blue:'#5899dc',green:'#69a97d'}[u.team];const t=u.anim;ctx.save();ctx.translate(u.x,u.y);ctx.globalAlpha=u.dead?Math.max(0,1-u.death*1.3):1;const bob=u.dead?u.death*7:Math.sin(t*2)*1.3;ctx.translate(0,bob);ellipse(0,12,13,4,'#00000018',null);if(u.hit>0){ctx.globalAlpha*=.5+Math.sin(u.hit*70)*.35}
if(defs[u.type].kind==='human'||defs[u.type].kind==='archer'||defs[u.type].kind==='knight')drawHuman(u,t);else if(defs[u.type].cat==='animals')drawAnimal(u,t);else drawMyth(u,t);
if(!u.dead){ctx.fillStyle=p;ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,-24,3.2,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#555';ctx.fillRect(-11,-31,22,3);ctx.fillStyle='#72c985';ctx.fillRect(-11,-31,22*u.hp/u.maxHp,3)}
ctx.restore()}
function draw(){const v=dims();ctx.clearRect(0,0,v.w,v.h);ctx.fillStyle='#fff';ctx.fillRect(0,0,v.w,v.h);ctx.save();ctx.translate(v.w/2,v.h/2);ctx.scale(state.zoom,state.zoom);ctx.translate(-world.w/2+state.offsetX,-world.h/2+state.offsetY);drawTerrain();for(const u of state.units)drawUnit(u);ctx.restore()}
function renderTray(){const tray=$('unitTray');tray.innerHTML='';if(state.category==='terrain'){tray.classList.add('terrain-tray');['grass','sand','water','stone','snow'].forEach(t=>{const b=document.createElement('button');b.className='terrain-choice'+(state.terrainType===t?' active':'');b.dataset.terrain=t;b.title=t;b.addEventListener('click',()=>{state.terrainType=t;state.tool='terrain';document.querySelectorAll('.terrain-choice').forEach(x=>x.classList.toggle('active',x===b));$('terrainMode').classList.add('show');toast(`${t} terrain brush selected`)});tray.appendChild(b)});return}tray.classList.remove('terrain-tray');Object.entries(defs).filter(([id,d])=>d.cat===state.category).forEach(([id,d])=>{const b=document.createElement('button');b.className='unit-choice'+(state.type===id?' active':'');b.title=d.name;b.dataset.type=id;const mini=document.createElement('canvas');mini.width=86;mini.height=78;b.appendChild(mini);const c=mini.getContext('2d');const mainCtx=ctx;ctx=c;c.save();c.translate(43,39);const fake={...d,id:0,x:0,y:0,team:'red',hp:100,maxHp:100,anim:1,dead:false,hit:0,angle:0};if(d.cat==='army')drawHuman(fake,1);else if(d.cat==='animals')drawAnimal(fake,1);else drawMyth(fake,1);c.restore();ctx=mainCtx;b.addEventListener('click',()=>{state.type=id;state.tool='unit';$('terrainMode').classList.remove('show');document.querySelectorAll('.unit-choice').forEach(x=>x.classList.toggle('active',x===b));$('hint').textContent=`${d.name} selected — click or drag to place`;toast(`${d.name} selected`)});tray.appendChild(b)})}
function refresh(){const red=state.units.filter(u=>!u.dead&&u.team==='red').length,blue=state.units.filter(u=>!u.dead&&u.team==='blue').length;$('redCount').textContent=red;$('blueCount').textContent=blue;draw()}
function placeAt(p){if(p.x<0||p.y<0||p.x>world.w||p.y>world.h)return;if(state.tool==='terrain'){const cx=Math.floor(p.x/35),cy=Math.floor(p.y/35),r=state.terrainSize;for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r){state.terrain.set(`${cx+x},${cy+y}`,state.terrainType)}}else if(state.tool==='erase'){const hit=[...state.units].reverse().find(u=>Math.hypot(u.x-p.x,u.y-p.y)<23);if(hit)state.units=state.units.filter(u=>u!==hit);else state.terrain.delete(`${Math.floor(p.x/35)},${Math.floor(p.y/35)}`)}else if(state.tool==='unit'){const last=state.units[state.units.length-1];if(!last||Math.hypot(last.x-p.x,last.y-p.y)>24)addUnit(p.x,p.y,state.type)}refresh()}
function pointerDown(e){if(e.button!==0)return;const p=screenToWorld(e.clientX,e.clientY);state.drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||state.space};if(state.drag.pan){canvas.setPointerCapture(e.pointerId);return}if(state.tool==='select'){const hit=[...state.units].reverse().find(u=>Math.hypot(u.x-p.x,u.y-p.y)<23);selectedId=hit?.id??null;if(hit){state.drag.unit=hit;state.drag.dx=hit.x-p.x;state.drag.dy=hit.y-p.y}}else{snap();placeAt(p)}canvas.setPointerCapture(e.pointerId)}
function pointerMove(e){if(!state.drag)return;const p=screenToWorld(e.clientX,e.clientY);if(state.drag.pan){state.offsetX+=(e.clientX-state.drag.x)/state.zoom;state.offsetY+=(e.clientY-state.drag.y)/state.zoom;state.drag.x=e.clientX;state.drag.y=e.clientY;draw();return}if(state.drag.unit){state.drag.unit.x=p.x+state.drag.dx;state.drag.unit.y=p.y+state.drag.dy;draw()}else if(state.tool!=='select')placeAt(p)}
function pointerUp(){state.drag=null;refresh()}
function toggleTeam(){state.teamBattle=!state.teamBattle;$('teamToggle').classList.toggle('on',state.teamBattle);$('battleToggleLabel').textContent=state.teamBattle?'Team battle':'Free for all';toast(state.teamBattle?'Team battle enabled':'Free for all enabled')}
function start(){if(state.units.length<2){toast('Place at least two battlers first');return}state.running=!state.running;state.paused=false;$('startBtn').classList.toggle('running',state.running);$('startBtn').innerHTML=state.running?'Ⅱ <span>Pause battle</span>':'▶ <span>Start battle</span>';toast(state.running?'Battle started':'Battle paused')}
function reset(){state.running=false;state.paused=false;for(const u of state.units){u.dead=false;u.hp=u.maxHp;u.death=0;u.attack=0}state.units=state.units.filter(u=>u.hp>0);$('startBtn').classList.remove('running');$('startBtn').innerHTML='▶ <span>Start battle</span>';refresh();toast('Battle reset')}
function setTool(t){state.tool=t;$('eraseTool').classList.toggle('active',t==='erase');$('terrainMode').classList.toggle('show',t==='terrain');$('hint').textContent=t==='erase'?'Drag to erase battlers and terrain':t==='terrain'?'Paint terrain across the battlefield':'Choose a battler below, then click or drag to place it';$('hint').classList.add('show');setTimeout(()=>$('hint').classList.remove('show'),1900)}
$('teamToggle').addEventListener('click',toggleTeam);
$('eraseTool').addEventListener('click',()=>setTool(state.tool==='erase'?'unit':'erase'));
$('brushTool').addEventListener('click',()=>{$('brushPopover').classList.toggle('hidden')});
$('brushSize').addEventListener('input',e=>{$('brushSizeValue').textContent=e.target.value;state.terrainSize=Number(e.target.value)});
$('terrainSelect').addEventListener('change',e=>{state.terrainType=e.target.value;state.tool='terrain'});
$('pauseTool').addEventListener('click',()=>{if(state.running){state.running=false;$('startBtn').classList.remove('running');$('startBtn').innerHTML='▶ <span>Resume battle</span>';toast('Battle paused')}else if(state.units.length>1)start()});
$('soundTool').addEventListener('click',e=>{e.currentTarget.classList.toggle('active');toast('Sound toggle ready')});
$('startBtn').addEventListener('click',start);$('resetBtn').addEventListener('click',reset);
$('clearBtn').addEventListener('click',()=>{if(!confirm('Clear all battlers and terrain?'))return;snap();state.units=[];state.terrain.clear();reset();refresh()});
$('undoBtn').addEventListener('click',undo);$('redoBtn').addEventListener('click',redo);
document.querySelectorAll('.category').forEach(b=>b.addEventListener('click',()=>{state.category=b.dataset.category;document.querySelectorAll('.category').forEach(x=>x.classList.toggle('active',x===b));if(state.category==='terrain'){state.tool='terrain';$('terrainMode').classList.add('show')}else{state.tool='unit';$('terrainMode').classList.remove('show')}renderTray()}));
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);
window.addEventListener('keydown',e=>{if(e.code==='Space'){state.space=true;e.preventDefault()}if(e.key.toLowerCase()==='e')setTool('erase');if(e.key.toLowerCase()==='u')setTool('unit');if(e.key.toLowerCase()==='t'){state.category='terrain';document.querySelector('[data-category="terrain"]').click()}if(e.ctrlKey&&e.key.toLowerCase()==='z')undo();if(e.ctrlKey&&e.key.toLowerCase()==='y')redo()});
window.addEventListener('keyup',e=>{if(e.code==='Space')state.space=false});
function loop(t){const dt=(t-state.last)/1000||0;state.last=t;if(state.running)update(dt);for(const u of state.units)if(u.projectile){u.projectile.t+=dt*3;if(u.projectile.t>=1){const target=enemyOf(u);if(target)damage(target,u.damage);u.projectile=null}}draw();requestAnimationFrame(loop)}
function fit(){const v=dims();state.zoom=Math.min(v.w/world.w,v.h/world.h)*1.4;state.offsetX=0;state.offsetY=0}
renderTray();resize();fit();draw();requestAnimationFrame(loop);window.addEventListener('resize',()=>{resize();fit()});
})();
