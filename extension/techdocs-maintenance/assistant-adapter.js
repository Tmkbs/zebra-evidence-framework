const REVIEW_URL='http://127.0.0.1:3000/api/answer-guidance';

export function articleScope(article, planner){
  const hint=article.source_kind==='techdocs'&&planner.documentHint(article.source_url);
  if(!hint?.product_supported)
    throw Error('Open a supported, version-specific TechDocs article.');
  return {product:hint.product,version:hint.version,source_urls:[hint.url]};
}

export function scopedInput(input, scope, details){
  const versionContext={kind:details.kind};
  const reported=details.installed.trim();
  const target=details.target.trim();
  if(details.kind==='runtime'&&reported)versionContext.reported_installed_version=reported;
  if(details.kind==='planning'&&target){
    versionContext.target_configuration=target;
    versionContext.target_configuration_state='specified';
  }
  const applies=details.kind==='unknown'||details.applies;
  return {
    action:input.action,question:input.question,context:input.context,
    public_only:input.public_only===true,product:scope.product,
    version:applies?scope.version:'',
    source_urls:applies?scope.source_urls:[],
    document_url_hint:scope.source_urls[0],
    version_context:versionContext,
    source_applicability_reviewed:applies
  };
}

export function createAsk({scope,planner,intake,readDetails,assertActive,request=fetch}){
  return async input=>{
    await assertActive();
    const details=readDetails();
    const payload=scopedInput(input,scope,details);
    const initial=planner.prepare(payload);
    if(input.action==='plan'||initial.state==='clarification_required'){
      const packet=intake.offlineEvidence(initial);
      return {plan:planner.withEvidence(initial,packet.cards),offline_evidence:packet,
        mode:packet.mode,model_runs_completed:0};
    }
    if(input.action!=='guided'||!payload.public_only)
      throw Error('Confirm public or approved material before requesting inference.');
    if(!details.reviewCode)throw Error('Enter the local review access code.');
    let response;
    try{
      response=await request(REVIEW_URL,{
        method:'POST',headers:{'Content-Type':'application/json','X-Review-Access':details.reviewCode},
        body:JSON.stringify(payload),credentials:'omit',redirect:'error',
        cache:'no-store',signal:AbortSignal.timeout(120000)
      });
    }catch{
      throw Error('Local guidance server unavailable or timed out. Check sources offline.');
    }
    if(response.status===401||response.status===403)
      throw Error('Check the paired extension ID and local review access code.');
    const result=await response.json();
    if(!response.ok||!result.ok)throw Error(result.error||'Local guidance unavailable.');
    return result;
  };
}
