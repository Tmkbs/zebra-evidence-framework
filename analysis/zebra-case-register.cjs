"use strict";
/* Read-only adapter for Zhentong Ye's public Zebra case register.
 * Preserves his case IDs, provenance and review state. It does not approve
 * source applicability, convert documentation edition into installed version,
 * or promote a writer disposition into an answer/evaluation label.
 */
const Intake=require("../classroom/guidance-intake.js");
const COLUMNS=Object.freeze({
 id:"Case ID",
 feature:"Feature / Component",
 finding:"Documentation Finding",
 target:"Target TechDocs Page / Section",
 evidence:"Evidence & Missing Content",
 action:"Original draft TechDocs Action",
 sourceType:"Source type",
 question:"Question",
 forumUrl:"Source URL",
 revisionUrl:"Revision URL",
 evidenceUrl:"Evidence / report URL",
 documentationVersion:"Documentation version",
 problemVersion:"Problem version",
 coverage:"Coverage",
 issueAssessment:"Issue assessment",
 revisionStatus:"Revision status",
 deviceValidation:"Device / model validation",
 datasetVersion:"Dataset version",
 checkedAt:"Projection checked UTC",
 editorialDisposition:"Editorial disposition",
 reviewDecision:"Current review decision"
});
const PRODUCT_HINTS=[
 [/DataWedge/i,"datawedge"],[/StageNow/i,"stagenow"],[/Enterprise Browser/i,"enterprise-browser"],
 [/Enterprise Home Screen|\bEHS\b/i,"ehs"],
 [/EMDK.*(?:MAUI|Xamarin)|(?:MAUI|Xamarin).*EMDK/i,"emdk-for-xamarin"],
 [/EMDK.*Android|Android.*EMDK/i,"emdk-for-android"],
 [/\bRFID\b/i,"rfid"],[/\bOEMInfo\b/i,"oeminfo"],[/\bMX\b.*(?:FileMgr|File Manager)/i,"mx"]
];
const GUIDANCE_PRODUCTS=new Set(["datawedge","stagenow","enterprise-browser","ehs","emdk-for-android"]);
const text=v=>typeof v==="string"?v.trim():"";
function safeURL(raw,hosts){
 if(!raw)return "";
 try{const u=new URL(raw);return u.protocol==="https:"&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.search?u.href:""}catch{return ""}
}
function adaptCSV(csv){
 const parsed=Intake.parseCSV(csv);
 const indexes={};
 for(const [key,label] of Object.entries(COLUMNS)){
  const normalized=label.toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");
  indexes[key]=parsed.headers.indexOf(normalized);
  if(indexes[key]<0)throw Error("Missing Zebra case register column: "+label);
 }
 const rows=[],seen=new Set();
 for(let i=0;i<parsed.rows.length;i++){
  const cells=parsed.rows[i],get=k=>text(cells[indexes[k]]);
  const id=get("id"),sourceType=get("sourceType");
  const publicForum=sourceType==="Public forum"||sourceType==="Public forum (archived)";
  const historicalExternal=sourceType==="Historical external reference (not in formal evaluation)";
  const validId=publicForum?/^ZF-[a-f0-9]{16}$/i.test(id):
   historicalExternal?/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+){1,3}$/.test(id):false;
  if(!validId)throw Error("Invalid case ID or unsupported source type at CSV row "+(i+2));
  if(seen.has(id.toLowerCase()))throw Error("Duplicate Zebra case ID: "+id);
  seen.add(id.toLowerCase());
  const forumUrl=safeURL(get("forumUrl"),publicForum?["developer.zebra.com","community.zebra.com"]:["stackoverflow.com"]);
  const targetUrl=safeURL(get("target"),["techdocs.zebra.com"]);
  const revisionUrl=safeURL(get("revisionUrl"),["zebra-techdocs-practicum.vercel.app"]);
  const evidenceUrl=safeURL(get("evidenceUrl"),["zebra-techdocs-practicum.vercel.app","github.com"]);
  const feature=get("feature"),productHint=PRODUCT_HINTS.find(([re])=>re.test(feature))?.[1]||null;
  const questionStatus=publicForum?"requires_original_post_review":"historical_reference_not_for_formal_evaluation";
  const raw={};for(const [key,label] of Object.entries(COLUMNS))raw[label]=get(key);
  rows.push({
   schema:"zebra-public-case/v1",
   case_id:id,
   source:{type:sourceType,channel:publicForum?"public_forum":"historical_external_reference",url:forumUrl,question:text(get("question")),question_status:questionStatus},
   product_hint:productHint,
   guidance_product_supported:GUIDANCE_PRODUCTS.has(productHint),
   documentation:{target_url:targetUrl,revision_url:revisionUrl,revision_reference_type:"mutable_preview_url",revision_commit_sha:null,revision_sha256:null,
    evidence_report_url:evidenceUrl,edition:text(get("documentationVersion"))||null},
   problem_context:{reported_version:text(get("problemVersion"))||null,installed_version_verified:false,device_validation:text(get("deviceValidation"))||null},
   artifact_acquisition:{status:"not_recorded_in_public_register",method:null,original_filename:null,media_type:null,byte_length:null,sha256:null,retrieved_at:null},
   finding:{feature,description:get("finding"),evidence_and_missing_content:get("evidence"),original_draft_action:get("action"),coverage:get("coverage"),assessment:get("issueAssessment")},
   review:{revision_status:get("revisionStatus"),editorial_disposition:get("editorialDisposition"),current_decision:get("reviewDecision")},
   provenance:{dataset_version:get("datasetVersion"),projection_checked_utc:get("checkedAt"),source_csv_row:i+2,
    url_validation:{source_url:!!forumUrl,official_techdocs_target:!!targetUrl,revision_preview:!!revisionUrl,evidence_report:!!evidenceUrl}},
   raw_register_fields:raw,
   admission:{eligible_for_answering:false,eligible_for_blind_evaluation:false,
    reason:historicalExternal?"Historical external references are explicitly outside the formal evaluation.":"Public register entry is a reviewed case summary, not a verified verbatim first post or a fresh evaluation item."}
  });
 }
 const publicForumCount=rows.filter(r=>r.source.channel==="public_forum").length;
 const historicalExternalCount=rows.filter(r=>r.source.channel==="historical_external_reference").length;
 const evidenceGroups=new Map();
 for(const row of rows){const url=row.documentation.evidence_report_url;if(!url)continue;if(!evidenceGroups.has(url))evidenceGroups.set(url,[]);evidenceGroups.get(url).push(row.case_id)}
 let sharedEvidenceReportGroups=0,casesWithSharedEvidenceReport=0;
 for(const row of rows){const ids=evidenceGroups.get(row.documentation.evidence_report_url)||[];row.provenance.shared_evidence_report_case_ids=ids.length>1?ids:[];if(ids.length>1){casesWithSharedEvidenceReport++;if(ids[0]===row.case_id)sharedEvidenceReportGroups++}}
 const datasets=[...new Set(rows.map(r=>r.provenance.dataset_version).filter(Boolean))];
 if(datasets.length>1)throw Error("Mixed dataset versions cannot be combined in one register import");
 const invalidUrlRows=rows.filter(r=>Object.values(r.provenance.url_validation).some(valid=>!valid)).length;
 return {schema:"zebra-case-register-adapter/v1",source_dataset:datasets[0]||null,
  rows,counts:{input_rows:parsed.rows.length,adapted_rows:rows.length,unique_case_ids:seen.size,public_forum:publicForumCount,
   historical_external_reference:historicalExternalCount,invalid_url_rows:invalidUrlRows,shared_evidence_report_groups:sharedEvidenceReportGroups,
   cases_with_shared_evidence_report:casesWithSharedEvidenceReport,answer_eligible:0,evaluation_eligible:0}};
}
function toGuidanceDraft(row){
 if(!row||row.schema!=="zebra-public-case/v1")throw Error("Expected an adapted Zebra public case");
 if(row.source.channel!=="public_forum")throw Error("Historical external references cannot enter the Ask & Guide workflow");
 return {case_id:row.case_id,question:row.source.question,context:"",product:"",version:"",
  document_url_hint:row.documentation.target_url||"",version_context:{kind:"unknown"},
  source_urls:[],action:"plan",public_only:false,
  provenance:{dataset_version:row.provenance.dataset_version,case_id:row.case_id,source_channel:row.source.channel,
   original_source_url:row.source.url,documentation_edition_hint:row.documentation.edition,reported_problem_version:row.problem_context.reported_version,
   revision_preview_url:row.documentation.revision_url,revision_reference_type:row.documentation.revision_reference_type,
   evidence_report_url:row.documentation.evidence_report_url,artifact_acquisition_status:row.artifact_acquisition.status,
   source_question_status:row.source.question_status}};
}
module.exports={adaptCSV,toGuidanceDraft,COLUMNS};
