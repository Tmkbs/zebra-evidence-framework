"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const E=require("./strategy-evolution.cjs"),G=require("./answer-guidance.cjs"),R=require("./review-pairs.cjs");
const initializationAudit=require("./audit-strategy-evolution.cjs");
const hash=s=>crypto.createHash("sha256").update(s).digest("hex");
const url="https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/";
// These are deliberately synthetic receipts for software regression tests.
// They must never be presented as live model runs or human judgments.
function contextDigest(plan,e){
 return hash(JSON.stringify({question:plan.question,context:plan.context,product:plan.product,
  version:plan.version,evidence_sha256:e,version_context:plan.version_context,
  source_applicability:plan.source_applicability}));
}
function fixture(p){
 const text="Synthetic excerpt, not a real model or device test.";
 const sources=[{id:"E1",url,text,excerpt_sha256:hash(text),body_sha256:"a".repeat(64),retrieved_at:"2026-11-26T00:00:00Z"}];
 const e=hash(JSON.stringify(sources.map(({id,url,text})=>({id,url,text}))));
 return {schema:"zebra-strategy-fitness/v1",generation:p.generation,case_split:"development",
  evidence_kind:"reviewed_model_runs",reviewer:"Synthetic fixture only",independent_review_confirmed:true,
  rounds:p.candidates.map((c,i)=>{
   const rows=[0,1,2].map(j=>{
    const plan={question:"Synthetic fixture question "+j+"?",product:"datawedge",version:"6.8",context:"",
     version_context:{kind:"runtime",reported_installed_version:"6.8.1"},source_applicability:"operator_confirmed"};
    const raw_answer="Synthetic candidate "+i+" case "+j;
    return {id:"fixture-"+j,source_group:"fixture:"+j,question_sha256:hash(plan.question.toLowerCase()),
     question_origin:"original_public_question",origin_verified_by_operator:true,status:"planned_or_executed",
     result:{mode:"live_guided_answer",strategy_candidate_id:c.id,model_runs_completed:1,model_attempts:1,
      plan,sources,evidence_sha256:e,frozen_input_sha256:contextDigest(plan,e),signals:{},settings:{temperature:0,max_tokens:1800},
      runs:[{mode:"guided",completed:true,model_identity_reported:true,model:"fixture-only",raw_answer,
       raw_answer_sha256:hash(raw_answer),prompt_sha256:hash(JSON.stringify(G.prompt(plan,sources,"guided",{},c)))}]}};
   });
   return {candidate_id:c.id,report:{schema:"zebra-answer-batch/v1",summary:{mode:"guided"},rows},
    reviews:rows.map(r=>({id:r.id,raw_answer_sha256:r.result.runs[0].raw_answer_sha256,
     scores:Object.fromEntries(E.dimensions.map(d=>[d,i<2?2:1])),critical_error:i===0,rationale:"Synthetic test rubric."}))};
  })};
}
test("context-bound receipts pass; real offspring lineage can be replayed",()=>{
 const p=E.initial(26),f=fixture(p),n=E.advance(p,f);
 assert.equal(n.generation,1);
 assert.equal(n.selection.selected_parent_ids[0],p.candidates[1].id);
 assert.equal(n.selection.offspring.length,2);
 assert.equal(n.promotion_approved,false);
 assert.equal(n.selection.held_out_status,"not_evaluated");
 assert.equal(n.candidates.filter(c=>p.candidates.some(x=>x.id===c.id)).length,2);
 assert.deepEqual(n,E.advance(p,f));
 for(const t of n.selection.offspring){
  const child=n.candidates.find(c=>c.id===t.candidate_id);
  const [a,b]=t.parent_ids.map(id=>p.candidates.find(c=>c.id===id));
  const prefix=a.order.slice(0,t.crossover_cut);
  assert.deepEqual(t.before_mutation,[...prefix,...b.order.filter(id=>!prefix.includes(id))]);
  const replay=[...t.before_mutation],[i,j]=t.swap_positions;
  assert.notEqual(i,j);
  [replay[i],replay[j]]=[replay[j],replay[i]];
  assert.deepEqual(child.order,replay);
  assert.equal(t.emphasis_before,a.emphasis);
  assert.equal(t.emphasis_after,child.emphasis);
 }
});
test("changing source applicability invalidates the frozen receipt",()=>{
 const p=E.initial(26),f=fixture(p),r=f.rounds[0].report.rows[0].result;
 r.plan.source_applicability="unreviewed";
 r.runs[0].prompt_sha256=hash(JSON.stringify(G.prompt(r.plan,r.sources,"guided",{},p.candidates[0])));
 assert.throws(()=>E.advance(p,f),/Frozen input digest mismatch/);
});
test("paired-review validator uses the same version-context receipt",()=>{
 const p=E.initial(26),row=fixture(p).rounds[0].report.rows[0],r=row.result;
 row.forum_url="https://developer.zebra.com/content/fixture";
 row.source_group=row.forum_url;
 r.mode="live_paired_answer";r.pair_valid=true;r.model_runs_completed=2;r.model_attempts=2;r.run_id="fixture";
 r.runs=["baseline","guided"].map(mode=>({mode,completed:true,model_identity_reported:true,model:"fixture-only",
  prompt_sha256:hash(JSON.stringify(G.prompt(r.plan,r.sources,mode,{}))),raw_answer:mode+" fixture answer",
  raw_answer_sha256:hash(mode+" fixture answer"),ran_at:"2026-11-26T00:00:00Z"}));
 assert.equal(R.inspect(row),"");
 r.plan.source_applicability="unreviewed";
 assert.equal(R.inspect(row),"input_digest_mismatch");
});

test("reproducible initialization coverage audit is part of the regression suite",()=>{
 const result=initializationAudit.run();
 assert.equal(result.model_calls,0);
 assert.equal(result.answer_quality_measured,false);
 assert.equal(result.possible_random_orders,719);
 assert.equal(result.possible_random_genomes,1438);
 for(const range of result.ranges){
  assert.deepEqual(range.legacy,{orders:179,genomes:179});
  assert.deepEqual(range.revised,{orders:719,genomes:1438});
 }
});
