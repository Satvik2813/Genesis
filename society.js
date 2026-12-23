/* GENESIS · local learners. Browser and Node share this exact controller. */
(function () {
'use strict';
const MODES=['sun','shade','cycle'], DIALS=['A','B','C'];
const BRANCHES=['intact','blank','rotated'], LIMIT=576, CUT=288;
const VERSION='genesis.society/1';
const names=[['Ira','Ren','Tao'],['Mira','Sol','Kai']];
const copy=o=>JSON.parse(JSON.stringify(o));
const dist=(a,b)=>Math.abs(a.i-b.i)+Math.abs(a.j-b.j);
const sum=a=>a.reduce((s,v)=>s+v,0);
const argmax=arr=>arr.indexOf(Math.max(...arr));
const valid=d=>Number.isInteger(d)&&d>=0&&d<3;
const rigCache=new WeakMap();

// Cache pure, fresh 144-tick chamber measurements only. No agents or histories are shared.
function assay(Engine,weather,mode) {
  if(!rigCache.has(Engine))rigCache.set(Engine,new Map());
  const cache=rigCache.get(Engine), key=weather+'-'+mode;
  if(!cache.has(key)){
    const bench=new Engine(0);
    bench.action('weather',weather);bench.action('shade',mode);
    for(let i=0;i<144;i++)bench.step();
    cache.set(key,bench.tank);
  }
  return cache.get(key);
}
function recruit(index,generation,pos){
  return {name:names[generation][index],pos,stamina:18,notes:{},seen:{},visits:{},
    inspected:false,hint:null,last:'Arrived',tests:0,builds:0,harvest:0,rests:0,
    mail:[],offset:index,chosen:null,first:null,records:[],nextTest:0};
}
function belief(a,weather){
  return a.notes[weather]||[null,null,null];
}
// A finite, deterministic contextual bandit. Unmeasured arms come first.
// A dial is only a tie-breaker among unknown arms, never fabricated evidence.
function pick(a,weather){
  const scores=belief(a,weather);
  if(valid(a.hint)&&scores[a.hint]===null)return a.hint;
  for(let n=0;n<3;n++){
    const k=(a.offset+n)%3;
    if(scores[k]===null)return k;
  }
  return argmax(scores);
}
function route(a,view,predicate){
  // Breadth-first search through observed cells only. Never read unseen terrain.
  const q=[[a.pos,null]],visited=new Set([a.pos]);
  for(let j=0;j<q.length;j++){
    const [id,first]=q[j],v=a.seen[id];
    if(!v)continue;
    if(id!==a.pos&&predicate(v))return first;
    for(const delta of [1,56,-1,-56]){
      const k=id+delta,t=a.seen[k];
      if(t&&!visited.has(k)&&dist(v,t)===1&&t.y>Math.max(0,view.level)){
        visited.add(k);q.push([k,first===null?k:first]);
      }
    }
  }
  return null;
}
function decide(a,v){
  const here=v.cells.find(x=>x.id===a.pos);
  for(const x of v.cells)a.seen[x.id]=x;
  a.visits[a.pos]=(a.visits[a.pos]||0)+1;
  const move=to=>({op:'move',to});
  const by=type=>x=>x.build===type;
  const home=by('Cabin'),lab=by('Lab'),dry=here.y>Math.max(0,v.level);
  const walk=v.cells.filter(x=>dist(x,here)===1&&x.y>Math.max(0,v.level));
  if(a.stamina<=0)return {op:'rest'};
  if(!dry)return walk.length?move(walk[0].id):{op:'rest'};
  if(a.stamina<=5){
    if(home(here))return {op:'rest'};
    const bed=route(a,v,home);
    if(bed!==null&&a.stamina>=2)return move(bed);
    if(a.stamina<=2)return {op:'rest'};
  }
  const scores=belief(a,v.weather);
  if(!a.inspected||scores.includes(null)||v.t>=a.nextTest){
    if(lab(here)){
      if(!a.inspected)return {op:'inspect'};
      if(v.power>=1&&a.stamina>=2)return {op:'test',dial:pick(a,v.weather)};
      return {op:'rest'};
    }
    const next=route(a,v,lab);
    if(next!==null)return move(next);
  }
  if((here.trees||here.ore)&&v.power>=1)return {op:'gather'};
  if(!here.build&&!here.trees&&!here.ore&&here.y<=4&&v.power>=4&&a.stamina>=3){
    const near=type=>v.cells.some(by(type));
    for(const [type,wood,ore] of [['Cabin',4,1],['Solar',2,3],['Pump',3,2],['Lab',5,4]]){
      if(!near(type)&&v.wood>=wood&&v.ore>=ore)return {op:'build',type};
    }
  }
  const desirability=x=>(x.ore&&v.ore<6?6:0)+(x.trees&&v.wood<6?5:0)
    +(x.trees||x.ore?2:0)-(a.visits[x.id]||0)*2;
  walk.sort((x,y)=>desirability(y)-desirability(x)||((x.id+17*a.offset)%11)-((y.id+17*a.offset)%11));
  return walk.length?move(walk[0].id):{op:'rest'};
}
class Society{
  constructor(Engine,seed=2813,branch='intact',policy='learn'){
    if(!BRANCHES.includes(branch)||!['learn','fixed'].includes(policy))throw Error('Invalid condition');
    const w=this.w=new Engine(seed);
    this.Engine=Engine;this.branch=branch;this.policy=policy;
    this.generation=0;this.commands=[];this.log=[];this.dial=null;this.mark=null;this.checkpoint=null;
    // Independently permute physical dial labels across seed blocks.
    this.mapping=['012','021','102','120','201','210'][seed%6].split('').map(k=>MODES[+k]);
    this.spawn();
  }
  spawn(){
    const w=this.w,lab=w.tiles[w.hubs[1]];
    const places=w.tiles.filter(x=>x.y>=2&&!x.build).sort((a,b)=>dist(a,lab)-dist(b,lab)||a.id-b.id);
    this.people=[lab,...places.slice(0,2)].map((v,i)=>recruit(i,this.generation,v.id));
  }
  observe(a){
    const w=this.w,v=w.tiles[a.pos],cells=[];
    for(let j=Math.max(0,v.j-3);j<=Math.min(55,v.j+3);j++)
      for(let i=Math.max(0,v.i-3);i<=Math.min(55,v.i+3);i++){
        const x=w.tiles[j*56+i];if(dist(x,v)<=3)cells.push({...x});
      }
    return {t:w.t,level:w.level,weather:w.weather,cells,power:w.energy,wood:w.wood,ore:w.ore,
      pos:a.pos,stamina:a.stamina};
  }
  act(a,cmd){
    const w=this.w,x=w.tiles[a.pos],dry=x.y>Math.max(0,w.level);
    const lab=()=>{if(x.build!=='Lab'||!dry)throw Error('Need a dry lab')};
    const cost={inspect:1,test:2,gather:1,move:1,rest:0,build:3}[cmd.op];
    if(typeof cost!=='number'||a.stamina<cost)throw Error('Invalid action or exhausted');
    let note;
    switch(cmd.op){
      case 'move':{
        const to=w.tiles[cmd.to];
        if(!Number.isInteger(cmd.to)||!to||dist(x,to)!==1||to.y<=Math.max(0,w.level))throw Error('Unreachable tile');
        a.pos=to.id;note='Walk to '+to.i+', '+to.j;break;
      }
      case 'rest':{
        const bed=x.build==='Cabin'&&dry;
        a.stamina=Math.min(18,a.stamina+(bed?12:3));a.rests++;
        note=bed?'Rest in cabin':'Rest outdoors';break;
      }
      case 'gather':
        note=x.ore?'Mine ore':'Gather timber';w.action('gather',a.pos);a.harvest++;break;
      case 'build':
        if(!['Cabin','Lab','Solar','Pump'].includes(cmd.type))throw Error('Unknown structure');
        w.action(cmd.type,a.pos);a.builds++;note='Build '+cmd.type;break;
      case 'inspect':
        lab();a.inspected=true;a.hint=valid(this.mark)?this.mark:null;
        note='Read dial · '+(DIALS[a.hint]||'blank');break;
      case 'test':{
        lab();
        if(!a.inspected||w.energy<1||!valid(cmd.dial))throw Error('Invalid or unpowered test');
        const d=cmd.dial,weather=w.weather,mode=this.mapping[d];
        const litres=assay(this.Engine,weather,mode);
        const data=a.notes[weather]??=[null,null,null];
        data[d]=litres;
        const best=argmax(data.map(q=>q===null?-1:q));
        const chosen=this.policy==='fixed'?a.offset:best;
        if(w.shade!==this.mapping[chosen])w.action('shade',this.mapping[chosen]);
        w.energy-=1;a.tests++;a.chosen=chosen;this.dial=chosen;
        if(a.first===null)a.first=d;
        a.nextTest=w.t+42;
        a.records.push({tick:w.t,station:x.id,weather,dial:d,litres,chosen});
        note='Test '+DIALS[d]+' · '+litres.toFixed(3)+' L → set '+DIALS[chosen];
        w.notice(a.name+' · '+note);break;
      }
    }
    a.stamina-=cost;a.last=note;return note;
  }
  replace(){
    const w=this.w;
    this.checkpoint={t:w.t,tank:w.tank,dial:this.dial,tests:sum(this.people.map(a=>a.tests)),
      builds:sum(this.people.map(a=>a.builds))};
    this.mark=this.branch==='blank'?null:this.dial;
    if(this.branch==='rotated'&&valid(this.dial))this.mark=(this.dial+1)%3;
    // The readable mark is separate from the active schedule. All branches keep identical pumps.
    this.generation=1;this.spawn();w.notice('Founders removed · '+this.branch+' dial');
  }
  weather(value){
    if(this.commands.length>=64)throw Error('Weather command limit');
    this.w.action('weather',value);this.commands.push([this.w.t,value]);
  }
  step(){
    const w=this.w;
    if(w.t>=LIMIT)throw Error('Population trial complete');
    w.step();
    if(w.t===CUT){this.replace();return}
    if(w.t===CUT+36)this.early=w.tank-this.checkpoint.tank;
    if(w.t%3!==0)return;
    for(let k=0;k<3;k++){
      const a=this.people[(k+w.t/3)%3],view=this.observe(a),cmd=decide(a,view);
      const effect=this.act(a,cmd);
      const told=[];
      // Local, first-hand reports only. Everyone must make a first trial before taking advice.
      if(cmd.op==='test')for(const peer of this.people){
        if(peer===a||peer.first===null||dist(w.tiles[a.pos],w.tiles[peer.pos])>1)continue;
        const data=peer.notes[w.weather]??=[null,null,null],r=a.records.at(-1);
        if(data[r.dial]!==null)continue;
        data[r.dial]=r.litres;peer.mail.push({...r,from:a.name});told.push(peer.name);
      }
      this.log.push({told,generation:this.generation,actor:a.name,view,cmd,effect,to:a.pos,stamina:a.stamina});
    }
  }
  until(t){if(!Number.isInteger(t)||t<this.w.t||t>LIMIT)throw Error('Invalid time');while(this.w.t<t)this.step();return this}
  record(){return {version:VERSION,seed:this.w.seed,branch:this.branch,policy:this.policy,ticks:this.w.t,weather:copy(this.commands)}}
  static replay(Engine,r){
    if(!r||r.version!==VERSION||!Number.isInteger(r.seed)||!BRANCHES.includes(r.branch)||
       !['learn','fixed'].includes(r.policy)||!Number.isInteger(r.ticks)||r.ticks<0||r.ticks>LIMIT||
       !Array.isArray(r.weather)||r.weather.length>64)throw Error('Invalid population record');
    const s=new Society(Engine,r.seed,r.branch,r.policy);
    for(const row of r.weather){
      if(!Array.isArray(row)||row.length!==2||row[0]>r.ticks)throw Error('Invalid intervention');
      s.until(row[0]);s.weather(row[1]);
    }
    return s.until(r.ticks);
  }
}
function compare(Engine,seed,policy='learn',weather=[]){
  return BRANCHES.map(branch=>{
    const s=Society.replay(Engine,{version:VERSION,seed,policy,branch,weather,ticks:LIMIT});
    const c=s.checkpoint;
    return {seed,branch,policy,founderTests:c.tests,founderDial:DIALS[c.dial]||'-',
      first:s.people.map(a=>DIALS[a.first]||'-').join(''),tests:sum(s.people.map(a=>a.tests)),
      builds:sum(s.people.map(a=>a.builds)),first36:s.early,litres:s.w.tank-c.tank};
  });
}
if(typeof module!=='undefined'&&module.exports){
  module.exports={Society,assay,compare,decide,pick,belief,CUT,LIMIT,VERSION};return;
}

// Browser integration. Keep the manually edited world suspended during a population trial.
const ui=document.createElement('section'),overlay=document.createElement('div');
const style=document.createElement('style');
style.textContent=`
#colony{background:linear-gradient(125deg,#183b3c,#10282f);border-top:2px solid #a7e3bb}
#colony button,#colony select{font-size:12px;padding:7px}
#colony .person{display:grid;grid-template-columns:13px 42px 1fr 21px;width:100%;gap:5px;align-items:center;margin:4px 0;text-align:left;background:#10282f}
.person i,.walker i{display:block;height:10px;width:10px;background:var(--vest);border-radius:50%}
.person span{font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#colony progress{width:100%;height:5px;accent-color:#bcf5a9}
#citizens{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
.walker{position:absolute;left:0;top:0;width:16px;height:29px;transform-origin:50% 100%;filter:drop-shadow(0 2px 2px #14241f80)}
.walker i{position:absolute;left:1px;top:10px;width:14px;height:14px;border:1.5px solid #15262c;border-radius:5px 5px 3px 3px}
.walker:before{content:'';position:absolute;left:2px;width:12px;height:12px;box-sizing:border-box;border:2px solid #17353b;background:#ffdfbd;border-radius:50%;z-index:1}
.walker:after{content:'';position:absolute;top:23px;left:3px;width:4px;height:6px;background:#192c35;box-shadow:6px 0 #192c35}
.walker b{position:absolute;left:8px;bottom:32px;transform:translateX(-50%);font:600 11px system-ui;background:#10262f;color:var(--vest);border-radius:10px;padding:2px 6px}
#colony p{margin:5px 0 8px}#colony .bar{margin-top:6px}#tools,#msg{z-index:3}
#body table{width:100%;border-collapse:collapse;font:13px monospace}#body td,#body th{padding:8px 3px;text-align:left;border-bottom:1px solid #476069}
#body details{margin-top:12px}#body pre{white-space:pre-wrap;font-size:11px;overflow-wrap:anywhere}
`;
document.head.append(style);
ui.id='colony';overlay.id='citizens';overlay.setAttribute('aria-hidden','true');
$('field').prepend(ui);$('stage').append(overlay);
ui.innerHTML=`<div class="row"><small>02 / POPULATION</small><span id="era" class="minor"></span></div>
<div id="intro"><h2>Start a society</h2><p>Watch three learners test pumps, share results and build. A new generation arrives at tick 288.</p></div>
<div id="roster"></div><div class="row gap"><label for="inherit">Founder mark</label><select id="inherit"><option value="intact">Intact</option><option value="blank">Erased</option><option value="rotated">Rotated</option></select></div>
<div class="bar"><button id="born" class="go">Start agents</button><button id="fork">Compare branches</button></div>
<div class="bar" id="jump"><button id="cut">To turnover</button><button id="finish">Finish</button><button id="audit">Log ↓</button><button id="leave">Exit</button></div>
<p id="phaseNote"></p>`;
const colors=['#ffe193','#9ce5ff','#ffb5ca'];
overlay.innerHTML=colors.map(c=>'<div class="walker" style="--vest:'+c+'"><i></i><b></b></div>').join('');
let society=null,parked=null;
const base={update,advance,replace,save:$('save').onclick,weather:$('weather').onchange};
function drawPeople(project,w){
  if(!society||w!==society.w)return;
  society.people.forEach((a,k)=>{
    const v=w.tiles[a.pos], [x,y]=project(v.x,v.z,Math.max(v.y,w.level)+.2);
    const el=overlay.children[k],group=society.people.filter(b=>b.pos===a.pos);
    const dx=(group.indexOf(a)-(group.length-1)/2)*32;
    el.style.transform='translate('+(x-8+dx)+'px,'+(y-29)+'px)';
    el.lastElementChild.hidden=!markers;
  });
}
window.drawCitizens=drawPeople;
function render(){
  const s=society;
  $('intro').hidden=!!s;overlay.hidden=!s;$('jump').style.display=s?'flex':'none';
  $('born').textContent=s?'Restart':'Start agents';
  $('era').textContent=!s?'LOCAL AI':s.generation?'SUCCESSORS':'FOUNDERS';
  $('play').disabled=$('step').disabled=!!s&&world.t>=LIMIT;
  for(const b of [...$('settings').children,$('build'),$('gather'),$('buildType')])b.disabled=!!s;
  $('phaseNote').textContent=s?'Agents control construction and shade. Exit restores your field world.':'Starts a fresh trial on this seed. Your field world stays paused.';
  if(!s){$('roster').innerHTML='';return}
  $('cut').disabled=world.t>=CUT;$('finish').disabled=world.t>=LIMIT;
  // Keep the same buttons between ticks. Replacing them would lose clicks and keyboard focus.
  const roster=$('roster');
  if(!roster.firstChild)roster.innerHTML='<progress max="'+LIMIT+'"></progress><div class="row"><small></small><small>Stamina / 18</small></div>'+
    colors.map((c,k)=>'<button class="person" data-person="'+k+'" style="--vest:'+c+'"><i></i><b></b><span></span><small></small></button>').join('')+'<small></small>';
  const put=(el,text)=>{if(el.textContent!==String(text))el.textContent=text};
  roster.firstChild.value=world.t;
  put(roster.children[1].firstChild,'Tick '+world.t+' / '+LIMIT);
  s.people.forEach((a,k)=>{
    const [,name,last,stamina]=roster.children[k+2].children;
    put(name,a.name);put(last,a.last);put(stamina,a.stamina);
    put(overlay.children[k].lastElementChild,a.name);
  });
  const total=sum(s.people.map(a=>a.tests)),mail=sum(s.people.map(a=>a.mail.length));
  put(roster.lastChild,total+' trials · '+mail+' reports · Dial '+(DIALS[s.dial]||'–'));
  const tile=world.tiles[selected];
  if(tile.build==='Cabin')$('inspect').textContent='Dry cabin rest restores 12 stamina. Outdoor rest restores 3.';
  if(tile.build==='Lab')$('inspect').textContent='Dry labs run pump tests for 1 energy and 2 stamina. Founder mark '+(DIALS[s.mark]||'absent')+'.';
}
update=function(){base.update();render()};
advance=function(n){
  if(!society)return base.advance(n);
  try{society.until(Math.min(LIMIT,world.t+Math.floor(n)))}catch(err){toggle(false);tell(err.message)}
  if(world.t>=LIMIT)toggle(false);
  dirty=true;update();
};
replace=function(w){society=parked=null;acc=0;base.replace(w)};
function start(s,run){
  if(!society)parked=world;
  society=s;$('inherit').value=s.branch;acc=0;base.replace(s.w);
  if(run&&s.w.t<LIMIT)toggle(true);
}
$('born').onclick=()=>start(new Society(World,world.seed,$('inherit').value),true);
$('leave').onclick=()=>replace(parked);
$('inherit').onchange=()=>{
  if(!society)return;
  start(Society.replay(World,{...society.record(),branch:$('inherit').value}),false);
  tell('Replayed with '+society.branch+' founder mark');
};
$('weather').onchange=e=>{
  if(!society)return base.weather(e);
  try{society.weather($('weather').value)}catch(err){tell(err.message)}
  dirty=true;update();
};
$('cut').onclick=()=>{toggle(false);advance(CUT-world.t)};
$('finish').onclick=()=>{toggle(false);advance(LIMIT-world.t)};
$('roster').onclick=e=>{
  const btn=e.target.closest('[data-person]');if(!btn||!society)return;
  const a=society.people[+btn.dataset.person],s=society;
  select(a.pos);
  const last=s.log.findLast(r=>r.actor===a.name);
  const data=Object.entries(a.notes).map(([key,row])=>'<tr><td>'+key+'</td>'+row.map(n=>'<td>'+(n===null?'–':n.toFixed(3))+'</td>').join('')+'</tr>').join('');
  show('<small>LOCAL LEARNER · '+a.stamina+' / 18 STAMINA</small><h2>'+a.name+'</h2><p>'+a.last+' · '+a.tests+' tests · '+a.harvest+' gathered · '+a.builds+' built</p>'+
    '<p>Inspected mark · '+(a.inspected?(DIALS[a.hint]||'blank'):'unread')+'<br>Received '+a.mail.length+' nearby reports. Visited '+Object.keys(a.visits).length+' tiles.</p>'+
    '<table><tr><th>Lab L/day</th><th>A</th><th>B</th><th>C</th></tr>'+data+'</table>'+
    '<p>Unknown settings are tested first. When all three are known, choose the highest measured yield for this weather. Reports come from neighbours within one tile.</p>'+
    (last?'<details><summary>Last observation & action</summary><pre id="seen"></pre></details>':''));
  if(last)$('seen').textContent=JSON.stringify(last,null,2);
};
$('fork').onclick=()=>{
  toggle(false);
  const rows=compare(World,world.seed,society?.policy||'learn',society?.commands||[]);
  show('<small>MATCHED WORLDS · SEED '+world.seed+'</small><h2>What survives turnover?</h2>'+
    '<p>Each run rebuilds the same founding history. At tick 288 three fresh learners inherit the land and machines. Only the readable mark changes.</p>'+
    '<table><tr><th>Mark</th><th>First dials</th><th>36 ticks</th><th>288 ticks</th></tr>'+
    rows.map(r=>'<tr><td>'+r.branch+'</td><td>'+r.first+'</td><td>'+r.first36.toFixed(3)+'</td><td>'+r.litres.toFixed(3)+'</td></tr>').join('')+
    '</table><p>Litres added to the live tank after replacement. First dials follow Mira, Sol and Kai. Rotated means one click forward. It may still work.</p><p>Fresh simulation with '+(society?'this trial’s weather commands.':'automatic weather. Manual field edits are excluded.')+'</p>');
};
function download(data,suffix){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download='GENESIS-'+world.seed+'-'+suffix+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('save').onclick=()=>society?download(society.record(),'society-t'+world.t):base.save();
$('audit').onclick=()=>download({record:society.record(),checkpoint:society.checkpoint,decisions:society.log,
    agents:society.people,actions:world.actions},'audit');
$('upload').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    if(f.size>2000000)throw Error('Choose an exported run under 2 MB, not an audit log');
    const r=JSON.parse(await f.text());
    if(r.version===VERSION)start(Society.replay(World,r),false);else replace(World.replay(r));
    tell('Run restored · tick '+world.t);
  }catch(err){tell('Cannot load run · '+err.message)}
  e.target.value='';
};
$('reset').onclick=()=>society?start(new Society(World,world.seed,society.branch,society.policy),false):replace(new World(world.seed));
$('guide').onclick=()=>show('<small>GENESIS · FIELD GUIDE</small><h2>Two ways to explore</h2><p>Drag to orbit, Shift-drag to pan, scroll to zoom. Click a tile or marker to inspect. Gather wood and ore on dry land. Solar stations power construction. Use the pump experiment to compare exposure settings.</p><p>Start agents runs a 576-tick trial on a fresh copy of this seed. Click a name to see local observations and learned measurements. Dry cabins restore stamina. Labs simulate one controlled day per test. The last test sets the shared pump schedule.</p><p>At tick 288 every learner is replaced. Compare branches measures the effect of changing the inherited mark. Export saves a replay. Log downloads observations for analysis. Exit returns to the manual field.</p>');
render();
})();
