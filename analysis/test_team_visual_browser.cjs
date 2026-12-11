"use strict";
/* Actual offline Chromium test of the shared player and historical report handoff. */
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process"),{pathToFileURL}=require("node:url");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"zebra-team-companion-"));
const root=path.join(__dirname,"../classroom"),browser=process.env.BROWSER_EXECUTABLE||"google-chrome";
const trap='<script>window.__calls=0;window.fetch=()=>{window.__calls++;throw Error("unexpected fetch")};</script>';
const checks="<script>\n(()=>{\n const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};\n const click=selector=>{const n=document.querySelector(selector);ensure(n&&!n.disabled,\"Missing/disabled \"+selector);if(typeof n.click===\"function\")n.click();else n.dispatchEvent(new MouseEvent(\"click\",{bubbles:true,cancelable:true}))};\n try{\n  ensure(record&&record.reader_key===\"dw62-intent-receiver\",\"No pilot\");\n  ensure(record.visual_storyboard.scene===\"reported_paths\",\"No path-comparison visual\");\n  click('[data-story-hotspot=\"test\"]');\n  ensure(document.querySelector(\".story-info\").textContent.includes(\"Archived public forum self-report\"),\"Report provenance lost\");\n  ensure(document.querySelector(\".story-info a[href*='developer.zebra.com']\"),\"Original report link missing\");\n  ensure(document.querySelector(\".story-info a[href*='922f359fe59e4cce01420af7e234cf016d93171c']\"),\"Pinned archive missing\");\n  click('[data-story-hotspot=\"scan\"]');\n  ensure(document.querySelector(\".story-info\").textContent.includes(\"does not establish\"),\"Unsupported diagnosis\");\n  click('[data-story-hotspot=\"boundary\"]');\n  ensure(document.querySelector(\".story-info\").textContent.includes(\"secondary summary\"),\"Release summary confused with official source\");\n  click('[data-choice=\"yes\"]');ensure(record.self_check.correct===false,\"Incorrect answer accepted\");\n  click('[data-choice=\"no\"]');ensure(record.self_check.correct===true,\"Correct answer rejected\");\n  ensure(document.getElementById(\"ask\").href.endsWith(\"answer-guidance.html?reader=dw62-intent-receiver\"),\"Answer bridge missing\");\n  ensure(record.device_tested===false&&record.model_calls===0,\"False verification\");\n  ensure(document.documentElement.scrollWidth<=innerWidth+3,\"Narrow page overflow\");\n  ensure(window.__calls===0,\"Network used\");document.documentElement.dataset.teamTest=\"pass\";\n }catch(e){document.documentElement.dataset.teamTest=\"fail\";const el=document.createElement(\"pre\");el.id=\"test-error\";el.textContent=e.stack||e.message;document.body.append(el)}\n})();\n</script>";
const guideChecks=`<script>
(async()=>{
 const ensure=(ok,msg)=>{if(!ok)throw Error(msg)};
 try{
  const customerDecision=document.getElementById("customerDecision");
  ensure(customerDecision,"Current customer decision brief section is missing from Ask & Guide");
  ensure(customerDecision.querySelector('a[href*="Zebra_Client_Decision_Brief.md"]'),"Editable customer brief link is missing");
  ensure(customerDecision.querySelector('a[href*="Zebra_Client_Decision_Brief.pdf"]'),"Two-page customer brief link is missing");
  ensure(customerDecision.querySelector('a[href*="#live-techdocs-audit"]'),"Nine-finding TechDocs audit link is missing");
  const decisionText=customerDecision.textContent;
  for(const title of ["StageNow 5.14 File Manager","DataWedge 15.0 · Get Scanner Status","DataWedge 15.0 · Get Config"])ensure(decisionText.includes(title),"Priority writer finding missing: "+title);
  ensure(decisionText.includes("31 candidate editorial actions are review decisions, not approved edits or measured defect rates"),"Editorial candidates were not bounded");
  ensure(decisionText.includes("limited writer review and a support pilot, not production rollout"),"Customer decision boundary is missing");
  ensure(document.documentElement.scrollWidth<=innerWidth+3,"Customer decision section overflows the viewport");
  const headers=Object.values(ZebraIntake.ZEBRA_CASE_COLUMNS),q=String.fromCharCode(34);
  const encode=v=>headers.map(h=>q+String(v[h]||"").replaceAll(q,q+q)+q).join(",");
  const publicRow={"Case ID":"ZF-2d4d077ffd880919","Feature / Component":"DataWedge · Intent Output","Documentation Finding":"Receiver filter and Intent Output delivery need review","Target TechDocs Page / Section":"https://techdocs.zebra.com/datawedge/6-2/guide/setup/#intentoutput","Evidence & Missing Content":"Separate ADB test broadcast from DataWedge scan delivery; confirm receiver context and profile output","Original draft TechDocs Action":"Clarify Intent Output receiver requirements","Source type":"Public forum","Question":"A developer reported that their receiver accepted a separate test broadcast, but did not receive scan output on a TC700K.","Source URL":"https://developer.zebra.com/content/datawedge-broadcast-intents-are-not-being-delivered","Revision URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/dw62-intent-receiver/index.html#receiving-app-intent-filter","Evidence / report URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/dw62-intent-receiver/provenance.html","Documentation version":"DataWedge 6.2","Problem version":"Reported DataWedge 6.2.23; Android 6.0.1; TC700K. Not independently verified.","Coverage":"Archived partial copy of original post","Issue assessment":"Reported symptom; root cause unresolved","Revision status":"Proposed; not approved","Device / model validation":"NOT_RUN","Dataset version":"public-table-20261120-r62","Projection checked UTC":"2026-11-19","Editorial disposition":"Review candidate","Current review decision":"Hold for review"};
  const relatedRow={"Case ID":"ZF-9e956c2e5922f219","Feature / Component":"DataWedge · Intent Output receiver configuration","Documentation Finding":"Compare receiver registration guidance against the reported scan delivery path.","Target TechDocs Page / Section":"https://techdocs.zebra.com/datawedge/6-2/guide/setup/#intentoutput","Evidence & Missing Content":"Receiver context and output configuration should be checked against the same report family.","Original draft TechDocs Action":"Retain existing guidance pending further review","Source type":"Public forum","Question":"How should a receiver be configured for DataWedge Intent Output?","Source URL":"https://developer.zebra.com/content/another-datawedge-intent-output-report","Revision URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/dw62-intent-receiver/index.html","Evidence / report URL":"https://zebra-techdocs-practicum.vercel.app/document-reader/dw62-intent-receiver/provenance.html","Documentation version":"DataWedge 6.2","Problem version":"Not independently verified","Coverage":"Captured article","Issue assessment":"Related review candidate","Revision status":"No edit proposed","Device / model validation":"NOT_RUN","Dataset version":"public-table-20261120-r62","Projection checked UTC":"2026-11-19","Editorial disposition":"Retain existing guidance; defer edit","Current review decision":"Retain existing guidance; defer edit"};
  const historicalRow={"Case ID":"DW-SO-76280041","Feature / Component":"DataWedge · Historical reference","Source type":"Historical external reference (not in formal evaluation)","Source URL":"https://stackoverflow.com/questions/76280041/example"};
  const csv=[headers.map(h=>q+h.replaceAll(q,q+q)+q).join(","),encode(publicRow),encode(relatedRow),encode(historicalRow)].join(String.fromCharCode(10));
  const adapted=ZebraIntake.adaptZebraCaseRegisterCSV(csv);
  ensure(adapted.counts.public_forum===2&&adapted.counts.historical_external_reference===1,"Browser adapter did not separate public and historical records");
  ensure(ZebraIntake.toZebraCaseGuidanceDraft(adapted.rows[0]).case_id==="ZF-2d4d077ffd880919","Browser adapter lost canonical case ID");
  let historicalBlocked=false;try{ZebraIntake.toZebraCaseGuidanceDraft(adapted.rows[2])}catch{historicalBlocked=true}
  ensure(historicalBlocked,"Historical external reference entered Ask & Guide");
  ensure(last?.plan?.state==="clarification_required","Historical report incorrectly bypassed clarification");
  ensure(last.plan.version===""&&last.plan.source_urls.length===0,"Document edition was inferred");
  ensure(last.team_reader_reference?.reported_version==="6.2.23","Reported version lost");
  ensure(last.team_reader_reference?.reader_document_edition==="6.2","Reader edition lost");
  ensure(!document.getElementById("consent").checked&&last.plan.case_id==="ZF-2d4d077ffd880919","Consent was inferred or canonical case ID was lost");
  ensure(last.plan.document_hint?.version==="6.2","TechDocs edition hint was not imported");
  ensure(last.plan.version_context?.reported_installed_version==="6.2.23","Reported runtime context was not imported");
  ensure(document.getElementById("teamNotice").textContent.includes("ZF-2d4d077ffd880919"),"Canonical case identity not shown");
  ensure(document.querySelector('#teamNotice a[href*="dw62-intent-receiver/index.html"]'),"Marked revision preview link missing");
  ensure(document.querySelector('#teamNotice a[href*="provenance.html"]'),"Evidence report link missing");
  ensure(document.querySelector('#teamNotice a[href*="zebra-public-site-archive/blob/"]'),"Pinned archive link missing");
  ensure(last.team_reader_reference?.question_origin==="paraphrased_public_report_not_blind_test","Origin mislabeled");
  const version=document.getElementById("version");version.value="6.2";version.dispatchEvent(new Event("input",{bubbles:true}));
  ensure(last===null&&teamHandoff?.reader_key==="dw62-intent-receiver","Confirming edition lost provenance");
  document.getElementById("plan").click();
  ensure(last?.team_reader_reference?.reported_version==="6.2.23","New plan lost report");
  const context=document.getElementById("context");context.value+=" Supplemental observation.";context.dispatchEvent(new Event("input",{bubbles:true}));
  ensure(last===null&&teamHandoff===null&&caseId==="","Context edit retained stale case identity");
  ensure(document.getElementById("installedRelease").value==="6.2.23","Context edit erased reported runtime version");
  const question=document.getElementById("question");question.value="A different question about DataWedge.";question.dispatchEvent(new Event("input",{bubbles:true}));
  ensure(last===null&&teamHandoff===null&&document.getElementById("teamNotice").hidden,"Stale team provenance");
  ensure(window.__calls===0,"Network used");
  ensure(document.getElementById("teamWorkspace"),"Shared case workspace missing");
  ensure(document.getElementById("csvSearch")&&document.getElementById("downloadTeamReview"),"Case search or review export missing");
  showCSV(csv);
  ensure(document.getElementById("csvCase").options.length===3,"Published case options not rendered");
  const search=document.getElementById("csvSearch");search.value="ZF-2d4d";search.dispatchEvent(new Event("input",{bubbles:true}));
  ensure(document.getElementById("csvCase").options.length===2,"Case search did not filter by canonical ID");
  search.value="";search.dispatchEvent(new Event("input",{bubbles:true}));
  ensure(document.getElementById("loadTeamCase").disabled===false,"Canonical Team Reader shortcut was not enabled");
  document.getElementById("loadTeamCase").click();
  await new Promise(resolve=>setTimeout(resolve,120));
  ensure(caseId==="ZF-2d4d077ffd880919"&&caseRegisterRecord?.case_id===caseId,"Opening a register case lost canonical identity");
  ensure(document.getElementById("product").value==="datawedge"&&document.getElementById("version").value==="","Team Reader crosswalk did not preserve product while leaving documentation edition unconfirmed");
  ensure(document.getElementById("installedRelease").value==="6.2.23","Team Reader crosswalk did not preserve the reported runtime version");
  ensure(document.getElementById("teamReviewOutput").hidden===false,"Team review packet did not render");
  const reviewText=document.getElementById("teamReviewOutput").textContent;
  for(const label of ["Evidence still needed","Answer-side draft","Writer feedback","Related cases and review contrasts"])ensure(reviewText.includes(label),"Missing review section: "+label);
  ensure(teamReviewPacket.case_id===caseId&&teamReviewPacket.limits.root_cause_established===false,"Review packet lost scope boundaries");
  ensure(teamReviewPacket.team_reader_reference?.reader_key==="dw62-intent-receiver","Canonical Team Reader was not joined to the r62 case");
  ensure(reviewText.includes("Existing Team Reader binding")&&reviewText.includes("6.2.23"),"Team Reader crosswalk card missing");
  ensure(document.getElementById("downloadTeamReview").hidden===false,"Review packet export is unavailable");
  ensure(last?.team_review?.case_id===caseId&&last.plan.state==="clarification_required","Offline plan did not retain the case-linked review");
  ensure(last.team_reader_reference?.case_id===caseId,"Answer plan did not retain the Team Reader crosswalk");
  ensure(last.team_review.team_reader_reference?.reader_key==="dw62-intent-receiver","Exportable answer handoff omitted the Team Reader crosswalk");
  ensure(teamReviewPacket.related_cases.some(x=>x.case_id==="ZF-9e956c2e5922f219"),"Related same-product case was not surfaced");
  ensure(teamReviewPacket.related_cases.some(x=>x.case_id==="ZF-9e956c2e5922f219"&&x.decision_family!==teamReviewPacket.review_state.decision_family),"Different editorial decision was not surfaced as a review contrast");
  ensure(!document.getElementById("consent").checked&&window.__calls===0,"The workspace inferred consent or used the network");
  const relatedButton=Array.from(document.getElementById("teamReviewOutput").querySelectorAll("button")).find(button=>button.textContent==="Open case");
  ensure(relatedButton,"Related case cannot be opened from the review packet");relatedButton.click();
  await new Promise(resolve=>setTimeout(resolve,120));
  ensure(caseId==="ZF-9e956c2e5922f219"&&!teamReviewPacket.team_reader_reference,"Opening a related case retained stale Team Reader provenance");
  ensure(teamReviewPacket.related_cases.some(x=>x.case_id==="ZF-2d4d077ffd880919"),"Related-case navigation did not preserve the cross-case link");
  const returnButton=Array.from(document.getElementById("teamReviewOutput").querySelectorAll("button")).find(button=>button.textContent==="Open case");
  ensure(returnButton,"Could not return to the Team Reader case");returnButton.click();
  await new Promise(resolve=>setTimeout(resolve,120));
  ensure(caseId==="ZF-2d4d077ffd880919"&&teamReviewPacket.team_reader_reference?.reader_key==="dw62-intent-receiver","Returning to the canonical case did not restore the Team Reader crosswalk");
  ensure(window.__calls===0,"The collaborative case workspace used the network");
  document.documentElement.dataset.teamTest="pass";
 }catch(e){document.documentElement.dataset.teamTest="fail";const el=document.createElement("pre");el.id="test-error";el.textContent=e.stack||e.message;document.body.append(el)}
})();
</script>`;

function write(name,source,script){const html=fs.readFileSync(path.join(root,source),"utf8").replace("</head>",trap+"</head>").replace("</body>",script+"</body>");const p=path.join(dir,name);fs.writeFileSync(p,html);return pathToFileURL(p).href}
function check(name,url,size){
 const r=spawnSync(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=2000","--window-size="+size,"--user-data-dir="+path.join(dir,name),"--dump-dom",url],{encoding:"utf8",timeout:45000,maxBuffer:4000000});
 if(r.error)throw r.error;assert.equal(r.status,0,r.stderr?.slice(-1200));
 const dom=r.stdout||"";assert.ok(/<html[^>]*data-team-test="pass"/.test(dom),dom.match(/<pre id="test-error">([\s\S]*?)<\/pre>/)?.[1]||dom.slice(-1000));
 console.log("PASS Chromium "+name);
}
try{
 for(const f of ["answer-strategies.js","guidance-planner.js","guidance-intake.js","guidance-visual.js","guidance-storyboard.js","guidance-team-bridge.js"])fs.copyFileSync(path.join(root,f),path.join(dir,f));
 const companion=write("visual-companion.html","visual-companion.html",checks)+"?reader=dw62-intent-receiver";
 const guide=write("answer-guidance.html","answer-guidance.html",guideChecks)+"?reader=dw62-intent-receiver";
 check("team-companion-desktop",companion,"1280,1000");check("team-companion-narrow",companion,"500,900");check("team-answer-handoff",guide,"1100,900");
 const invalid=write("invalid.html","visual-companion.html",'<script>document.documentElement.dataset.teamTest=(!record&&!document.getElementById("error").hidden&&document.getElementById("player").hidden&&window.__calls===0)?"pass":"fail";</script>');
 check("unknown-reader",invalid+"?reader=unmapped","800,900");
}finally{fs.rmSync(dir,{recursive:true,force:true})}
