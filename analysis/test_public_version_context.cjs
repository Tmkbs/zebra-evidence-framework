"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const B=require("./batch-answer.cjs");
const G=require("./answer-guidance.cjs");
const I=require("../classroom/guidance-intake.js");
const P=require("../classroom/guidance-planner.js");
const archive=require("./archived-version-context.json");
const [tc26,tc52,web,intent]=archive.cases;
const [keystroke,ocr,battery]=archive.additional_context_cases;
const docs={
 [tc26.public_case_id]:"https://techdocs.zebra.com/emdk-for-xamarin/7-0/tutorial/barcodeapitutorial/#initscanner",
 [web.public_case_id]:"https://techdocs.zebra.com/enterprise-browser/5-6/api/file/",
 [intent.public_case_id]:"https://techdocs.zebra.com/datawedge/6-2/guide/setup/#intentoutput",
 [keystroke.public_case_id]:"https://techdocs.zebra.com/datawedge/13-0/guide/output/keystroke/",
 [ocr.public_case_id]:"https://techdocs.zebra.com/datawedge/11-2/guide/input/workflow/",
 [battery.public_case_id]:"https://techdocs.zebra.com/enterprise-browser/3-4/api/battery/"
};
const installedQuestion=/what exact software version or build is installed/i;
const targetQuestion=/which target devices/i;
const record=(c,question="What configuration applies to this archived technical report?")=>
 [c.public_case_id,"Public forum (archived)",c.forum_url,question,docs[c.public_case_id],"99.99.99", "Do not use this editorial recommendation"].join(",");
const csv=(...rows)=>[
 "Case ID,Source type,Source URL,Question,Target TechDocs Page / Section,Problem version,Recommended TechDocs Action",
 ...rows
].join("\n");
const never=()=>assert.fail("Unexpected network or model call");
const has=(plan,re)=>plan.clarification.some(q=>re.test(q));
test("the existing CSV export maps stable forum IDs and URLs while preserving edition hints",async()=>{
 const p=B.csvPacket(csv(record(tc26),record(web,"What scan control options apply to a proposed Android web integration?"),
  record(intent,"My app does not receive DataWedge broadcast intents."),
  "LEGACY-1,Historical external,https://example.com/,Outside record,https://example.com/,1.0,Unused"));
 const r=await B.execute(p,{request:never});
 assert.equal(r.csv_intake.total_input_rows,4);
 assert.equal(r.csv_intake.skipped_rows,1);
 assert.equal(r.csv_intake.rows_with_forum_url,3);
 assert.equal(r.csv_intake.rows_with_supported_edition_hint,2);
 assert.deepEqual(r.rows.map(r=>r.forum_url),[tc26,web,intent].map(c=>c.forum_url));
 const [x,w,d]=r.rows.map(r=>r.result.plan);
 assert.equal(x.document_hint.version,"7.0");
 assert.equal(x.document_hint.product_supported,false);
 assert.equal(x.product,""); // Xamarin must not be replaced with EMDK for Android.
 assert.ok(has(x,installedQuestion));
 assert.equal(w.version_context.target_configuration_state,"undecided");
 assert.ok(has(w,targetQuestion));
 assert.ok(!has(w,installedQuestion));
 assert.equal(d.version_context.reported_installed_version,"6.2.23");
 assert.equal(d.document_hint.version,"6.2");
 assert.ok(!has(d,installedQuestion));
 assert.ok(r.rows.every(r=>r.result.plan.version===""&&r.result.plan.source_urls.length===0&&
  !r.origin_verified_by_operator&&!r.evaluation_eligible&&!r.result.plan.installed_version_verified));
 assert.equal(r.summary.model_runs_completed,0);
 const live=await B.execute(p,{mode:"guided",allowNetwork:true,request:never});
 assert.ok(live.rows.every(r=>r.status==="network_not_authorized"));
});
test("TC52 retains missing DataWedge release even when 6.2 is selected as the document edition",()=>{
 const row={id:tc52.id,forum_url:tc52.forum_url};
 const context=I.publicCaseContext(row,archive,{manifest:true});
 const p=P.prepare({...context,question:"MultiBarcode does not work after configuration with ACTION_DATAWEDGE_FROM_6_2.",
  version:"6.2",source_urls:["https://techdocs.zebra.com/datawedge/6-2/guide/setup/"],source_applicability_reviewed:true});
 assert.equal(p.version_context.reported_installed_version,null);
 assert.ok(has(p,installedQuestion));
 assert.equal(p.state,"clarification_required");
});
test("independent first posts cover a reported 13.0.325 build, an OCR target, and a sample request",async()=>{
 const packet=B.csvPacket(csv(record(keystroke,"Why is DataWedge keystroke output missing at startup?"),
  record(ocr,"How should I configure Free Form OCR in a planned application?"),
  record(battery,"Is there an Enterprise Browser smart battery status code example?")));
 const r=await B.execute(packet,{request:never});
 const [k,o,b]=r.rows.map(r=>r.result.plan);
 assert.equal(k.version_context.reported_installed_version,"13.0.325");
 assert.equal(k.document_hint.version,"13.0");
 assert.ok(!has(k,installedQuestion));
 assert.equal(o.version_context.reported_installed_version,null);
 assert.equal(o.document_hint.version,"11.2");
 assert.ok(has(o,targetQuestion));
 assert.ok(!has(o,installedQuestion));
 assert.equal(b.document_hint.version,"3.4");
 assert.ok(!has(b,installedQuestion));
 assert.ok(!has(b,targetQuestion));
});
test("mismatched IDs/URLs, unreviewed records, and latest links do not supply a runtime version",()=>{
 for(const [row,data] of [
  [{id:intent.public_case_id,forum_url:web.forum_url},archive],
  [{id:web.public_case_id,forum_url:intent.forum_url},archive],
  [{id:intent.public_case_id,forum_url:intent.forum_url},{cases:[{...intent,review_status:"not_reviewed"}]}]
 ]){
  const r=I.publicCaseContext(row,data);
  assert.equal(r.version_context.kind,"unknown");
  assert.equal(r.version_context.reported_installed_version,undefined);
 }
 assert.equal(P.documentHint("https://techdocs.zebra.com/datawedge/latest/guide/setup/"),null);
 assert.equal(P.documentHint("https://example.com/datawedge/6-2/guide/setup/"),null);
});
test("selected edition requires independent applicability review before retrieval",async()=>{
 const input={...I.publicCaseContext({id:intent.public_case_id,forum_url:intent.forum_url},archive),
  question:"Can this DataWedge broadcast receiver configuration work with the reported build after an upgrade?",
  version:"6.2",source_urls:[docs[intent.public_case_id]],public_only:true,action:"evidence"};
 const result=await G.run(input,{},never);
 assert.equal(result.mode,"plan_only");
 assert.equal(result.plan.source_applicability,"unreviewed");
 assert.ok(!has(result.plan,installedQuestion));
 assert.ok(!result.plan.strategies.some(s=>installedQuestion.test(s.next_question)));
 const p=P.prepare({...input,source_applicability_reviewed:true});
 assert.equal(p.state,"ready_for_source_retrieval");
 assert.equal(p.source_applicability,"operator_confirmed");
 assert.equal(p.installed_version_verified,false);
 assert.throws(()=>P.prepare({...input,version:"15.0",source_applicability_reviewed:true}),/selected product and documentation edition/);
});
test("specified target or release-irrelevant runtime question need no installed release",()=>{
 const input={question:"How can the scanner be controlled in this integration?",product:"datawedge",version:"6.2",
  source_urls:[docs[intent.public_case_id]],source_applicability_reviewed:true};
 for(const version_context of [
  {kind:"planning",target_configuration_state:"specified",target_configuration:"TC52 with Android 11, evaluating native data capture"},
  {kind:"runtime",installed_version_relevant:false}
 ]){
  const p=P.prepare({...input,version_context});
  assert.equal(p.state,"ready_for_source_retrieval");
  assert.ok(!has(p,installedQuestion));
  assert.ok(!has(p,targetQuestion));
 }
 assert.throws(()=>P.prepare({...input,version_context:{kind:"planning",reported_installed_version:"6.2.23"}}),/Inconsistent/);
});
test("both prompt arms share independent version fields and freeze the reported context",async()=>{
 const source=docs[intent.public_case_id].split("#")[0];
 const input={question:"How is DataWedge intent output configured?",product:"datawedge",version:"6.2",source_urls:[source],
  version_context:{kind:"runtime",reported_installed_version:"6.2.23"},source_applicability_reviewed:true,
  public_only:true,action:"evidence"};
 const fixture=async url=>{
  assert.equal(url,source);
  return new Response("<main><h2>Intent Output</h2><p>Illustrative text long enough for the mechanical evidence excerpt boundary. No actual device behavior or technical answer is demonstrated by this fixture.</p></main>",{headers:{"content-type":"text/html"}});
 };
 const r=await G.run(input,{},fixture);
 const other=await G.run({...input,version_context:{kind:"runtime",reported_installed_version:"6.2.24"}},{},fixture);
 assert.equal(r.model_runs_completed,0);
 assert.equal(r.evidence_sha256,other.evidence_sha256);
 assert.notEqual(r.frozen_input_sha256,other.frozen_input_sha256);
 const baseline=G.prompt(r.plan,r.sources,"baseline",r.signals);
 const guided=G.prompt(r.plan,r.sources,"guided",r.signals);
 assert.equal(baseline[1].content,guided[1].content);
 assert.equal(JSON.parse(baseline[1].content).documentation_edition,"6.2");
 assert.equal(JSON.parse(baseline[1].content).version_context.reported_installed_version,"6.2.23");
 for(const prompt of [baseline,guided])assert.match(prompt[0].content,/Never re-ask a supplied release/);
});
test("four additional reports preserve the affected device release separately from the document hint",async()=>{
 const cases=[
  ["ZF-1b034c8f202807a0","forum/25681","8.1.39","8.1"],
  ["ZF-4009379678418b01","content/mc3300x-rfid-stopped-working-updated-datawedge","8.2.16","8.2"],
  ["ZF-c2d1cc81b9768388","content/wt5400s-can-not-customize-barcode-decoders-datawedge","13.0.325","13.0"],
  ["ZF-dea1fcea2b5ca4c2","content/how-configure-profile-and-receive-datawedge-broadcast-receiver-intent-programatically-angular-ionic-app","15.0.9","15.0"]
 ];
 for(const [id,path,release,edition] of cases){
  const row=[id,"Public forum (archived)","https://developer.zebra.com/"+path,
   "Which version applies to this device configuration?",
   "https://techdocs.zebra.com/datawedge/"+edition.replace(".","-")+"/guide/","",""].join(",");
  const result=await B.execute(B.csvPacket(csv(row)),{request:never});
  const plan=result.rows[0].result.plan;
  assert.equal(plan.version_context.reported_installed_version,release,id);
  assert.equal(plan.document_hint.version,edition,id);
  assert.equal(plan.version,"",id);
  assert.equal(has(plan,installedQuestion),false,id);
  assert.equal(result.summary.model_runs_completed,0);
 }
});
