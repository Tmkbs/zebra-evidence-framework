import test from 'node:test';
import assert from 'node:assert/strict';
import {balanceFamilyEvidence} from './family-evidence-balance.mjs';

function summarize(records,label) {
  const caseRevisions={};
  const revisions=new Set(),pages=new Set(),forums=new Set();
  for(const record of records) {
    caseRevisions[record.caseId]??=[];
    caseRevisions[record.caseId].push(record.revisionId);
    revisions.add(record.revisionId);
    if(record.sourcePage)pages.add(record.sourcePage);
    if(record.forumUrl)forums.add(record.forumUrl);
  }
  return {
    label,
    caseRevisions,
    uniqueRevisionIds:revisions.size,
    distinctForumUrls:forums.size,
    sourcePages:[...pages].sort(),
    forumUrls:[...forums].sort()
  };
}
const record=(caseId,revisionId,sourcePage,forumUrl)=>({caseId,revisionId,sourcePage,forumUrl});

test('separates reviewer-selected roles and flags shared sources without claiming independence',async()=>{
  const result=await balanceFamilyEvidence({
    supporting:[record('case-a','rev-a','doc://shared','forum://a')],
    counterexample:[record('case-b','rev-b','doc://shared','forum://b')],
    unresolved:[record('case-c','rev-c','doc://other','forum://c')]
  },'pilot',summarize);
  assert.equal(result.label,'pilot');
  assert.equal(Object.keys(result.caseRevisions).length,3);
  assert.equal(result.evidenceBalance.schema,'zebra-family-evidence-balance/v1');
  assert.equal(result.evidenceBalance.roleProvenance,'OPERATOR_ASSERTED_NOT_INDEPENDENTLY_VALIDATED');
  assert.equal(result.evidenceBalance.independenceEstablished,false);
  assert.equal(result.evidenceBalance.patternValidated,false);
  assert.equal(result.evidenceBalance.byRole.supporting.uniqueCaseIds,1);
  assert.equal(result.evidenceBalance.byRole.counterexample.uniqueRevisionIds,1);
  assert.deepEqual(result.evidenceBalance.sharedSourcesAcrossRoles,[
    {roles:['supporting','counterexample'],sourcePages:['doc://shared'],forumUrls:[]}
  ]);
  assert.match(result.evidenceBalance.warning,/not independent observations/);
});

test('rejects a stable case assigned to multiple roles even when revisions differ',async()=>{
  await assert.rejects(
    balanceFamilyEvidence({
      supporting:[record('case-a','rev-1','doc://one','forum://one')],
      counterexample:[record('case-a','rev-2','doc://two','forum://two')],
      unresolved:[]
    },'pilot',summarize),
    /One case is assigned to multiple evidence groups/
  );
});

test('requires all role arrays and between one and fifty records',async()=>{
  await assert.rejects(balanceFamilyEvidence({supporting:[],counterexample:[]},'pilot',summarize),/Choose valid evidence groups/);
  await assert.rejects(balanceFamilyEvidence({supporting:[],counterexample:[],unresolved:[]},'pilot',summarize),/Choose 1-50 records/);
  await assert.rejects(balanceFamilyEvidence({
    supporting:Array.from({length:51},(_,i)=>record('case-'+i,'rev-'+i,'','')),
    counterexample:[],unresolved:[]
  },'pilot',summarize),/Choose 1-50 records/);
});
