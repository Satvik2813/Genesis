'use strict';
// node research/verify-population.cjs
// Add --stress to run 256 further worlds with alternating weather interventions.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {Society}=require('../society.js');
const {World}=require('./lib/load-engine.cjs').loadEngine();
const lines=readFileSync(join(__dirname,'examples/population-48.csv'),'utf8').trim().split(/\r?\n/);
assert.equal(lines.shift(),'seed,branch,policy,founderTests,founderDial,first,tests,builds,first36,litres');
const series=new Map();
for(const line of lines){
  const fields=line.split(',');
  assert.equal(fields.length,10);
  const [seed,branch,policy]=fields;
  const key=policy+'/'+branch;
  if(!series.has(key))series.set(key,new Map());
  const rows=series.get(key);
  assert.ok(Number.isInteger(+seed)&&+seed>=0&&+seed<48&&!rows.has(+seed));
  assert.ok(+fields[8]>=0&&+fields[9]>=+fields[8]);
  rows.set(+seed,fields.slice(8).map(v=>Math.round(Number(v)*1e9)));
}
assert.equal(series.size,6);
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length/1e9;
for(const [name,rows] of series){
  assert.equal(rows.size,48);
  console.log(name,...[0,1].map(i=>mean([...rows.values()].map(x=>x[i])).toFixed(5)));
}
for(const [a,b] of [['learn/intact','learn/blank'],['learn/intact','learn/rotated'],
  ['learn/blank','fixed/blank'],['fixed/intact','fixed/blank'],['fixed/intact','fixed/rotated']]){
  for(const i of [0,1]){
    const delta=Array.from({length:48},(_,seed)=>series.get(a).get(seed)[i]-series.get(b).get(seed)[i]);
    console.log(a,'minus',b,[36,288][i],'ticks',mean(delta).toFixed(5),'L',
      'wins/ties/losses',[1,0,-1].map(sign=>delta.filter(d=>Math.sign(d)===sign).length).join('/'));
  }
}
if(process.argv.includes('--stress')){
  const totals={worlds:0,decisions:0,rests:0,moves:0,replays:0};
  for(let n=0;n<256;n++){
    const seed=n===255?999999:((n+1)*2267+31561)%1000000;
    const s=new Society(World,seed,['intact','rotated','blank'][n%3]);
    for(let j=0;j<12;j++){
      s.weather(['Drought','Clear','Flood','Rain','auto'][(n+j)%5]);
      s.until((j+1)*48);
    }
    const w=s.w;
    assert.ok(w.wood>=0&&w.ore>=0&&w.water>=0&&w.energy>=0);
    assert.ok(Math.abs(w.tank+w.water+w.evaporated-w.rainIn-8)<1e-8);
    assert.equal(w.wood+w.spentWood+w.tiles.reduce((x,y)=>x+y.trees,0),w.startTimber);
    assert.equal(w.ore+w.spentOre+w.tiles.reduce((x,y)=>x+y.ore,0),w.startOre);
    for(const d of s.log){
      assert.ok(d.stamina>=0&&d.stamina<=18);
      if(d.cmd.op==='rest')totals.rests++;
      if(d.cmd.op==='move')totals.moves++;
    }
    totals.worlds++;totals.decisions+=s.log.length;
    if(n%32===0){
      assert.equal(JSON.stringify(s),JSON.stringify(Society.replay(World,s.record())));
      totals.replays++;
    }
  }
  console.log(totals);
}
