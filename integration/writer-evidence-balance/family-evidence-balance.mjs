// Reviewer-selected supporting candidates, counterexamples, and unresolved cases.
// Keep the existing summary validator as the authority for case/revision integrity.
export async function balanceFamilyEvidence(groups, label, summarize) {
  const roles=['supporting','counterexample','unresolved'];
  if (!groups || !roles.every(role=>Array.isArray(groups[role]))) throw Error('Choose valid evidence groups.');
  const count=roles.reduce((n,role)=>n+groups[role].length,0);
  if (!count||count>50) throw Error('Choose 1-50 records across all evidence groups.');
  const combined=await summarize(roles.flatMap(role=>groups[role]),label);
  const byRole={};
  const assigned=new Map();
  for (const role of roles) {
    const summary=groups[role].length ? await summarize(groups[role],label) : null;
    const cases=Object.keys(summary?.caseRevisions??{}).sort();
    for (const caseId of cases) {
      if (assigned.has(caseId)) throw Error('One case is assigned to multiple evidence groups; resolve its role before export: '+caseId);
      assigned.set(caseId,role);
    }
    byRole[role]={caseIds:cases,uniqueCaseIds:cases.length,uniqueRevisionIds:summary?.uniqueRevisionIds??0,distinctForumUrls:summary?.distinctForumUrls??0,sourcePages:summary?.sourcePages??[],forumUrls:summary?.forumUrls??[]};
  }
  const overlap=[];
  for (let i=0;i<roles.length;i++) for(let j=i+1;j<roles.length;j++) {
    const a=roles[i],b=roles[j];
    const pages=byRole[a].sourcePages.filter(page=>byRole[b].sourcePages.includes(page));
    const forums=byRole[a].forumUrls.filter(url=>byRole[b].forumUrls.includes(url));
    if(pages.length||forums.length)overlap.push({roles:[a,b],sourcePages:pages,forumUrls:forums});
  }
  return {...combined, evidenceBalance:{schema:'zebra-family-evidence-balance/v1',roleProvenance:'OPERATOR_ASSERTED_NOT_INDEPENDENTLY_VALIDATED',byRole,sharedSourcesAcrossRoles:overlap,independenceEstablished:false,patternValidated:false,
    warning:'Counts are selected draft cases, not independent observations, defect rates or validation. A counterexample may narrow the proposed rule; unresolved cases require more evidence. Zero selected counterexamples does not establish absence.'}};
}
