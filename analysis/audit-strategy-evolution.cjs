"use strict";
// Compare the legacy initialization and the current implementation.
// No LLM calls and no answer-quality claims.
const assert=require("node:assert/strict");
const E=require("./strategy-evolution.cjs");
const ids=require("../classroom/answer-strategies.js").catalog().map(s=>s.id);
const focus=["minimal_clarification","explicit_boundary"];
const key=c=>JSON.stringify([c.order,c.emphasis]);
function legacy(seed){
 let s=seed>>>0;
 const random=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s%n};
 const list=focus.map(emphasis=>({order:[...ids],emphasis}));
 while(list.length<4){
  const order=[...ids];
  for(let i=order.length-1;i>0;i--){const j=random(i+1);[order[i],order[j]]=[order[j],order[i]]}
  const candidate={order,emphasis:focus[random(focus.length)]};
  if(!list.some(c=>key(c)===key(candidate)))list.push(candidate);
 }
 return list;
}
function audit(init,start,count){
 const orders=new Set(),genomes=new Set();
 for(let seed=start;seed<start+count;seed++){
  for(const c of init(seed).slice(2)){orders.add(JSON.stringify(c.order));genomes.add(key(c))}
 }
 return {orders:orders.size,genomes:genomes.size};
}
function run(){
 assert.equal(ids.length,6,"This comparison requires the original six-strategy registry");
 const ranges=[0,65536].map(start=>({start,count:65536,
  legacy:audit(legacy,start,65536),revised:audit(seed=>E.initial(seed).candidates,start,65536)}));
 for(const r of ranges){
  assert.deepEqual(r.legacy,{orders:179,genomes:179});
  assert.deepEqual(r.revised,{orders:719,genomes:1438});
 }
 return {schema:"zebra-evolution-initialization-audit/v1",random_slots_per_seed:2,
  possible_random_orders:719,possible_random_genomes:1438,ranges,
  model_calls:0,answer_quality_measured:false,
  scope:"Pooled initialization coverage only; neither uniformity nor downstream quality is established."};
}
if(require.main===module)console.log(JSON.stringify(run(),null,2));
module.exports={run};
