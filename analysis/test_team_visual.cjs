"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const T=require("../classroom/guidance-team-bridge.js"),S=require("../classroom/guidance-storyboard.js"),P=require("../classroom/guidance-planner.js");
const k=T.defaultReader;
test("team pilot preserves reader identity and historical reported version separately from article edition",()=>{
 const r=T.get(k),h=T.handoff(k);
 assert.equal(r.key,"dw62-intent-receiver");assert.equal(r.release,"r61");assert.equal(r.catalog_release_observed,"r62");
 assert.equal(h.case_id,"ZF-2d4d077ffd880919");assert.equal(h.case_dataset_version,"public-table-20261120-r62");
 assert.equal(h.case_register_question,"A developer reported that their receiver accepted a separate test broadcast, but did not receive scan output on a TC700K.");
 assert.equal(h.reported_version,"6.2.23");assert.equal(h.reader_document_edition,"6.2");assert.equal(h.version,"");
 assert.equal(h.version_context.kind,"runtime");assert.equal(h.version_context.reported_installed_version,"6.2.23");
 assert.equal(h.document_url_hint,"https://techdocs.zebra.com/datawedge/6-2/guide/setup/#intentoutput");
 assert.equal(h.revision_reference_type,"mutable_preview_url");
 assert.equal(h.revision_commit_sha,null);assert.equal(h.revision_sha256,null);
 assert.deepEqual(h.source_urls,[]);assert.equal(h.official_source_verified,false);
 assert.match(h.archive_url,/922f359fe59e4cce01420af7e234cf016d93171c/);assert.match(h.report_url,/developer\.zebra\.com/);
 assert.equal(h.source_snapshot.kind,"archived_public_forum_first_post");
 assert.equal(h.source_snapshot.archive_blob_sha,"6e5f61f606380955a8354da8d57994da4e1c5431");
 assert.equal(h.source_snapshot.source_snapshot_sha256,"f77656bcfd53e25bddeab10e082a0f9d45b6ace0e98ad7eea95e5bddefbe375f");
 assert.equal(h.source_snapshot.original_question_url,h.report_url);
 assert.equal(h.source_snapshot.question_status,"archived_partial_copy_not_live_verified");
 assert.equal(Object.hasOwn(h.source_snapshot,"original_question"),false);
 assert.equal(h.source_snapshot.status,"offline_partial_copy_from_saved_DOM");
});
test("strict query contract rejects unknown reader, arbitrary fields and duplicates",()=>{
 assert.equal(T.keyFromSearch("?reader="+k),k);
 for(const s of ["","?reader=unknown","?reader="+k+"&reader="+k,"?reader="+k+"&question=private","?reader="+encodeURIComponent("https://evil.example"),"?reader="+k+"&source=anything","?reader="+k+"x"])assert.equal(T.keyFromSearch(s),null);
 assert.equal(T.get("constructor"),null);assert.equal(T.graph("unknown"),null);
});
test("handoff remains a historical paraphrase, not a verified case or model input receipt",()=>{
 const h=T.handoff(k),p=P.prepare({...h,action:"plan"});
 assert.equal(h.question_origin,"paraphrased_public_report_not_blind_test");
 assert.equal(p.state,"clarification_required");assert.equal(p.installed_version_verified,false);assert.equal(p.global_pattern_validated,false);
 assert.equal(p.case_id,"ZF-2d4d077ffd880919");assert.equal(p.version_context.reported_installed_version,"6.2.23");
 assert.equal(p.document_hint.version,"6.2");assert.deepEqual(p.source_urls,[]);assert.equal(h.model_calls,0);
});
test("two paths retain source types and cannot become a device diagnosis",()=>{
 const map=T.graph(k);
 assert.equal(map.kind,"reported_path_comparison");assert.equal(map.device_tested,false);
 assert.equal(map.observation_status,"archived_public_self_report_unverified");
 assert.equal(map.nodes.find(n=>n.id==="test").caption,"Reported received");
 assert.equal(map.nodes.find(n=>n.id==="scan").caption,"Reported not received");
 assert.match(map.nodes.find(n=>n.id==="boundary").caption,/unresolved/);
 assert.equal(map.nodes.find(n=>n.id==="test").evidence[0].origin,"public_forum_report");
 assert.equal(map.nodes.find(n=>n.id==="boundary").evidence[0].origin,"team_release_note");
 assert.ok(map.nodes.every(n=>n.evidence.every(e=>e.origin!=="checked_source_card")));
 const story=S.build(map);assert.equal(story.scene,"reported_paths");assert.equal(story.video_file,false);assert.equal(story.model_generated,false);
 assert.deepEqual(story.frames.map(f=>f.id),["report","test","scan","boundary"]);
});
test("optional check is not an evaluation or a model-quality result",()=>{
 assert.equal(T.checkpoint(k,"yes").correct,false);assert.equal(T.checkpoint(k,"no").correct,true);
 assert.equal(T.checkpoint(k,"unknown").correct,false);assert.equal(T.checkpoint(k,"invalid"),null);
 assert.equal(T.checkpoint("unknown","no"),null);assert.equal(T.checkpoint(k,"no").scope,"single_optional_concept_check_not_evaluation");
});
test("browser companion uses same bounded registry and renders through shared story engine",()=>{
 const ctx=vm.createContext({URL,URLSearchParams});
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../classroom/guidance-team-bridge.js"),"utf8"),ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.ZebraTeamVisual.graph(k))),T.graph(k));
 const page=fs.readFileSync(path.join(__dirname,"../classroom/visual-companion.html"),"utf8");
 assert.match(page,/src="guidance-team-bridge.js"/);assert.match(page,/src="guidance-storyboard.js"/);
 assert.ok(page.includes("record.case_reference=story.normalizeCaseReference(caseReference)"));
 assert.ok(page.includes("controller.update(map,{caseReference})"));
 assert.equal(typeof S.normalizeCaseReference,"function");
 assert.ok(page.includes("record.case_reference=story.normalizeCaseReference(caseReference)"));
 assert.ok(page.includes("controller.update(map,{caseReference})"));
 assert.equal(typeof S.normalizeCaseReference,"function");
 assert.doesNotMatch(page,/<(?:iframe|img|video)\b/i);
 for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
});

test("Ask & Guide imports the canonical case ID, runtime context and linked revision provenance",()=>{
 const page=fs.readFileSync(path.join(__dirname,"../classroom/answer-guidance.html"),"utf8");
 assert.ok(page.includes('caseId=packet.case_id||"";teamHandoff=packet;'));
 assert.ok(page.includes('document_url_hint:packet.document_url_hint||""'));
 assert.ok(page.includes('version_context:packet.version_context||'));
 assert.ok(page.includes("Open marked revision preview"));
 assert.ok(page.includes("Open evidence and provenance report"));
 assert.ok(page.includes("Open pinned original-source archive"));
 assert.ok(page.includes('const changedQuestion=id==="question",changedContext=id==="context";'));
 assert.ok(page.includes('const changedCase=changedQuestion||changedContext;'));
 assert.ok(page.includes('if(changedContext||changedProduct||(changedQuestion&&!caseRegisterRecord))caseId="";'));
 assert.ok(page.includes('const keepCaseRegister=!!caseRegisterRecord&&!changedContext&&!changedProduct;'));
 assert.ok(page.includes('invalidate({keepTeam,keepCaseRegister,clearVersion:(changedQuestion&&!caseRegisterRecord)||!!changedProduct});'));
 assert.ok(page.includes('u.hostname==="zebra-techdocs-practicum.vercel.app"&&u.pathname.startsWith("/document-reader/")'));
 assert.ok(page.includes('u.hostname==="github.com"&&u.pathname.startsWith("/1235357/zebra-public-site-archive/")'));
 assert.equal(page.includes('caseId="";teamHandoff=packet;'),false);
});
