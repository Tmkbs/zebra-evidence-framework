/* Public question intake and small, explicitly curated offline evidence cards.
 * This module has no network, model, storage, or publication side effects.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.ZebraIntake=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const OFFICIAL="techdocs.zebra.com";
const FORUM_HOSTS=["developer.zebra.com","stackoverflow.com","community.zebra.com"];
function forumKey(raw){
 const url=publicURL(raw,FORUM_HOSTS);
 if(!url)return "";
 const u=new URL(url);
 u.hash="";
 return u.href.replace(/\/$/,"");
}
// Join only the source-inspected facts. CSV prose and document targets
// are never interpreted as reports of installed software.
function publicCaseContext(row,archive,{manifest=false}={}){
 const key=forumKey(row.forum_url);
 const records=[...(archive?.cases||[]),...(archive?.additional_context_cases||[])];
 const matches=key?records.filter(c=>
  ["first_post_inspected_team_review_pending","human_reviewed_first_post"].includes(c.review_status)&&
  forumKey(c.forum_url)===key&&(manifest||c.public_case_id?.toLowerCase()===row.id.toLowerCase())
 ):[];
 const reviewed=matches.length===1?matches[0]:null;
 return {product:reviewed?.guidance_product||"",document_url_hint:row.source_urls?.[0]||"",
  version_context:{kind:reviewed?.context_kind||"unknown",
   ...(reviewed?{reported_installed_version:reviewed.reported_installed_version,
    installed_version_relevant:reviewed.installed_version_relevant}:{}),
   ...(reviewed?.context_kind==="planning"?{target_configuration_state:"undecided"}:{})}};
}
function publicURL(raw,hosts){
 if(typeof raw!=="string"||raw.length>1600)return "";
 try{const u=new URL(raw.trim());return u.protocol==="https:"&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&!u.search?u.href:""}catch{return ""}
}
function parseCSV(s){
 if(typeof s!=="string"||!s.trim()||s.length>700000)throw Error("CSV empty or too large");
 s=s.replace(/^\uFEFF/,"");
 let rows=[],row=[],field="",quoted=false,closed=false,started=false;
 const fieldEnd=()=>{row.push(field);field="";closed=false;started=false};
 const rowEnd=()=>{fieldEnd();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>2001)throw Error("Too many rows")};
 for(let i=0;i<s.length;i++){
  const ch=s[i];
  if(quoted){if(ch==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=ch;continue}
  if(ch===","){fieldEnd();continue}
  if(ch==="\r"||ch==="\n"){if(ch==="\r"&&s[i+1]==="\n")i++;rowEnd();continue}
  if(closed)throw Error("Unexpected text after quoted field");
  if(ch==='"'&&!started){quoted=true;started=true;continue}
  if(ch==='"')throw Error("Invalid CSV quoting");
  field+=ch;started=true;
 }
 if(quoted)throw Error("Unclosed quoted field");
 if(field||row.length||closed)rowEnd();
 if(rows.length<2)throw Error("Need header and at least one row");
 const headers=rows.shift().map(s=>s.trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," "));
 if(headers.length<2||headers.length>80||new Set(headers).size!==headers.length||rows.some(r=>r.length!==headers.length))throw Error("Invalid CSV columns");
 return {headers,rows};
}
function column(h,patterns){for(const p of patterns){const i=h.findIndex(s=>p.test(s));if(i>=0)return i}return -1}
function importCSV(s){
 const {headers,rows}=parseCSV(s);
 const map={
  id:column(headers,[/^case id$/,/^spr key$/,/^id$/]),
  question:column(headers,[/^original (forum |developer )?question$/,/^developer question$/,/^question$/]),
  title:column(headers,[/^case title$/,/^title$/,/^feature\s*\/\s*component$/]),
  forum:column(headers,[/forum.*(link|url)/,/developer.*(link|url)/,/^original question (link|url)$/]),
  sourceType:column(headers,[/^source type$/]),
  publicSource:column(headers,[/^source url$/]),
  source:column(headers,[/^target techdocs page\s*\/\s*section$/,/official.*techdocs.*(link|url)/,/original.*techdocs.*(link|url)/,/^techdocs.*(link|url)/,/^target techdocs.*(link|url)/,/^official.*source.*(link|url)/])
 };
 if(map.id<0)throw Error("Public case ID column not found");
 const out=[],seen=new Set();let skipped=0;
 for(let i=0;i<rows.length;i++){
  const row=rows[i],get=k=>map[k]<0?"":String(row[map[k]]||"").trim();
  const id=get("id");
  if(!/^ZF-[a-f0-9]{16}$/i.test(id)||seen.has(id.toLowerCase())){skipped++;continue}
  seen.add(id.toLowerCase());
  const question=get("question");
  const source=publicURL(get("source"),[OFFICIAL]);
  const isPublicForum=/^public forum(?: \(archived\))?$/i.test(get("sourceType"));
  const forum=publicURL(get("forum")||(isPublicForum?get("publicSource"):""),FORUM_HOSTS);
  // Never substitute a root-cause label, recommended change, summary or title
  // for the original question. A question column is not proof of verbatim input.
  out.push({id,title:get("title").slice(0,160)||id,question:question.length>=12&&question.length<=1800?question:"",
   source_urls:source?[source]:[],forum_url:forum,question_status:question.length>=12&&question.length<=1800?"needs_origin_review":"missing_original_question",
   reported_version:"",origin_verified:false,source_csv_row:i+2});
 }
 return {schema:"zebra-public-question-intake/v1",rows:out,skipped_rows:skipped,total_input_rows:rows.length,question_column:map.question<0?null:headers[map.question],eligible_for_evaluation:0};
}
const ZEBRA_CASE_COLUMNS=Object.freeze({
 id:"Case ID",feature:"Feature / Component",finding:"Documentation Finding",target:"Target TechDocs Page / Section",
 evidence:"Evidence & Missing Content",action:"Original draft TechDocs Action",sourceType:"Source type",question:"Question",
 forumUrl:"Source URL",revisionUrl:"Revision URL",evidenceUrl:"Evidence / report URL",documentationVersion:"Documentation version",
 problemVersion:"Problem version",coverage:"Coverage",issueAssessment:"Issue assessment",revisionStatus:"Revision status",
 deviceValidation:"Device / model validation",datasetVersion:"Dataset version",checkedAt:"Projection checked UTC",
 editorialDisposition:"Editorial disposition",reviewDecision:"Current review decision"
});
const ZEBRA_PRODUCT_HINTS=[
 [/DataWedge/i,"datawedge"],[/StageNow/i,"stagenow"],[/Enterprise Browser/i,"enterprise-browser"],
 [/Enterprise Home Screen|\bEHS\b/i,"ehs"],
 [/EMDK.*(?:MAUI|Xamarin)|(?:MAUI|Xamarin).*EMDK/i,"emdk-for-xamarin"],
 [/EMDK.*Android|Android.*EMDK/i,"emdk-for-android"],
 [/\bRFID\b/i,"rfid"],[/\bOEMInfo\b/i,"oeminfo"],[/\bMX\b.*(?:FileMgr|File Manager)/i,"mx"]
];
const ZEBRA_GUIDANCE_PRODUCTS=new Set(["datawedge","stagenow","enterprise-browser","ehs","emdk-for-android"]);
function isZebraCaseRegisterCSV(s){
 const {headers}=parseCSV(s);
 return ["case id","dataset version","revision url","evidence / report url"].every(h=>headers.includes(h));
}
function adaptZebraCaseRegisterCSV(csv){
 const {headers,rows}=parseCSV(csv),indexes={};
 for(const [key,label] of Object.entries(ZEBRA_CASE_COLUMNS)){
  const normalized=label.toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");
  indexes[key]=headers.indexOf(normalized);
  if(indexes[key]<0)throw Error("Missing Zebra case register column: "+label);
 }
 const out=[],seen=new Set();
 for(let i=0;i<rows.length;i++){
  const cells=rows[i],get=k=>String(cells[indexes[k]]||"").trim();
  const id=get("id"),sourceType=get("sourceType");
  const publicForum=sourceType==="Public forum"||sourceType==="Public forum (archived)";
  const historicalExternal=sourceType==="Historical external reference (not in formal evaluation)";
  const validId=publicForum?/^ZF-[a-f0-9]{16}$/i.test(id):historicalExternal?/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+){1,3}$/.test(id):false;
  if(!validId)throw Error("Invalid case ID or unsupported source type at CSV row "+(i+2));
  if(seen.has(id.toLowerCase()))throw Error("Duplicate Zebra case ID: "+id);
  seen.add(id.toLowerCase());
  const forumUrl=publicURL(get("forumUrl"),publicForum?["developer.zebra.com","community.zebra.com"]:["stackoverflow.com"]);
  const targetUrl=publicURL(get("target"),["techdocs.zebra.com"]);
  const revisionUrl=publicURL(get("revisionUrl"),["zebra-techdocs-practicum.vercel.app"]);
  const evidenceUrl=publicURL(get("evidenceUrl"),["zebra-techdocs-practicum.vercel.app","github.com"]);
  const feature=get("feature"),productHint=ZEBRA_PRODUCT_HINTS.find(([re])=>re.test(feature))?.[1]||null;
  const questionStatus=publicForum?"requires_original_post_review":"historical_reference_not_for_formal_evaluation";
  const raw={};for(const [key,label] of Object.entries(ZEBRA_CASE_COLUMNS))raw[label]=get(key);
  out.push({schema:"zebra-public-case/v1",case_id:id,
   source:{type:sourceType,channel:publicForum?"public_forum":"historical_external_reference",url:forumUrl,question:get("question"),question_status:questionStatus},
   product_hint:productHint,guidance_product_supported:ZEBRA_GUIDANCE_PRODUCTS.has(productHint),
   documentation:{target_url:targetUrl,revision_url:revisionUrl,revision_reference_type:"mutable_preview_url",revision_commit_sha:null,revision_sha256:null,
    evidence_report_url:evidenceUrl,edition:get("documentationVersion")||null},
   problem_context:{reported_version:get("problemVersion")||null,installed_version_verified:false,device_validation:get("deviceValidation")||null},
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
 const publicForumCount=out.filter(r=>r.source.channel==="public_forum").length;
 const historicalExternalCount=out.filter(r=>r.source.channel==="historical_external_reference").length;
 const evidenceGroups=new Map();
 for(const row of out){const url=row.documentation.evidence_report_url;if(!url)continue;if(!evidenceGroups.has(url))evidenceGroups.set(url,[]);evidenceGroups.get(url).push(row.case_id)}
 let sharedEvidenceReportGroups=0,casesWithSharedEvidenceReport=0;
 for(const row of out){const ids=evidenceGroups.get(row.documentation.evidence_report_url)||[];row.provenance.shared_evidence_report_case_ids=ids.length>1?ids:[];if(ids.length>1){casesWithSharedEvidenceReport++;if(ids[0]===row.case_id)sharedEvidenceReportGroups++}}
 const datasets=[...new Set(out.map(r=>r.provenance.dataset_version).filter(Boolean))];
 if(datasets.length>1)throw Error("Mixed dataset versions cannot be combined in one register import");
 const invalidUrlRows=out.filter(r=>Object.values(r.provenance.url_validation).some(valid=>!valid)).length;
 return {schema:"zebra-case-register-adapter/v1",source_dataset:datasets[0]||null,rows:out,
  counts:{input_rows:rows.length,adapted_rows:out.length,unique_case_ids:seen.size,public_forum:publicForumCount,
   historical_external_reference:historicalExternalCount,invalid_url_rows:invalidUrlRows,shared_evidence_report_groups:sharedEvidenceReportGroups,
   cases_with_shared_evidence_report:casesWithSharedEvidenceReport,answer_eligible:0,evaluation_eligible:0}};
}

const REVIEW_STOPWORDS=new Set(["the","and","for","with","from","this","that","are","was","were","not","does","how","what","when","where","why","into","onto","can","could","should","would","will","have","has","had","their","they","them","your","you","our","its","use","used","using","page","section","guide","documentation","document","case","issue","report","reported","zebra","software","version","release","device","app","application","data","output","input","setup","current","existing","proposed","review","reviewed","candidate","draft"]);
function reviewTerms(row){
 const value=[row.finding?.feature,row.finding?.description,row.finding?.evidence_and_missing_content,row.finding?.original_draft_action,row.source?.question].join(" ").toLowerCase();
 return new Set((value.match(/[a-z0-9]+/g)||[]).filter(t=>t.length>2&&!REVIEW_STOPWORDS.has(t)));
}
function reviewDecisionFamily(value){
 const v=String(value||"").toLowerCase();
 if(/historical/.test(v))return "historical_reference";
 if(/retain|defer|no change|no edit/.test(v))return "retain_or_defer";
 if(/more evidence|needs? evidence|hold|unresolved|not enough/.test(v))return "needs_more_evidence";
 if(/correction|editorial|edit|revise|change|action/.test(v))return "change_candidate";
 if(/pending/.test(v))return "needs_more_evidence";
 return "unclassified";
}
function buildZebraTeamReview(row,allRows=[]){
 if(!row||row.schema!=="zebra-public-case/v1"||!Array.isArray(allRows))throw Error("Expected an adapted Zebra case and case list");
 const terms=reviewTerms(row),decision=reviewDecisionFamily(row.review?.current_decision);
 const candidates=allRows.filter(other=>other?.schema==="zebra-public-case/v1"&&other.case_id!==row.case_id&&
  other.source?.channel==="public_forum"&&row.product_hint&&other.product_hint===row.product_hint);
 const ranked=candidates.map(other=>{
  const otherTerms=reviewTerms(other),shared=[...terms].filter(t=>otherTerms.has(t));
  const union=new Set([...terms,...otherTerms]);
  const sameReport=!!row.documentation?.evidence_report_url&&row.documentation.evidence_report_url===other.documentation?.evidence_report_url;
  return {case_id:other.case_id,feature:other.finding?.feature||"",current_decision:other.review?.current_decision||"",
   decision_family:reviewDecisionFamily(other.review?.current_decision),shared_terms:shared.slice(0,5),
   similarity:union.size?Number((shared.length/union.size).toFixed(3)):0,
   shared_evidence_report:sameReport};
 }).filter(x=>x.shared_evidence_report||x.similarity>=0.08)
  .sort((a,b)=>Number(b.shared_evidence_report)-Number(a.shared_evidence_report)||b.similarity-a.similarity||a.case_id.localeCompare(b.case_id));
 const related_cases=ranked.slice(0,4);
 const relatedIds=new Set(related_cases.map(x=>x.case_id));
 const contrasting_review_cases=ranked.filter(x=>x.decision_family!==decision&&x.decision_family!=="unclassified"&&!relatedIds.has(x.case_id))
  .slice(0,3).map(x=>({...x,interpretation:"Editorial review contrast only; not a technical counterexample or independent validation."}));
 const gaps=[];
 const add=(id,label,detail)=>gaps.push({id,label,detail});
 if(row.source?.question_status==="requires_original_post_review")add("original_question","Original post review","The register question is a case summary. Compare it with the original forum post before treating it as the developer's verbatim question.");
 if(!row.source?.url)add("source_url","Original source link","The public register does not provide a valid source URL for this row.");
 if(!row.documentation?.target_url)add("official_target","Official TechDocs target","No valid official TechDocs target is recorded.");
 if(row.documentation?.edition)add("edition_confirmation","Documentation edition confirmation","The register records "+row.documentation.edition+" as the reviewed document edition; an operator must confirm it applies to the reported issue.");
 else add("edition_missing","Documentation edition","The reviewed TechDocs edition is not recorded.");
 if(!row.problem_context?.reported_version||/unknown|not verified|not recorded|not provided/i.test(row.problem_context.reported_version)||row.problem_context.installed_version_verified!==true)
  add("runtime_version","Installed/runtime version","The problem-version field is reported context, not verified installed-version telemetry. Confirm the exact installed release/build when relevant.");
 if(row.artifact_acquisition?.status!=="verified")add("artifact_receipt","Artifact acquisition receipt","The public register does not record a verified acquisition method, original filename, media type, byte length, SHA-256 or retrieval timestamp.");
 if(row.documentation?.revision_reference_type==="mutable_preview_url"&&!row.documentation?.revision_commit_sha&&!row.documentation?.revision_sha256)
  add("revision_receipt","Immutable revision receipt","The revision link is a mutable preview URL, not an immutable revision commit or approval receipt.");
 if(!row.problem_context?.device_validation||/not_run|not run|not tested|unknown/i.test(row.problem_context.device_validation))
  add("device_validation","Device/model validation","No completed device/model validation is recorded. Do not present the finding as a reproduced device defect.");
 if(!row.documentation?.evidence_report_url)add("evidence_report","Evidence/provenance report","No separate evidence report is linked.");
 const feature=row.finding?.feature||"the reported feature";
 const description=row.finding?.description||"the current documentation finding";
 const reportedQuestion=row.source?.question||"the reported issue";
 const productHint=row.product_hint||"not resolved";
 const answerGuidanceDraft=[
  "The case register records this summary: "+reportedQuestion,
  "The recorded feature is "+feature+"; the current finding is: "+description,
  "This is an editorial case summary, not a verified verbatim question or a confirmed root cause.",
  "Before giving a technical instruction, verify the original post, confirm the actual product and relevant installed release/build, confirm that the recorded TechDocs edition applies, and inspect the exact official passage.",
  "If those facts are unavailable, ask for the missing setup and observed result rather than infer a cause."
 ].join("\n\n");
 const writerSuggestions=[
  "Compare the finding against the exact official TechDocs edition and link the smallest relevant section.",
  "Keep the reported observation, missing content, proposed writer action and current review decision as separate statements.",
  "Check examples, parameter names, return values and prerequisites against the surrounding official text; record exact quotations and their source URLs.",
  "Record an immutable revision receipt and approval state before describing a proposed preview as an accepted change.",
  "Keep device/model validation explicit; do not promote an editorial candidate into a confirmed defect."
 ];
 if(row.finding?.original_draft_action)writerSuggestions.unshift("Review the team's proposed action (not approved): "+row.finding.original_draft_action);
 return {
  schema:"zebra-team-review/v1",
  case_id:row.case_id,
  dataset_version:row.provenance?.dataset_version||null,
  review_state:{revision_status:row.review?.revision_status||"",editorial_disposition:row.review?.editorial_disposition||"",current_decision:row.review?.current_decision||"",decision_family:decision},
  source_scope:{question:reportedQuestion,question_status:row.source?.question_status||"unknown",source_url:row.source?.url||null,
   techdocs_target:row.documentation?.target_url||null,documentation_edition_hint:row.documentation?.edition||null,
   reported_problem_version:row.problem_context?.reported_version||null,installed_version_verified:row.problem_context?.installed_version_verified===true},
  evidence_gaps:gaps,
  answer_guidance_draft:answerGuidanceDraft,
  writer_feedback:{finding:description,proposed_action:row.finding?.original_draft_action||"",suggestions:writerSuggestions,approval_status:"not_approved_by_this_framework"},
  related_cases:related_cases.map(x=>({...x,interpretation:x.shared_evidence_report?"Shares the same evidence/report URL; do not count as independent corroboration.":"Same product hint and lexical overlap; inspect manually before treating as related."})),
  contrasting_review_cases,
  limits:{root_cause_established:false,technical_counterexample_established:false,device_tested:false,answer_accuracy_measured:false,source_applicability_confirmed:false,document_published:false}
 };
}
function toZebraCaseGuidanceDraft(row){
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
const PROFILE_SOURCE="https://techdocs.zebra.com/datawedge/15-0/guide/profiles/";
const CARDS=Object.freeze([
 {url:PROFILE_SOURCE,product:"datawedge",version:"15.0",title:"DataWedge Profiles",checked:"2026-11-24",sections:[
  {section:"Profile options — Input",quote:"how the data is acquired (input)",note:"Input plugins specify how data is captured."},
  {section:"Profile options — Process",quote:"processed for data formatting (if needed)",note:"Formatting is optional."},
  {section:"Profile options — Output",quote:"delivered to the app (output)",note:"Output plugins deliver data to the application."}
 ],next:"Learn the capture, optional formatting and delivery stages. Check the applicable feature matrix and plugin page before inferring support for a particular device or operation."},
 {url:"https://techdocs.zebra.com/datawedge/15-0/guide/api/setconfig/",product:"datawedge",version:"15.0",title:"Set Config",checked:"2026-11-24",sections:[
  {section:"MAIN BUNDLE",quote:"A bundle array (nested within the main bundle)",note:"The main configuration contains the plugin configuration array."},
  {section:"PLUGIN_CONFIG BUNDLE",quote:"A parameter list bundle nested within the PLUGIN_CONFIG bundle",note:"A plugin configuration contains its own parameter list."}
 ],next:"Keep the main configuration, plugin configuration, and plugin parameters at their documented levels. Confirm plugin names, applicable parameter tables, and actual device behavior separately."},
 {url:"https://techdocs.zebra.com/datawedge/6-8/guide/api/resultinfo/",product:"datawedge",version:"6.8",title:"Intent Result Codes",checked:"2026-11-24",sections:[
  {section:"Overview",quote:"intent extras RECEIVE_RESULT and COMMAND_IDENTIFIER",note:"The overview names RECEIVE_RESULT."},
  {section:"Function Prototype",quote:'i.putExtra("SEND_RESULT","true");',note:"The code instead uses SEND_RESULT."}
 ],next:"Inspect both passages in the same edition. Confirm the actual API command, device/build and result logs before recommending a parameter. The differing spellings do not establish which works on a device."},
 {url:"https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/",product:"datawedge",version:"6.8",title:"Soft Scan Trigger",checked:"2026-11-24",sections:[
  {section:"SOFT_SCAN_TRIGGER",quote:"Functional only when Barcode Input is enabled in the active Profile.",note:"Check the active profile's Barcode Input prerequisite."},
  {section:"Sample 'SCANNER_STATUS' Notification",quote:"commands might be ignored if the scanner is busy",note:"Check whether the scanner is ready before retrying."}
 ],next:"Confirm the active profile and scanner state; request a reproducible observation. These are documented prerequisites, not an observed device fix."}
]);
// A reviewed document lesson is data, not a new drawing implementation. The
// original team proposal is provenance, not permission to claim a device fix.
const DOCUMENT_LESSONS=Object.freeze([{
 id:"ehs-settings-access-r62",product:"ehs",version:"4.0",
 title:"EHS settings access — three distinct controls",
 summary:"Distinguish launcher visibility, the Settings panel, and app availability before changing a device policy.",
 reader_url:"https://zebra-techdocs-practicum.vercel.app/document-reader/ehs40-settings-access/index.html#settings-control-scope",
 release:"r62",checked:"2026-11-26",
 topic:/\b(?:settings|system_settings_restricted|apps_disabled|apps_enabled)\b/i,
 intent:/\b(?:hide|hidden|restrict\w*|disable\w*|access|shortcut|icon|visibility|available)\b/i,
 cards:[
  {url:"https://techdocs.zebra.com/ehs/4-0/guide/setup/",title:"EHS Setup — User Mode",sections:[{id:"visibility",section:"Select Apps for User Mode",quote:"Long-press an app icon to alternatively display or hide it",note:"The launcher can display or hide an app icon in User Mode. Icon visibility alone is not proof that an app has been disabled."}],next:"Separate launcher visibility from app availability."},
  {url:"https://techdocs.zebra.com/ehs/4-0/guide/settings/",title:"EHS Advanced Settings",sections:[
   {id:"panel",section:"System Settings Restricted — notes",quote:"only prevents their display in the Settings panel",note:"The documented restriction concerns what is shown in the Settings panel; it is not a guarantee that the underlying features are blocked."},
   {id:"enabled",section:"System Settings Restricted — prerequisite",quote:"must be explicitly enabled in advance",note:"The System Settings app must be enabled before the restriction can be used."},
   {id:"availability",section:"Enable/Disable Apps",quote:"explicitly disabled or enabled",note:"Application enablement is a separate control from the launcher icon and Settings panel."}
  ],next:"Confirm the applicable device, Android version, intended access policy and uninstall implications before recommending a configuration."}
 ],
 scenes:[
  {id:"launcher",title:"Launcher icon",caption:"Visible or hidden",detail:"EHS User Mode can display or hide an app icon. This controls its launcher presentation; it does not establish that the application itself is unavailable.",refs:["visibility"]},
  {id:"panel",title:"Settings panel",caption:"Full or limited display",detail:"System Settings Restricted limits what appears in the Settings panel. The Settings app must be enabled first. A restricted display does not guarantee that every underlying settings feature is blocked.",refs:["panel","enabled"]},
  {id:"application",title:"Settings app",caption:"Separate app control",detail:"Enable or disable app availability is a separate documented control. Treat it separately from hiding an icon or restricting the panel; do not apply a device policy solely from this illustration.",refs:["availability"]},
  {id:"decision",title:"Choose the scope",caption:"Review before changing",detail:"First establish whether the goal concerns launcher visibility, the displayed Settings panel or actual app availability. Confirm the installed edition, required access policy and side effects before a change. No device behavior is verified.",refs:["visibility","panel","availability"]}
 ],
 checkpoint:{id:"ehs_visibility_boundary",prompt:"Does hiding a Settings icon prove that all underlying Settings features are blocked?",options:[{id:"yes",label:"Yes"},{id:"no",label:"No"},{id:"unknown",label:"Not sure"}],explanation:"Icon visibility, the restricted Settings panel and application availability are different controls.",correct:"no"}
},{
 id:"eb56-module-acquisition",product:"enterprise-browser",version:"5.6",
 title:"Enterprise Browser 5.6 — acquiring the JavaScript modules",
 summary:"Compare the two documented host paths and the sample archive. Documentation-only review: the canonical r62 case ID, installed runtime and downloaded bytes are not verified.",
 reader_url:null,release:null,checked:"2026-12-10",case_mapping_status:"unmapped",
 topic:/\b(?:ebapi-modules\.js|javascript (?:api )?(?:files?|librar(?:y|ies)|modules?))\b/i,
 intent:/\b(?:download|obtain|acquir\w*|install\w*|locat\w*|find|where|path|sample|archive|retrieve)\b/i,
 cards:[
  {url:"https://techdocs.zebra.com/enterprise-browser/5-6/guide/apioverview/",title:"API Overview — JavaScript API Files",sections:[{id:"overview_path",section:"JavaScript API Files",quote:"C:/EnterpriseBrowser/JavaScriptFiles/",note:"The API Overview lists EnterpriseBrowser under this base directory and names ebapi-modules.js. This is a documented location, not an inspected installation."}],next:"Compare this host path with Setup; do not assume a particular installer uses it."},
  {url:"https://techdocs.zebra.com/enterprise-browser/5-6/guide/setup/",title:"Setup — EB Setup Files",sections:[{id:"setup_path",section:"EB Setup Files",quote:"C:\\EnterpriseBrowserForAndroid\\JavaScriptFiles\\EnterpriseBrowser",note:"Setup specifies a different Windows directory and recommends using libraries from the downloaded EB version."}],next:"Check the actual development host and installer version; do not infer the device runtime from the documentation edition."},
  {url:"https://techdocs.zebra.com/enterprise-browser/5-6/guide/samples/",title:"Sample Apps — Accessing the Code",sections:[{id:"sample_archive",section:"Accessing the Code",quote:"the JavaScript API modules required to make them work",note:"The official page lists EB_SampleApps.zip as an alternative source of sample code and modules. The ZIP contents and version have not been inspected."}],next:"Before using a file from the archive, inspect its exact path, bytes, digest and compatibility."}
 ],
 scenes:[
  {id:"overview",title:"API Overview",caption:"Documented host path A",detail:"API Overview places the library under C:/EnterpriseBrowser/JavaScriptFiles/EnterpriseBrowser/. This describes one documented host directory; it does not show that the developer installed that package.",refs:["overview_path"]},
  {id:"setup",title:"Setup guide",caption:"Documented host path B",detail:"Setup names a different base folder, EnterpriseBrowserForAndroid. Check the actual Windows installation and use libraries from the installed or intended EB release. No installed path has been verified.",refs:["setup_path"]},
  {id:"archive",title:"Sample archive",caption:"Alternative acquisition",detail:"Sample Apps lists EB_SampleApps.zip and describes bundled JavaScript API modules. This is a documented download option, not a verified archive inventory or a compatibility result.",refs:["sample_archive"]},
  {id:"decision",title:"Verify the file and runtime",caption:"Compatibility remains open",detail:"Record the actual package, library path and file digest; confirm the EB runtime and target device. Keep the two installer path descriptions distinct from the sample archive. No device fix or case linkage has been established.",refs:["overview_path","setup_path","sample_archive"]}
 ],
 checkpoint:{id:"eb_module_acquisition_boundary",prompt:"Does the sample archive listing prove that its library is compatible with the installed EB runtime?",options:[{id:"yes",label:"Yes"},{id:"no",label:"No"},{id:"unknown",label:"Not sure"}],explanation:"The source page documents an acquisition option. Actual archive contents, installed version and compatibility still require checks.",correct:"no"}
}]);
function articleKey(raw){try{const u=new URL(raw);u.hash="";return u.href}catch{return ""}}
function lessonCards(){
 return DOCUMENT_LESSONS.flatMap(l=>l.cards.map(c=>({...c,product:l.product,version:l.version,checked:l.checked,lesson_id:l.id})));
}
function reviewedLesson(plan,result={}){
 if(!plan||plan.state!=="ready_for_source_retrieval")return null;
 const matches=DOCUMENT_LESSONS.filter(l=>l.product===plan.product&&l.version===plan.version&&l.topic.test(plan.question)&&l.intent.test(plan.question));
 if(matches.length!==1)return null;
 const l=matches[0],selected=new Set((plan.source_urls||[]).map(articleKey)),evidence=new Map();
 for(const c of l.cards){
  if(!selected.has(c.url))return null;
  // Once fresh retrieval is attempted, never substitute a cached quotation.
  const retrieved=Array.isArray(result.sources);
  const source=retrieved?result.sources.find(s=>articleKey(s.url)===c.url&&typeof s.text==="string"):null;
  if(retrieved&&(!source||!c.sections.every(s=>source.text.includes(s.quote))))return null;
  for(const s of c.sections)evidence.set(s.id,{url:c.url,section:s.section,quote:s.quote,origin:retrieved?"retrieved_excerpt":"checked_source_card",...(retrieved?{retrieved_at:source.retrieved_at||null,evidence_id:source.id||null,excerpt_sha256:source.excerpt_sha256||null}:{checked:l.checked})});
 }
 const nodes=l.scenes.map(s=>({id:s.id,title:s.title,caption:s.caption,detail:s.detail,status:s.id==="decision"?"check":"source",evidence:s.refs.map(id=>evidence.get(id))}));
 if(nodes.some(n=>!n.evidence.length||n.evidence.some(e=>!e?.quote)))return null;
 return {id:l.id,title:l.title,summary:l.summary,reader_url:l.reader_url,release:l.release,case_mapping_status:l.case_mapping_status||null,nodes,checkpoint:l.checkpoint};
}

function offlineEvidence(plan){
 const urls=(plan.source_urls||[]).map(s=>{try{let u=new URL(s);u.hash="";return u.href}catch{return ""}});
 const cards=plan.state==="ready_for_source_retrieval"?[...CARDS,...lessonCards()].filter(c=>c.product===plan.product&&c.version===plan.version&&urls.includes(c.url)):[];
 return {mode:"offline_curated_source_cards",model_attempts:0,model_runs_completed:0,cards,
   notice:"Short excerpts inspected on the official pages on the dates shown; not a current retrieval, complete source, or model-generated answer. Review the original pages when connected.",device_tested:false};
}
// A media recommendation is separate from a live answer, video analysis or
// a newly generated video. The official page lists the assets below.
function contextualMedia(plan,map){
 const base={schema:"zebra-contextual-media/v1",assets:[],auto_load:false,video_playback_verified:false,model_calls:0};
 if(map?.kind==="document_lesson"&&map.lesson_id){
  const lesson=DOCUMENT_LESSONS.find(l=>l.id===map.lesson_id);
  if(lesson&&plan?.product===lesson.product&&plan?.version===lesson.version)return {...base,selection:"reviewed_document_lesson",reason:"Concept explanation based on the exact edition and reviewed document distinctions.",checkpoint:{...lesson.checkpoint},reader_url:lesson.reader_url};
 }
 if(!plan||!map||plan.state!=="ready_for_source_retrieval"||plan.product!=="datawedge"||plan.version!=="15.0"||
    plan.explanation_intent!=="concept_overview"||map.kind!=="profile_learning")
  return {...base,selection:"not_selected",reason:"No matched introductory source and explanation need. Avoid irrelevant or cross-edition media."};
 const sourceOK=map.nodes.filter(n=>["input","process","output"].includes(n.id)).length===3&&
  ["input","process","output"].every(id=>map.nodes.find(n=>n.id===id)?.evidence.some(e=>e.url===PROFILE_SOURCE&&e.quote));
 if(!sourceOK)return {...base,selection:"not_selected",reason:"The matched source passages are not available."};
 return {...base,selection:"official_media_and_interactive_concept",reason:"The question asks how the profile works. A visual explanation of the data path and the official introduction are relevant.",
  assets:[
   {kind:"diagram",title:"Official DataWedge Profile diagram",url:"https://techdocs.zebra.com/datawedge/15-0/guide/profiles/dw_profile.png",source_url:PROFILE_SOURCE,edition:"15.0",provenance:"official_documentation_image_inspected",checked:"2026-11-24"},
   {kind:"video",title:"An introduction to DataWedge profiles",url:"https://www.youtube.com/watch?v=LCaPhWxk4y0",source_url:PROFILE_SOURCE,edition:"15.0",provenance:"video_embed_listed_on_official_documentation",checked:"2026-11-24",playback_verified:false,timecode_verified:false}
  ],
  checkpoint:{id:"profile_formatting",prompt:"Which stage optionally formats acquired data before delivery?",options:[{id:"input",label:"Input"},{id:"process",label:"Process"},{id:"output",label:"Output"}],
   explanation:"The Process stage handles optional formatting; Input acquires data and Output delivers it.",evidence_node:"process"}
 };
}
function checkUnderstanding(packet,choice){
 if(packet?.selection==="reviewed_document_lesson"){
  const lesson=DOCUMENT_LESSONS.find(l=>l.checkpoint.id===packet.checkpoint?.id);
  if(!lesson||!lesson.checkpoint.options.some(o=>o.id===choice))return null;
  const correct=choice===lesson.checkpoint.correct;
  return {checkpoint_id:lesson.checkpoint.id,choice,correct,feedback:(correct?"Correct. ":"Not quite. ")+lesson.checkpoint.explanation,scope:"single_optional_self_check_not_learning_outcome",device_tested:false};
 }
 if(packet?.selection!=="official_media_and_interactive_concept"||packet.checkpoint?.id!=="profile_formatting"||!packet.checkpoint.options.some(o=>o.id===choice))return null;
 return {checkpoint_id:packet.checkpoint.id,choice,correct:choice==="process",feedback:choice==="process"?"Correct. "+packet.checkpoint.explanation:"Not quite. "+packet.checkpoint.explanation,scope:"single_optional_self_check_not_learning_outcome",device_tested:false};
}
return Object.freeze({parseCSV,importCSV,publicCaseContext,offlineEvidence,reviewedLesson,contextualMedia,checkUnderstanding,isZebraCaseRegisterCSV,adaptZebraCaseRegisterCSV,toZebraCaseGuidanceDraft,buildZebraTeamReview,ZEBRA_CASE_COLUMNS});
});
