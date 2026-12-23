'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {World}=require('../research/lib/load-engine.cjs').loadEngine();
const {Society,pick,assay,VERSION,CUT,LIMIT,compare}=require('../society.js');
const fresh=(seed=2813,branch='intact')=>new Society(World,seed,branch);
const encode=JSON.stringify;

test('population module is available on the offline entry page',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  assert.match(html,/<script[^>]+src=["'](?:\.\/)?society\.js["']/);
});
test('every movement is local, every build on dry land, and messages stay local',()=>{
  const s=fresh().until(LIMIT);let reports=0;
  const positions={};
  for(const {view,to,actor,cmd,told,stamina} of s.log){
    const v=s.w.tiles[view.pos],t=s.w.tiles[to];
    assert.ok(stamina>=0&&stamina<=18);
    assert.ok(view.cells.every(x=>Math.abs(x.i-v.i)+Math.abs(x.j-v.j)<=3));
    assert.ok(!('mark' in view)&&!('mapping' in view)&&!('seed' in view));
    if(cmd.op==='move'){
      assert.equal(Math.abs(v.i-t.i)+Math.abs(v.j-t.j),1);
      assert.ok(t.y>Math.max(0,view.level));
    }else assert.equal(view.pos,to);
    if(cmd.op==='build')assert.ok(v.y>Math.max(0,view.level));
    positions[actor]=t;
    for(const name of told){
      const p=positions[name];assert.ok(Math.abs(t.i-p.i)+Math.abs(t.j-p.j)<=1);reports++;
    }
  }
  assert.ok(reports>0);
  for(const op of ['build','gather','rest','inspect','test','move'])assert.ok(s.log.some(x=>x.cmd.op===op));
});
test('remote, exhausted and underpowered actions cannot spend resources or add evidence',()=>{
  const s=fresh(),a=s.people[0];s.act(a,{op:'inspect'});
  assert.throws(()=>s.act(a,{op:'move',to:1}));
  assert.throws(()=>s.act(s.people[1],{op:'inspect'}));
  for(const dial of [-1,3,1.2,null,'1'])assert.throws(()=>s.act(a,{op:'test',dial}));
  a.stamina=0;
  assert.throws(()=>s.act(a,{op:'build',type:'Cabin'}));
  assert.throws(()=>s.act(a,{op:'test',dial:1}));
  assert.equal(a.stamina,0);
  s.act(a,{op:'rest'});assert.equal(a.stamina,3);
  s.w.energy=0;
  assert.throws(()=>s.act(a,{op:'test',dial:1}));
  assert.equal(a.tests,0);assert.equal(s.w.energy,0);assert.deepEqual(a.notes,{});
  a.pos=s.w.hubs[3];s.act(a,{op:'rest'});
  assert.equal(a.stamina,15);
});
test('inspecting an invalid mark gives no private information',()=>{
  const s=fresh(),a=s.people[0];s.mark=3;
  assert.equal(a.inspected,false);s.act(a,{op:'inspect'});assert.equal(a.hint,null);
});
test('all six dial permutations agree with chamber measurements and update choices',()=>{
  const mappings=new Set();
  for(let n=0;n<6;n++){
    const s=fresh(n),a=s.people[0];mappings.add(s.mapping.join());
    s.mark=s.mapping.indexOf('shade');s.act(a,{op:'inspect'});
    assert.equal(pick(a,'Clear'),s.mark);
    for(let j=0;j<3;j++)s.act(a,{op:'test',dial:pick(a,'Clear')});
    assert.equal(a.records[0].litres,0);assert.equal(a.records[0].chosen,s.mark);
    assert.equal(s.mapping[a.chosen],'cycle');assert.equal(s.w.shade,'cycle');
    for(const r of a.records)assert.equal(r.litres,assay(World,'Clear',s.mapping[r.dial]));
    assert.deepEqual(s.people[1].notes,{});
  }
  assert.equal(mappings.size,6);
});
test('first-generation removal keeps the exact physical state identical across branches',()=>{
  const branches=['intact','blank','rotated'].map(b=>fresh(2813,b).until(CUT));
  const [i,b,r]=branches;
  for(const s of branches){
    for(const a of s.people){
      assert.deepEqual(a.notes,{});assert.deepEqual(a.seen,{});assert.deepEqual(a.visits,{});
      assert.equal(a.tests+a.mail.length+a.records.length,0);assert.equal(a.inspected,false);
      assert.equal(a.hint,null);assert.equal(a.first,null);assert.equal(a.stamina,18);
    }
    const state=({events,...rest})=>encode(rest);
    assert.equal(state(i.w),state(s.w));assert.deepEqual(i.checkpoint,s.checkpoint);
    assert.deepEqual(i.log,s.log);
  }
  assert.equal(i.mark,i.checkpoint.dial);assert.equal(b.mark,null);assert.equal(r.mark,(i.mark+1)%3);
  for(const s of branches)s.until(CUT+24);
  assert.equal(i.people[0].first,i.mark);assert.equal(r.people[0].first,r.mark);
});
test('same seed replays on every tick and through founder turnover with manual weather',()=>{
  const s=fresh(7,'rotated'),t=fresh(7,'rotated');
  for(let i=0;i<LIMIT;i++){
    if([0,39,100,289,368].includes(i)){
      const m=({0:'Drought',39:'Flood',100:'Clear',289:'Rain',368:'auto'})[i];s.weather(m);t.weather(m);
    }
    s.step();t.step();
    assert.equal(encode(s.people),encode(t.people));assert.equal(s.w.tank,t.w.tank);
    assert.equal(encode(s.log.at(-1)),encode(t.log.at(-1)));
  }
  const replay=Society.replay(World,JSON.parse(encode(s.record())));
  assert.equal(encode(s),encode(replay));assert.throws(()=>s.step());
});
test('population replay rejects malformed times, policies, seeds and interventions',()=>{
  const r=fresh().record();assert.equal(r.version,VERSION);
  for(const patch of [{seed:-1},{seed:undefined},{branch:'unknown'},{policy:'__proto__'},{ticks:1.2},
    {ticks:LIMIT+1},{weather:[[1,'Clear']]},{ticks:3,weather:[[2,'Rain'],[1,'Clear']]},
    {weather:[[0,'rain']]},{weather:Array(65).fill([0,'Rain'])}]){
    assert.throws(()=>Society.replay(World,{...r,...patch}));
  }
});
test('matched comparison measures first dials and delivery for each branch, with finite material stocks',()=>{
  const rows=compare(World,2813);
  assert.deepEqual(rows.map(r=>r.first),['AAA','ABC','BBB']);
  for(const r of rows)assert.ok(r.tests>0&&r.litres>=r.first36&&r.first36>=0);
  for(const weather of ['Flood','Clear','Drought','Rain','auto']){
    const s=fresh(123);s.weather(weather);s.until(LIMIT);const w=s.w;
    assert.equal(w.wood+w.spentWood+w.tiles.reduce((x,y)=>x+y.trees,0),w.startTimber);
    assert.equal(w.ore+w.spentOre+w.tiles.reduce((x,y)=>x+y.ore,0),w.startOre);
    assert.ok(w.water>=0&&w.energy>=0&&Math.abs(w.tank+w.water+w.evaporated-w.rainIn-8)<1e-8);
  }
});
