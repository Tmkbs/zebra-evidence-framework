"use strict";
// A readable presentation of the actual frozen experiment, not another optimizer.
const assert=require("node:assert/strict");
const pilot=require("./evolution-retrieval-pilot.cjs");
const followup=require("./evolution-retrieval-followup.cjs");
const fixed=(n)=>n.toFixed(4);
const vec=(a)=>"["+a.join(", ")+"]";
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function renderPilot(r){
 const f=r.folds[0]; // Fixed first fold, never selected by its result.
 const e=f.evolution_trace,random=f.random_trace;
 assert.equal(e.length,r.budget);
 assert.equal(random.length,r.budget);
 assert.deepEqual(e.slice(0,r.population),random.slice(0,r.population));
 for(const trace of [e,random]){
  for(let i=1;i<trace.length;i++)assert.ok(trace[i].best+1e-14>=trace[i-1].best);
 }
 const child=e.find(x=>x.event.kind==="offspring");
 assert.ok(child,"No recorded offspring");
 const v=child.event;
 for(const parent of v.parents)assert.ok(e.slice(0,child.evaluations-1).some(x=>same(x.w,parent)));
 const cross=v.parents[0].map((g,i)=>v.mask[i]?g:v.parents[1][i]);
 assert.deepEqual(cross,v.crossover);
 assert.equal(v.mutation.from,cross[v.mutation.gene]);
 cross[v.mutation.gene]=v.mutation.to;
 assert.deepEqual(child.w,cross);
 const rows=[
 "ZEBRA / EVOLUTIONARY COMPUTATION — OFFLINE REPRODUCTION",
 "",
 "1. DATA AND TASK",
 "Rank archived TechDocs topic families for original public developer-question titles.",
 "Documents: "+r.documents+" | Questions: "+r.total_cases+" | Eligible: "+r.eligible_cases+" | Citation groups: "+r.groups,
 "Excluded: "+r.excluded_no_citations+" no citation; "+r.excluded_no_catalog_match+" no catalog match.",
 "Genes (weights 0–15): "+r.genes.join(" | "),
 "Budget: "+r.budget+" unique genotypes per search; initial pool: "+r.population+"; model calls: "+r.model_calls,
 "",
 "2. ACTUAL SEARCH TRACE — FIXED FOLD 1",
 "Training: "+f.train+" | Held-out: "+f.test+" | Shared initialization: verified",
 ...e.slice(0,r.population).map(x=>"  initial "+String(x.evaluations).padStart(2)+" "+vec(x.w)+" fitness="+fixed(x.fitness)),
 "First actual accepted offspring, evaluation "+child.evaluations+":",
 "  Selected parent A  "+vec(v.parents[0]),
 "  Selected parent B  "+vec(v.parents[1]),
 "  Uniform crossover mask "+vec(v.mask),
 "  Before mutation    "+vec(v.crossover),
 "  Mutation: "+r.genes[v.mutation.gene]+" "+v.mutation.from+" -> "+v.mutation.to,
 "  Child              "+vec(child.w)+" fitness="+fixed(child.fitness),
 "",
 "Evaluations | Best training MRR (evolution / random)",
 ...[r.population,16,32,r.budget].filter((n,i,a)=>n<=r.budget&&a.indexOf(n)===i).map(n=>"  "+String(n).padStart(2)+" | "+fixed(e[n-1].best)+" / "+fixed(random[n-1].best)),
 "Selected evolutionary weights: "+vec(f.weights.evolution),
 "",
 "3. HELD-OUT RESULTS — ALL CITATION-GROUP FOLDS",
 "Method       MRR      Hit@5",
 ...Object.entries(r.aggregate).map(([k,m])=>k.padEnd(12)+fixed(m.mrr).padEnd(9)+Math.round(m.hit5*r.eligible_cases)+"/"+r.eligible_cases),
 "Fixed fold 1 question(s):",
 ...r.results.filter(x=>x.fold===1).map(x=>"  "+x.title+"\n  cited-family ranks: "+Object.entries(x.ranks).map(([k,n])=>k+"="+n).join(", ")),
 "",
 "Decision: do not promote learned weights. This pilot tests retrieval of archived citation families, not answer accuracy or device behavior.",
 "BM25 is a mandatory baseline; a higher training fitness does not guarantee higher held-out performance."
 ];
 return rows.join("\n");
}
function renderFollowup(r){
 const names=["bm25","equal","random","evolution","random_anchor","evolution_anchor","random_group","evolution_group"];
 const metric=(set,name)=>set[name]||set.methods[name];
 const rows=[
 "4. FROZEN FOLLOW-UP — "+r.seeds.length+" SEEDS",
 "Original: "+r.counts.old+" cases, "+r.counts.oldEligible+" eligible.",
 "Additional archive cases: "+r.counts.additional+"; "+r.counts.newEligible+" eligible; "+r.counts.newUnseenCitation+" with no prior citation-family overlap.",
 "Additional cases never participate in weight selection.",
 "Method".padEnd(22)+"Original CV  Additional   Unseen citations (MRR)",
 ...names.map(n=>n.padEnd(22)+fixed(metric(r.oldCV,n).mrr).padEnd(13)+fixed(metric(r.newFrozen,n).mrr).padEnd(13)+fixed(metric(r.newUnseen,n).mrr)),
 "",
 "Plain evolution / random, additional cases: "+fixed(r.newFrozen.methods.evolution.mrr)+" / "+fixed(r.newFrozen.methods.random.mrr),
 "Equal-weight ranking needs no evolutionary search and must be considered.",
 "Ten seeds reuse the same archive cases; they are not independent test datasets.",
 "These are archive citation proxies, not independent human relevance judgments.",
 "Do not promote any learned weights from these exploratory results.",
 "Model calls: "+r.modelCalls
 ];
 return rows.join("\n");
}
function main(args=process.argv.slice(2)){
 if(args.some(x=>x!=="--followup"))throw Error("Usage: node analysis/ec-demo.cjs [--followup]");
 console.log(renderPilot(pilot.run(pilot.data)));
 if(args.includes("--followup"))console.log("\n"+renderFollowup(followup.run(pilot,followup.additional)));
}
module.exports={renderPilot,renderFollowup,main};
if(require.main===module)main();
