import {test} from 'node:test';
import assert from 'node:assert/strict';
import {articleScope,createAsk} from '../assistant-adapter.js';
import planner from '../../../classroom/guidance-planner.js';
import intake from '../../../classroom/guidance-intake.js';
import widget from '../../../classroom/techdocs-widget.js';
import server from '../../../campus_review_server.cjs';

const url='https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/';
const article={source_kind:'techdocs',source_url:url};
const scope=articleScope(article,planner);
const question='Why does Soft Scan Trigger fail after a software update?';
const base={action:'plan',question,context:'Barcode Input is enabled.',public_only:true};
const defaults={kind:'unknown',installed:'',target:'',applies:false,reviewCode:''};
const askFor=(details={}, other={})=>createAsk({scope,planner,intake,assertActive:async()=>{},
  readDetails:()=>({...defaults,...details}),request:async()=>assert.fail('Unexpected network request'),...other});

test('derives scope from different real article URLs and rejects unsupported destinations',()=>{
  assert.deepEqual(scope,{product:'datawedge',version:'6.8',source_urls:[url]});
  const eb='https://techdocs.zebra.com/enterprise-browser/3-5/guide/datawedge/';
  assert.deepEqual(articleScope({...article,source_url:eb},planner),
    {product:'enterprise-browser',version:'3.5',source_urls:[eb]});
  for(const source_url of ['https://techdocs.zebra.com/datawedge/latest/guide/',
    'https://techdocs.zebra.com.example.org/datawedge/6-8/guide/',
    url+'?token=example','https://techdocs.zebra.com/other/2-0/guide/']){
    assert.throws(()=>articleScope({...article,source_url},planner),/version-specific/);
  }
  assert.throws(()=>articleScope({...article,source_kind:'forum'},planner),/version-specific/);
});

test('uses the existing evidence cards and widget without model or network calls',async()=>{
  const result=await askFor()({...base,question:'What does the Soft Scan Trigger command do?'});
  assert.equal(result.plan.version,'6.8');
  assert.equal(result.plan.version_context.reported_installed_version,null);
  assert.equal(result.plan.installed_version_verified,false);
  assert.equal(widget.view(result).modelCompleted,0);
  assert.ok(widget.view(result).evidence.some(card=>card.url===url&&card.quote.includes('Barcode Input')));
});

test('current document edition cannot answer a missing installed build or establish applicability',async()=>{
  const result=await askFor({kind:'runtime',applies:true})({...base,action:'guided'});
  assert.equal(result.plan.version,'6.8');
  assert.equal(result.plan.version_context.reported_installed_version,null);
  assert.match(result.plan.clarification.join(' '),/exact software version or build is installed/i);
  const unreviewed=await askFor({kind:'runtime',installed:'6.2.23'})({...base,action:'guided'});
  assert.equal(unreviewed.plan.version,'');
  assert.equal(unreviewed.plan.document_hint.version,'6.8');
  assert.equal(unreviewed.plan.version_context.reported_installed_version,'6.2.23');
  assert.equal(unreviewed.plan.installed_version_verified,false);
  assert.deepEqual(unreviewed.plan.source_urls,[]);
  assert.equal(unreviewed.plan.state,'clarification_required');
});

test('planning requests target configuration independently of installed build',async()=>{
  const result=await askFor({kind:'planning',applies:true})(base);
  assert.match(result.plan.clarification.join(' '),/target devices/i);
  assert.doesNotMatch(result.plan.clarification.join(' '),/build is installed/i);
});

test('authorized guided request uses only the loopback route, preserves provenance and drops page blocks',async()=>{
  const request=async(endpoint,options)=>{
    assert.equal(endpoint,'http://127.0.0.1:3000/api/answer-guidance');
    assert.equal(options.headers['X-Review-Access'],'local-test-code');
    assert.equal(options.redirect,'error');
    const payload=JSON.parse(options.body);
    assert.equal(payload.version,'6.8');
    assert.equal(payload.version_context.reported_installed_version,'6.8.12');
    assert.equal(payload.public_only,true);
    assert.deepEqual(payload.source_urls,[url]);
    assert.equal(Object.hasOwn(payload,'blocks'),false);
    return Response.json({ok:true,mode:'mock'});
  };
  const ask=askFor({kind:'runtime',installed:'6.8.12',applies:true,reviewCode:'local-test-code'},{request});
  assert.equal((await ask({...base,action:'guided'})).mode,'mock');
});

test('navigation, consent, pairing, and server failures surface without fallback egress',async()=>{
  const guided={...base,action:'guided'};
  await assert.rejects(askFor({}, {assertActive:async()=>{throw Error('Page changed');}})(guided),/Page changed/);
  await assert.rejects(askFor()(guided),/review access code/);
  await assert.rejects(askFor()({...guided,public_only:false}),/approved material/);
  await assert.rejects(askFor({reviewCode:'test'},{request:async()=>new Response(null,{status:403})})(guided),/paired extension/);
  await assert.rejects(askFor({reviewCode:'test'},{request:async()=>{throw Error('Offline');}})(guided),/server unavailable/);
});

test('real local server pairs only the configured extension, still requires a token, and protects session',async t=>{
  const extensionId='abcdefghijklmnopabcdefghijklmnop';
  const origin='chrome-extension://'+extensionId;
  assert.throws(()=>server.configure({ZEBRA_REVIEW_EXTENSION_ID:'*'}),/extension ID/);
  const config=server.configure({ZEBRA_REVIEW_EXTENSION_ID:extensionId,AI_MODE:'off',
    AI_REVIEW_ACCESS_TOKEN:'test-local-passcode'});
  const app=server.buildServer(config,async()=>assert.fail('Unexpected upstream call'));
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  config.port=app.address().port;
  const root='http://127.0.0.1:'+config.port;
  const preflight=(from,method='POST',headers='content-type,x-review-access',privateNetwork=false)=>fetch(root+'/api/answer-guidance',{
    method:'OPTIONS',
    headers:{Origin:from,'Sec-Fetch-Site':'cross-site','Access-Control-Request-Method':method,
      'Access-Control-Request-Headers':headers,...(privateNetwork?{'Access-Control-Request-Private-Network':'true'}:{})}
  });
  const post=(from,code)=>fetch(root+'/api/answer-guidance',{method:'POST',
    headers:{Origin:from,'Sec-Fetch-Site':'cross-site','X-Review-Access':code,'Content-Type':'application/json'},
    body:JSON.stringify({...base,action:'guided',product:'datawedge',version:'6.8',source_urls:[url],
      version_context:{kind:'runtime'}})});
  assert.equal(await preflight('chrome-extension://'+'p'.repeat(32)).then(r=>r.status),403);
  assert.equal(await preflight(origin,'POST','content-type,x-review-access,x-admin').then(r=>r.status),403);
  assert.equal(await preflight(origin,'GET').then(r=>r.status),403);
  const normalPreflight=await preflight(origin);
  assert.equal(normalPreflight.status,204);
  assert.equal(normalPreflight.headers.get('access-control-allow-origin'),origin);
  assert.equal(normalPreflight.headers.get('access-control-allow-private-network'),null);
  assert.equal(normalPreflight.headers.get('vary'),'Origin');
  const allowedPreflight=await preflight(origin,'POST','content-type,x-review-access',true);
  assert.equal(allowedPreflight.status,204);
  assert.equal(allowedPreflight.headers.get('access-control-allow-origin'),origin);
  assert.equal(allowedPreflight.headers.get('access-control-allow-methods'),'POST, OPTIONS');
  assert.match(allowedPreflight.headers.get('access-control-allow-headers')||'',/content-type/i);
  assert.match(allowedPreflight.headers.get('access-control-allow-headers')||'',/x-review-access/i);
  assert.equal(allowedPreflight.headers.get('access-control-allow-private-network'),'true');
  assert.equal(allowedPreflight.headers.get('access-control-allow-credentials'),null);
  assert.equal((await post('chrome-extension://'+'p'.repeat(32),config.passcode)).status,403);
  const rejectedOrigin=await post('https://techdocs.zebra.com',config.passcode);
  assert.equal(rejectedOrigin.status,403);
  assert.equal(rejectedOrigin.headers.get('access-control-allow-origin'),null);
  const rejectedToken=await post(origin,'wrong');
  assert.equal(rejectedToken.status,401);
  assert.equal(rejectedToken.headers.get('access-control-allow-origin'),origin);
  const accepted=await post(origin,config.passcode);
  assert.equal(accepted.status,200);
  assert.equal(accepted.headers.get('access-control-allow-origin'),origin);
  assert.equal((await accepted.json()).plan.state,'clarification_required');
  const session=await fetch(root+'/api/session',{headers:{Origin:origin,'Sec-Fetch-Site':'cross-site'}});
  assert.equal(session.status,403);
});
