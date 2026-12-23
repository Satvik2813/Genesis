'use strict';
// Run directly for CSV. With --trace SEED [branch] produce the complete decision audit.
const {loadEngine}=require('./lib/load-engine.cjs');
const {Society,compare,LIMIT}=require('../society.js');
const {World}=loadEngine();
const args=process.argv.slice(2);
if(args[0]==='--trace'){
  if(!/^\d{1,6}$/.test(args[1])||args.length>3)throw Error('Expected --trace SEED [intact|blank|rotated]');
  const s=new Society(World,Number(args[1]),args[2]||'intact').until(LIMIT);
  console.log(JSON.stringify({record:s.record(),checkpoint:s.checkpoint,decisions:s.log,agents:s.people,actions:s.w.actions}));
}else{
  const count=args.length===0?24:Number(args[0]);
  if(args.length>1||!Number.isInteger(count)||count<1||count>1000)throw Error('Use 1 to 1000 seeds');
  const rows=[];
  for(let seed=0;seed<count;seed++){
    for(const policy of ['learn','fixed'])rows.push(...compare(World,seed,policy));
  }
  console.log(Object.keys(rows[0]).join(','));
  for(const row of rows)console.log(Object.values(row).map(x=>typeof x==='number'&&!Number.isInteger(x)?x.toFixed(9):x).join(','));
}
