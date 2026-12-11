"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const Adapter=require("./zebra-case-register.cjs");
const Intake=require("../classroom/guidance-intake.js");
const headers=Object.values(Adapter.COLUMNS);
function row(overrides={}){
 const v={
  "Case ID":"ZF-1307bb38010b04a6","Feature / Component":"StageNow · File Manager",
  "Documentation Finding":"Target URI wording is inconsistent.","Target TechDocs Page / Section":"https://techdocs.zebra.com/stagenow/5-4/csp/file/#target-uri",
  "Evidence & Missing Content":"Source vs destination wording.","Original draft TechDocs Action":"Clarify destination URI.",
  "Source type":"Public forum","Question":"How do I upload a file from device to computer?",
  "Source URL":"https://developer.zebra.com/content/using-stagenow-filemgr-copytransfer-device-computer",
  "Revision URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/stagenow-filemgr54/index.html#target-uri",
  "Evidence / report URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/stagenow-filemgr54/provenance.html",
  "Documentation version":"StageNow 5.4","Problem version":"Installed StageNow, MX and device versions unknown",
  "Coverage":"Complete captured article","Issue assessment":"Contradiction; no device outcome established",
  "Revision status":"Proposed revision; not client-approved","Device / model validation":"Device / model: NOT_RUN",
  "Dataset version":"public-table-20261120-r62","Projection checked UTC":"2026-11-19",
  "Editorial disposition":"Priority correction candidate; approval pending","Current review decision":"Review priority correction; approval pending"
 };
 Object.assign(v,overrides);
 return headers.map(h=>v[h]||"");
}
function csv(rows){return [headers,...rows].map(r=>r.map(v=>{const s=String(v??"");return /[\",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(",")).join("\n")}
test("preserves the source case ID, all 21 source fields and version distinctions",()=>{
 const out=Adapter.adaptCSV(csv([row()]));
 const c=out.rows[0];
 assert.equal(c.case_id,"ZF-1307bb38010b04a6");
 assert.equal(c.product_hint,"stagenow");
 assert.equal(c.documentation.edition,"StageNow 5.4");
 assert.match(c.problem_context.reported_version,/versions unknown/);
 assert.equal(c.problem_context.installed_version_verified,false);
 assert.equal(c.provenance.dataset_version,"public-table-20261120-r62");
 assert.equal(c.raw_register_fields["Current review decision"],"Review priority correction; approval pending");
 assert.equal(out.counts.answer_eligible,0);
});
test("does not promote the case summary into a verbatim question or evaluation item",()=>{
 const c=Adapter.adaptCSV(csv([row()])).rows[0];
 assert.equal(c.source.question_status,"requires_original_post_review");
 assert.equal(c.admission.eligible_for_answering,false);
 assert.equal(c.admission.eligible_for_blind_evaluation,false);
 const draft=Adapter.toGuidanceDraft(c);
 assert.equal(draft.product,"");
 assert.equal(draft.version,"");
 assert.equal(draft.version_context.kind,"unknown");
 assert.equal(draft.action,"plan");
 assert.deepEqual(draft.source_urls,[]);
 assert.equal(draft.provenance.source_channel,"public_forum");
 assert.match(draft.provenance.original_source_url,/developer\.zebra\.com/);
 assert.equal(draft.provenance.revision_reference_type,"mutable_preview_url");
 assert.equal(draft.provenance.artifact_acquisition_status,"not_recorded_in_public_register");
});
test("keeps editorial disposition and current decision separate",()=>{
 const c=Adapter.adaptCSV(csv([row({"Editorial disposition":"Existing documentation; defer edit","Current review decision":"Retain existing guidance; defer edit"})])).rows[0];
 assert.notEqual(c.review.editorial_disposition,c.review.current_decision);
});
test("rejects duplicate stable IDs and malformed IDs",()=>{
 assert.throws(()=>Adapter.adaptCSV(csv([row(),row()])),/Duplicate Zebra case ID/);
 assert.throws(()=>Adapter.adaptCSV(csv([row({"Case ID":"case-1"})])),/Invalid case ID or unsupported source type/);
});
test("drops unsafe or unapproved provenance URLs rather than treating them as evidence",()=>{
 const c=Adapter.adaptCSV(csv([row({"Source URL":"http://developer.zebra.com/a","Revision URL":"https://evil.example/x","Target TechDocs Page / Section":"https://techdocs.zebra.com.evil.test/a"})])).rows[0];
 assert.equal(c.source.url,"");
 assert.equal(c.documentation.revision_url,"");
 assert.equal(c.documentation.target_url,"");
});

test("accepts the actual historical Stack Overflow IDs but keeps them outside formal evaluation",()=>{
 const external=row({
  "Case ID":"DW-SO-76280041",
  "Feature / Component":"Soft Scan Trigger · Result Codes",
  "Source type":"Historical external reference (not in formal evaluation)",
  "Source URL":"https://stackoverflow.com/questions/76280041/zebra-datawedge-how-to-trigger-a-scan-from-code",
  "Editorial disposition":"Historical reference",
  "Current review decision":"Historical only; excluded from formal evaluation"
 });
 const out=Adapter.adaptCSV(csv([row(),external]));
 assert.equal(out.counts.public_forum,1);
 assert.equal(out.counts.historical_external_reference,1);
 const c=out.rows[1];
 assert.equal(c.case_id,"DW-SO-76280041");
 assert.equal(c.source.channel,"historical_external_reference");
 assert.equal(c.source.question_status,"historical_reference_not_for_formal_evaluation");
 assert.equal(c.admission.eligible_for_blind_evaluation,false);
 assert.throws(()=>Adapter.toGuidanceDraft(c),/cannot enter the Ask & Guide workflow/);
});
test("recognizes abbreviated product names in public case features",()=>{
 const cases=[
  ["EHS · Settings access","ehs",true],
  ["RFID · Reader connection","rfid",false],
  ["OEMInfo · Configuration","oeminfo",false],
  ["MX · File Manager","mx",false]
 ];
 for(const [feature,expected,supported] of cases){
  const c=Adapter.adaptCSV(csv([row({"Feature / Component":feature})])).rows[0];
  assert.equal(c.product_hint,expected,feature);
  assert.equal(c.guidance_product_supported,supported,feature+" guidance support");
 }
});
test("does not misclassify EMDK for Xamarin as EMDK for Android",()=>{
 const c=Adapter.adaptCSV(csv([row({"Feature / Component":"EMDK for MAUI/Xamarin · Setup"})])).rows[0];
 assert.equal(c.product_hint,"emdk-for-xamarin");
 assert.equal(c.guidance_product_supported,false);
});

test("reports URL validation and rejects mixed dataset snapshots",()=>{
 const invalid=Adapter.adaptCSV(csv([row({"Source URL":"http://developer.zebra.com/a"})]));
 assert.equal(invalid.counts.invalid_url_rows,1);
 assert.equal(invalid.rows[0].provenance.url_validation.source_url,false);
 assert.equal(invalid.rows[0].provenance.url_validation.official_techdocs_target,true);
 const second=row({"Case ID":"ZF-9e956c2e5922f219","Dataset version":"public-table-next"});
 assert.throws(()=>Adapter.adaptCSV(csv([row(),second])),/Mixed dataset versions/);
});

test("marks cases sharing an evidence report as one provenance group",()=>{
 const a=row({"Case ID":"ZF-1307bb38010b04a6"});
 const b=row({"Case ID":"ZF-9e956c2e5922f219","Evidence / report URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/stagenow-filemgr54/provenance.html"});
 const out=Adapter.adaptCSV(csv([a,b]));
 assert.equal(out.counts.shared_evidence_report_groups,1);
 assert.equal(out.counts.cases_with_shared_evidence_report,2);
 assert.deepEqual(out.rows.map(x=>x.provenance.shared_evidence_report_case_ids),[
  ["ZF-1307bb38010b04a6","ZF-9e956c2e5922f219"],
  ["ZF-1307bb38010b04a6","ZF-9e956c2e5922f219"]
 ]);
});

test("the browser intake uses the shared r62 adapter and requires origin review before network/model actions",()=>{
 const page=require("node:fs").readFileSync(require("node:path").join(__dirname,"../classroom/answer-guidance.html"),"utf8");
 assert.equal(Intake.isZebraCaseRegisterCSV(csv([row()])),true);
 assert.ok(page.includes("ZebraIntake.adaptZebraCaseRegisterCSV(csv)"));
 assert.ok(page.includes("ZebraIntake.toZebraCaseGuidanceDraft(row)"));
 assert.ok(page.includes("caseRegisterOriginReviewed=false"));
 assert.ok(page.includes("caseRegisterOriginReviewed=confirm.checked"));
 assert.ok(page.includes('if(changedQuestion&&caseRegisterRecord){'));
 assert.ok(page.includes('caseRegisterOriginReviewed=false;'));
 assert.ok(page.includes('const keepCaseRegister=!!caseRegisterRecord&&!changedContext&&!changedProduct;'));
 assert.ok(page.includes('const confirm=$("caseOrigin").querySelector(\'input[type="checkbox"]\');if(confirm)confirm.checked=false;'));
 assert.ok(page.includes("Review the linked original forum first post"));
 assert.ok(page.includes("public_case_register_reference={case:caseRegisterRecord,origin_reviewed_by_operator:caseRegisterOriginReviewed}"));
 assert.ok(page.includes('csvRows=result.rows.filter(row=>row.source.channel==="public_forum")'));
 assert.ok(page.includes("caseRegisterRecord=row;caseRegisterOriginReviewed=false"));
 assert.ok(page.includes('if(id==="product"&&caseRegisterRecord){'));
 assert.ok(page.includes('if(!caseRegisterSelectedProduct)caseRegisterSelectedProduct=$("product").value;'));
 assert.ok(page.includes('else if($("product").value!==caseRegisterSelectedProduct)changedProduct=true;'));
 assert.ok(page.includes('if(action!=="plan"&&caseRegisterRecord&&!caseRegisterOriginReviewed)'));
 assert.ok(page.includes("row.documentation.revision_url"));
 assert.ok(page.includes("row.documentation.evidence_report_url"));
 assert.ok(page.includes("row.review.current_decision"));
 assert.ok(page.includes("last.public_case_register_reference"));
});

test("classifies pending editorial approval separately from missing evidence",()=>{
 const primary=Adapter.adaptCSV(csv([row()])).rows[0];
 assert.equal(Intake.buildZebraTeamReview(primary,[primary]).review_state.decision_family,"change_candidate");
 const evidence=Adapter.adaptCSV(csv([row({"Current review decision":"Pending more evidence before deciding"})])).rows[0];
 assert.equal(Intake.buildZebraTeamReview(evidence,[evidence]).review_state.decision_family,"needs_more_evidence");
 const retain=Adapter.adaptCSV(csv([row({"Current review decision":"Retain existing guidance; defer edit"})])).rows[0];
 assert.equal(Intake.buildZebraTeamReview(retain,[retain]).review_state.decision_family,"retain_or_defer");
});
test("builds a case-keyed team review with evidence gaps, safe answer draft and review contrasts",()=>{
 const primary=Adapter.adaptCSV(csv([row()])).rows[0];
 const relatedRaw=row({
  "Case ID":"ZF-9e956c2e5922f219",
  "Feature / Component":"StageNow · File Manager upload destination URI",
  "Documentation Finding":"The target URI and source-file destination wording need a consistency check.",
  "Evidence & Missing Content":"Compare target URI with source-file wording in the same File Manager section.",
  "Editorial disposition":"Retain existing guidance; defer edit",
  "Current review decision":"Retain existing guidance; defer edit"
 });
 const related=Adapter.adaptCSV(csv([row(),relatedRaw])).rows[1];
 const packet=Intake.buildZebraTeamReview(primary,[primary,related]);
 assert.equal(packet.schema,"zebra-team-review/v1");
 assert.equal(packet.case_id,primary.case_id);
 assert.ok(packet.evidence_gaps.some(g=>g.id==="original_question"));
 assert.ok(packet.evidence_gaps.some(g=>g.id==="runtime_version"));
 assert.ok(packet.evidence_gaps.some(g=>g.id==="artifact_receipt"));
 assert.ok(packet.evidence_gaps.some(g=>g.id==="revision_receipt"));
 assert.ok(packet.evidence_gaps.some(g=>g.id==="device_validation"));
 assert.match(packet.answer_guidance_draft,/not a verified verbatim question or a confirmed root cause/i);
 assert.ok(packet.writer_feedback.suggestions.length>=4);
 assert.ok(packet.related_cases.some(x=>x.case_id===related.case_id&&x.shared_evidence_report));
 assert.ok(packet.related_cases.some(x=>x.case_id===related.case_id&&x.decision_family!==packet.review_state.decision_family)||packet.contrasting_review_cases.some(x=>x.case_id===related.case_id));
 assert.equal(packet.limits.root_cause_established,false);
 assert.equal(packet.limits.document_published,false);
});

test("surfaces the current customer decision brief without treating editorial candidates as approved changes",()=>{
 const page=require("node:fs").readFileSync(require("node:path").join(__dirname,"../classroom/answer-guidance.html"),"utf8");
 assert.ok(page.includes('id="customerDecision"'));
 assert.ok(page.includes("Zebra_Client_Decision_Brief.md"));
 assert.ok(page.includes("StageNow 5.14 File Manager"));
 assert.ok(page.includes("DataWedge 15.0 · Get Scanner Status"));
 assert.ok(page.includes("DataWedge 15.0 · Get Config"));
 assert.ok(page.includes("31 candidate editorial actions are review decisions, not approved edits or measured defect rates"));
 assert.ok(page.includes("limited writer review and a support pilot, not production rollout"));
});
