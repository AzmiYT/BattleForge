const canvas = document.getElementById('battlefield');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('canvasWrap');
const state = {
  units: [], terrain: new Map(), tool: 'select', selectedType: 'soldier',
  team: 'red', terrainType: 'grass', mode: 'teams', running: false,
  paused: false, zoom: 1, cameraX: 0, cameraY: 0, pointerDown: false,
  lastTime: 0, elapsed: 0, selected: null, grid: true, nextId: 1
};
const types = {
  soldier: {name:'Soldier',hp:100,damage:12,speed:48,range:19,cooldown:.75,color:'#d7e0ec',icon:'●'},
  archer: {name:'Archer',hp:65,damage:9,speed:39,range:125,cooldown:1.15,color:'#b8d6c2',icon:'➶'},
  wolf: {name:'Wolf',hp:75,damage:15,speed:78,range:17,cooldown:.55,color:'#d8b88f',icon:'◆'},
  bear: {name:'Bear',hp:190,damage:25,speed:28,range:23,cooldown:1.25,color:'#d8a1a1',icon:'●'}
};
const terrainColors = {grass:'#6e9c63',sand:'#c7ad70',water:'#438db8',stone:'#858c98'};
const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const key = (x,y) => `${Math.floor(x/35)},${Math.floor(y/35)}`;

function resizeCanvas(){
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = wrap.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width*dpr));
  canvas.height = Math.max(1, Math.floor(rect.height*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);
  draw();
}
function screenToWorld(clientX,clientY){
  const r=canvas.getBoundingClientRect();
  return {x:(clientX-r.left-r.width/2)/state.zoom+canvas.width/(2*(window.devicePixelRatio||1))-state.cameraX,
          y:(clientY-r.top-r.height/2)/state.zoom+canvas.height/(2*(window.devicePixelRatio||1))-state.cameraY};
}
function worldToScreen(x,y,w,h){return {x:w/2+(x+state.cameraX-w/2)*state.zoom,y:h/2+(y+state.cameraY-h/2)*state.zoom};}
function addUnit(x,y){
  const t=types[state.selectedType];
  state.units.push({id:state.nextId++,type:state.selectedType,x,y,team:state.team,hp:t.hp,maxHp:t.hp,damage:t.damage,speed:t.speed,range:t.range,cooldown:t.cooldown,attackTimer:Math.random()*.4,dead:false,target:null});
  updateStats();
}
function nearestEnemy(unit){
  let best=null,dist=Infinity;
  for(const other of state.units){
    if(other===unit||other.dead)continue;
    if(state.mode==='teams'&&other.team===unit.team)continue;
    const d=Math.hypot(other.x-unit.x,other.y-unit.y);
    if(d<dist){dist=d;best=other;}
  }
  return best;
}
function update(dt){
  const multiplier=Number($('speedSelect').value);
  dt=Math.min(dt,.04)*multiplier;
  for(const u of state.units){
    if(u.dead)continue;
    const target=nearestEnemy(u);u.target=target;
    if(!target)continue;
    const dx=target.x-u.x,dy=target.y-u.y,d=Math.hypot(dx,dy)||1;
    u.attackTimer-=dt;
    if(d<=u.range){
      if(u.attackTimer<=0){target.hp-=u.damage;u.attackTimer=u.cooldown;if(target.hp<=0){target.hp=0;target.dead=true;}}
    }else{
      const terrain=state.terrain.get(key(u.x,u.y));
      const slow=terrain==='water'?.35:terrain==='sand'?.78:1;
      u.x+=(dx/d)*u.speed*slow*dt;u.y+=(dy/d)*u.speed*slow*dt;
      u.x=clamp(u.x,12,canvas.width/(window.devicePixelRatio||1)-12);
      u.y=clamp(u.y,12,canvas.height/(window.devicePixelRatio||1)-12);
    }
  }
  state.elapsed+=dt;updateStats();
  const alive=state.units.filter(u=>!u.dead);
  if(alive.length<=1&&state.units.length>1){state.running=false;setStatus('FINISHED');$('startBtn').disabled=false;$('pauseBtn').disabled=true;$('battleMessage').textContent=alive.length?`${types[alive[0].type].name} wins!`:'Everyone was eliminated.';}
}
function draw(){
  const dpr=window.devicePixelRatio||1,w=canvas.width/dpr,h=canvas.height/dpr;
  ctx.clearRect(0,0,w,h);ctx.save();
  ctx.translate(w/2,h/2);ctx.scale(state.zoom,state.zoom);ctx.translate(-w/2+state.cameraX,-h/2+state.cameraY);
  const worldW=canvas.width/dpr,worldH=canvas.height/dpr;
  ctx.fillStyle='#729c68';ctx.fillRect(0,0,worldW,worldH);
  const tile=35;
  for(const [k,type] of state.terrain){const [gx,gy]=k.split(',').map(Number);ctx.fillStyle=terrainColors[type];ctx.fillRect(gx*tile,gy*tile,tile+1,tile+1);}
  if(state.grid){ctx.strokeStyle='rgba(25,48,35,.16)';ctx.lineWidth=1/state.zoom;ctx.beginPath();for(let x=0;x<=worldW;x+=35){ctx.moveTo(x,0);ctx.lineTo(x,worldH);}for(let y=0;y<=worldH;y+=35){ctx.moveTo(0,y);ctx.lineTo(worldW,y);}ctx.stroke();}
  for(const u of state.units)drawUnit(u);
  ctx.restore();
}
function drawUnit(u){
  const color=u.team==='red'?'#fa6478':'#5aa9ff';
  ctx.save();ctx.translate(u.x,u.y);ctx.globalAlpha=u.dead?.25:1;
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(1,8,11,5,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=color;ctx.strokeStyle=u===state.selected?'#fff3a5':'#17202c';ctx.lineWidth=u===state.selected?3:2;
  ctx.beginPath();ctx.arc(0,0,u.type==='bear'?13:10,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(types[u.type].icon,0,0);
  if(!u.dead){ctx.fillStyle='#27313b';ctx.fillRect(-12,-18,24,3);ctx.fillStyle=u.hp/u.maxHp>.5?'#6de09b':'#ffca70';ctx.fillRect(-12,-18,24*(u.hp/u.maxHp),3);}
  ctx.restore();
}
function setStatus(s){$('status').textContent=s;$('status').classList.toggle('live',s==='RUNNING');}
function updateStats(){
  const alive=state.units.filter(u=>!u.dead),red=alive.filter(u=>u.team==='red').length,blue=alive.filter(u=>u.team==='blue').length;
  $('unitCount').textContent=`${state.units.length} battlers`;$('redCount').textContent=red;$('blueCount').textContent=blue;$('activeCount').textContent=alive.length;
}
function selectUnit(u){
  state.selected=u;
  $('emptySelection').classList.toggle('hidden',!!u);$('unitInspector').classList.toggle('hidden',!u);
  if(u){$('selectedName').textContent=types[u.type].name;$('selectedTeam').textContent=u.team==='red'?'Red team':'Blue team';$('selectedIcon').className=`unit-icon ${u.type}`;$('selectedIcon').textContent=types[u.type].icon;$('healthInput').value=u.maxHp;$('damageInput').value=u.damage;$('speedInput').value=Math.round(u.speed/3.9);$('healthValue').textContent=u.maxHp;$('damageValue').textContent=u.damage;$('speedValue').textContent=(u.speed/48).toFixed(1);}
  draw();
}
function paintAt(p){const k=key(p.x,p.y);if(state.tool==='terrain')state.terrain.set(k,state.terrainType);else if(state.tool==='erase'){state.terrain.delete(k);state.units=state.units.filter(u=>Math.hypot(u.x-p.x,u.y-p.y)>16);if(state.selected&&!state.units.includes(state.selected))selectUnit(null);}draw();}
function pointerDown(e){
  if(state.running&&!state.paused)return;
  const p=screenToWorld(e.clientX,e.clientY);state.pointerDown=true;
  if(state.tool==='unit'){addUnit(p.x,p.y);return;}
  if(state.tool==='terrain'||state.tool==='erase'){paintAt(p);return;}
  const hit=[...state.units].reverse().find(u=>Math.hypot(u.x-p.x,u.y-p.y)<16);
  selectUnit(hit||null);
  if(hit){state.dragging=hit;state.dragOffset={x:hit.x-p.x,y:hit.y-p.y};}
}
function pointerMove(e){
  if(!state.pointerDown)return;const p=screenToWorld(e.clientX,e.clientY);
  if(state.tool==='terrain'||state.tool==='erase')paintAt(p);
  else if(state.dragging){state.dragging.x=p.x+state.dragOffset.x;state.dragging.y=p.y+state.dragOffset.y;draw();}
}
function pointerUp(){state.pointerDown=false;state.dragging=null;}
function setTool(tool){state.tool=tool;document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));$('canvasTip').textContent=({select:'Click a battler to select or drag it to move',unit:'Click or drag to place battlers',terrain:'Drag to paint terrain',erase:'Drag to erase terrain and battlers'})[tool];}
function startBattle(){if(state.units.length<2){$('battleMessage').textContent='Place at least two battlers to start.';return;}state.running=true;state.paused=false;setStatus('RUNNING');$('startBtn').disabled=true;$('pauseBtn').disabled=false;$('battleMessage').textContent='Battle in progress!';}
function resetBattle(){state.running=false;state.paused=false;for(const u of state.units){u.hp=u.maxHp;u.dead=false;u.attackTimer=0;}setStatus('EDITING');$('startBtn').disabled=false;$('pauseBtn').disabled=true;$('pauseBtn').textContent='Ⅱ Pause';$('battleMessage').textContent='Battle reset. Ready when you are.';updateStats();draw();}
function loop(time){const dt=(time-state.lastTime)/1000||0;state.lastTime=time;if(state.running&&!state.paused)update(dt);draw();requestAnimationFrame(loop);}

document.querySelectorAll('.tool').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
document.querySelectorAll('.unit-card').forEach(b=>b.addEventListener('click',()=>{state.selectedType=b.dataset.unit;document.querySelectorAll('.unit-card').forEach(x=>x.classList.toggle('selected',x===b));setTool('unit');}));
document.querySelectorAll('.team-choice').forEach(b=>b.addEventListener('click',()=>{state.team=b.dataset.team;document.querySelectorAll('.team-choice').forEach(x=>x.classList.toggle('active',x===b));}));
document.querySelectorAll('.terrain-choice').forEach(b=>b.addEventListener('click',()=>{state.terrainType=b.dataset.terrain;document.querySelectorAll('.terrain-choice').forEach(x=>x.classList.toggle('active',x===b));setTool('terrain');}));
$('modeSelect').addEventListener('change',e=>{state.mode=e.target.value;$('battleMessage').textContent=state.mode==='ffa'?'Free for all: every battler is an enemy.':'Team battle: battlers attack the opposing team.';});
$('showGrid').addEventListener('change',e=>{state.grid=e.target.checked;draw();});
$('startBtn').addEventListener('click',startBattle);
$('pauseBtn').addEventListener('click',()=>{state.paused=!state.paused;$('pauseBtn').textContent=state.paused?'▶ Resume':'Ⅱ Pause';setStatus(state.paused?'PAUSED':'RUNNING');});
$('resetBtn').addEventListener('click',resetBattle);
$('deleteUnit').addEventListener('click',()=>{if(!state.selected)return;state.units=state.units.filter(u=>u!==state.selected);selectUnit(null);updateStats();});
[['healthInput','healthValue','maxHp'],['damageInput','damageValue','damage']].forEach(([id,out,prop])=>$(id).addEventListener('input',e=>{if(!state.selected)return;state.selected[prop]=Number(e.target.value);if(prop==='maxHp')state.selected.hp=Math.min(state.selected.hp,state.selected.maxHp);$(out).textContent=e.target.value;draw();}));
$('speedInput').addEventListener('input',e=>{if(!state.selected)return;state.selected.speed=Number(e.target.value)*3.9;$('speedValue').textContent=(state.selected.speed/48).toFixed(1);});
$('zoomIn').addEventListener('click',()=>{state.zoom=clamp(state.zoom*1.15,.5,2.5);$('zoomLabel').textContent=`${Math.round(state.zoom*100)}%`;draw();});
$('zoomOut').addEventListener('click',()=>{state.zoom=clamp(state.zoom/1.15,.5,2.5);$('zoomLabel').textContent=`${Math.round(state.zoom*100)}%`;draw();});
$('centerBtn').addEventListener('click',()=>{state.cameraX=0;state.cameraY=0;state.zoom=1;$('zoomLabel').textContent='100%';draw();});
$('zoomLabel').addEventListener('click',()=>{$('zoomLabel').textContent=`${Math.round(state.zoom*100)}%`;});
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);window.addEventListener('pointerup',pointerUp);
canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=clamp(state.zoom*(e.deltaY<0?1.08:.92),.5,2.5);$('zoomLabel').textContent=`${Math.round(state.zoom*100)}%`;draw();},{passive:false});
window.addEventListener('resize',resizeCanvas);
resizeCanvas();updateStats();requestAnimationFrame(loop);
