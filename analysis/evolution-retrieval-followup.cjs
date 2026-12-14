"use strict";
// Frozen follow-up to the offline pilot. No model calls. Run with Node:
// node analysis/evolution-retrieval-followup.cjs > followup.json
const SEEDS=[26,126,226,326,426,526,626,726,826,926], BUDGET=64, POP=8;
const BASE=[0,0,0,0,15], EQUAL=[1,1,1,1,1];
const CONFIGS=[["random","random",0,false],["evolution","evolution",0,false],["random_anchor","random",.1,false],["evolution_anchor","evolution",.1,false],["random_group","random",0,true],["evolution_group","evolution",0,true]];
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
function group(cs){
 const gs=[];for(const c of cs){const overlapping=gs.filter(g=>g.some(d=>[...c.refs].some(x=>d.refs.has(x))));for(const g of overlapping)gs.splice(gs.indexOf(g),1);gs.push([c,...overlapping.flat()])}
 return gs.sort((a,b)=>a.map(c=>c.id).sort()[0].localeCompare(b.map(c=>c.id).sort()[0]));
}
function rng(seed){let s=seed>>>0;return n=>{let v;const cap=16777216-16777216%n;do{s=(Math.imul(s,1664525)+1013904223)>>>0;v=s>>>8}while(v>=cap);return v%n}}
function metric(rs){return rs.length?{mrr:mean(rs.map(r=>1/r)),hit5:mean(rs.map(r=>Number(r<=5)))}:null}
const key=w=>w.join(",");
function run(pilot,additional){
 const data=pilot.data,oldIds=new Set(data.cases.map(c=>c.id)),oldTitles=new Set(data.cases.map(c=>c.title.toLowerCase())),allIds=new Set([...oldIds,...additional.map(c=>c.id)]);
 if(allIds.size!==data.cases.length+additional.length||additional.some(c=>oldTitles.has(c.title.toLowerCase())))throw Error("Duplicate cases");
 const {cases,eligible}=pilot.build({...data,cases:[...data.cases,...additional]});
 const old=eligible.filter(c=>oldIds.has(c.id)),next=eligible.filter(c=>!oldIds.has(c.id)),allOldRefs=new Set(cases.filter(c=>oldIds.has(c.id)).flatMap(c=>[...c.refs])),unseen=next.filter(c=>![...c.refs].some(x=>allOldRefs.has(x)));
 const gs=group(old),cache=new Map();
 function rankFast(c,w){
  const val=j=>{const f=c.f[j];return f[0]*w[0]+f[1]*w[1]+f[2]*w[2]+f[3]*w[3]+f[4]*w[4]};
  let score=-Infinity,best=-1;for(const j of c.positive){const z=val(j);if(z>score||z===score&&j<best){score=z;best=j}}
  let r=1;for(let j=0;j<c.f.length;j++){const z=val(j);if(z>score||z===score&&j<best)r++}return r;
 }
 const idx=new Map(old.map((c,i)=>[c.id,i]));
 function ranks(w){const k=key(w);if(cache.has(k))return cache.get(k);const out=old.map(c=>rankFast(c,w));cache.set(k,out);return out}
 let checks=0;for(const w of [BASE,EQUAL,[5,0,12,13,7],[2,2,4,10,10]])for(const c of eligible){if(rankFast(c,w)!==pilot.rank(c,w))throw Error("Rank mismatch");checks++}
 const trainBase=ranks(BASE);
 function search(train,seed,method,lambda,balanced){
  const ids=train.map(c=>idx.get(c.id)),blocks=group(train).map(g=>g.map(c=>idx.get(c.id))),init=rng(seed),r=rng(seed^0x9e3779b9),seen=new Set,pool=[],trace=[];
  const sorted=()=>pool.slice().sort((a,b)=>b.f-a.f||key(a.w).localeCompare(key(b.w)));
  function fresh(rand){for(let j=0;j<10000;j++){const w=Array.from({length:5},()=>rand(16));if(w.some(Boolean)&&!seen.has(key(w)))return w}throw Error("Search exhausted")}
  function add(w,event){if(seen.has(key(w)))throw Error("Duplicate evaluation");seen.add(key(w));const rr=ranks(w),raw=mean(ids.map(j=>1/rr[j])),objective=balanced?mean(blocks.map(b=>mean(b.map(j=>1/rr[j])))):raw;pool.push({w,raw,f:objective-lambda*(1-w[4]/w.reduce((a,b)=>a+b,0))});const best=sorted()[0];trace.push({w,event,bestFitness:best.f,bestMRR:best.raw})}
  add(BASE,{kind:"baseline"});while(seen.size<POP)add(fresh(init),{kind:"initial"});
  while(seen.size<BUDGET){
   if(method==="random"){add(fresh(r),{kind:"random"});continue}
   const top=sorted().slice(0,4);let child,event;
   for(let j=0;j<128;j++){const a=top[r(top.length)].w,b=top[r(top.length)].w,mask=Array.from({length:5},()=>r(2)),cross=a.map((x,i)=>mask[i]?x:b[i]),w=[...cross],k=r(w.length);w[k]=(w[k]+1+r(15))%16;if(w.some(Boolean)&&!seen.has(key(w))){child=w;event={kind:"offspring",parents:[a,b],mask,mutation:{gene:k,from:cross[k],to:w[k]}};break}}
   add(child||fresh(r),event||{kind:"diversity fallback"});
  }
  if(trace.length!==BUDGET)throw Error("Budget mismatch");
  return {...sorted()[0],trace};
 }
 const dev=[],frozen=[];
 for(let i=0;i<gs.length;i++){
  const test=gs[i],testIds=new Set(test.map(c=>c.id)),train=old.filter(c=>!testIds.has(c.id));
  for(const c of test)if(train.some(d=>[...c.refs].some(x=>d.refs.has(x))))throw Error("Citation leakage");
  for(const seed of SEEDS)for(const [name,method,lambda,balanced] of CONFIGS){
   const a=search(train,seed+i,method,lambda,balanced),rr=ranks(a.w);
   dev.push({fold:i,seed,name,weights:a.w,first:a.trace[POP-1].bestMRR,last:a.raw,trainBaseline:mean(train.map(c=>1/trainBase[idx.get(c.id)])),test:test.map(c=>({id:c.id,r:rr[idx.get(c.id)]}))});
  }
 }
 // Select every genome using ONLY the 15 original training cases. The next 60
 // cases are excluded from fitness. All configurations are evaluated, not selected by test score.
 for(const seed of SEEDS)for(const [name,method,lambda,balanced] of CONFIGS){
  const a=search(old,seed,method,lambda,balanced);
  frozen.push({seed,name,weights:a.w,trainingMRR:a.raw,test:next.map(c=>({id:c.id,r:rankFast(c,a.w)})),trace:a.trace});
 }
 const unseenIds=new Set(unseen.map(c=>c.id));
 function aggregate(recs,filter=()=>true){
  const result={};for(const [name] of CONFIGS){const rr=recs.filter(r=>r.name===name),perSeed=SEEDS.map(s=>metric(rr.filter(r=>r.seed===s).flatMap(r=>r.test.filter(filter).map(x=>x.r))));result[name]={...metric(rr.flatMap(r=>r.test.filter(filter).map(x=>x.r))),perSeed}}return result;
 }
 const oldSummary=aggregate(dev);
 for(const [name] of CONFIGS){const x=dev.filter(r=>r.name===name);oldSummary[name].trainingGain=mean(x.map(r=>r.last-r.trainBaseline));oldSummary[name].meanFirst=mean(x.map(r=>r.first));oldSummary[name].meanLast=mean(x.map(r=>r.last))}
 function summarize(cs){return {bm25:metric(cs.map(c=>rankFast(c,BASE))),equal:metric(cs.map(c=>rankFast(c,EQUAL)))}}
 const newAll=cases.filter(c=>!oldIds.has(c.id));
 return {schema:"zebra-retrieval-followup/v1",seeds:SEEDS,budget:BUDGET,rankChecks:checks,uniqueWeights:cache.size,modelCalls:0,
 scope:"Archive citation proxy; not answer accuracy or human-verified relevance. Ten seeds reuse the same examples, not ten independent datasets. New archive-order cases were excluded from selection of weights, but are not a blind external benchmark. Incomplete captures supply titles/URLs only. Unseen = no extracted citation family overlaps with the original 40 cases.",
 counts:{old:data.cases.length,oldEligible:old.length,oldGroups:gs.map(g=>g.length),additional:additional.length,newCited:newAll.filter(c=>c.refs.size).length,newEligible:next.length,newNoCitation:newAll.filter(c=>!c.refs.size).length,newNoCatalogMatch:newAll.filter(c=>c.refs.size&&!c.positive.length).length,newUnseenCitation:unseen.length,allEligible:eligible.length},
 oldCV:{...summarize(old),methods:oldSummary},newFrozen:{...summarize(next),methods:aggregate(frozen)},newUnseen:{...summarize(unseen),methods:aggregate(frozen,x=>unseenIds.has(x.id))},
 newCases:next.map(c=>({id:c.id,title:c.title,unseenCitation:unseenIds.has(c.id),targets:c.positive.map(j=>data.docs[j].key),bm25:rankFast(c,BASE),equal:rankFast(c,EQUAL),meanEvolutionRank:mean(frozen.filter(r=>r.name==="evolution").map(r=>r.test.find(x=>x.id===c.id).r))})),
 devRecords:dev,freshRecords:frozen};
}
module.exports={run};

// Frozen sample: first 60 distinct matching titles after excluding original 40, in archive index order. Same archive and pinned commit as pilot.data.source. Link families extracted from saved HTML; incomplete or malformed references retained, only exact catalog matches score.
const ADDITIONAL=[
  {
    "id": "95550e62b9383365f366f75c",
    "title": "Lastest version of EMDK SDK depedency",
    "question_refs": [
      "emdk-for-android/guide/setup",
      "emdk-for-android/guide/about"
    ],
    "reply_refs": []
  },
  {
    "id": "1ba8fdc632a4cd67aa785eb8",
    "title": "EMDK Support for USB and BT",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "fb631f529e83b11133bdc8e9",
    "title": "TC78 + EMDK Strange behavior after reboot",
    "question_refs": [],
    "reply_refs": [
      "emdk-for-android/api/reference/com/symbol/emdk/emdkmanager",
      "emdk-for-android/api/reference/com/symbol/emdk/emdkresults.status_code"
    ]
  },
  {
    "id": "75c10ff9295922189744468a",
    "title": "EMDK For Xamarin support for .NET 10",
    "question_refs": [],
    "reply_refs": [
      "emdk-for-xamarin/guide/about"
    ]
  },
  {
    "id": "9fa0de375cfea1dc5b2722c3",
    "title": "Enterprise Browser - Kiosk - Disable Gesture",
    "question_refs": [],
    "reply_refs": [
      "enterprise-browser/guide/configreference"
    ]
  },
  {
    "id": "a41c66ffe8ab8468e6761799",
    "title": "EMDK Crashing On MC18",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "6245e53e1862957535282f00",
    "title": "Not able to update app via EMDK on Android 11 and newer",
    "question_refs": [
      "emdk-for-android/tutorial/tutmxappmanager",
      "emdk-for-android/guide/setup"
    ],
    "reply_refs": []
  },
  {
    "id": "e7d3b355d9db1873ed0907ab",
    "title": "EMDK for MAUI",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "fe75fda1d9e4c9460b45910a",
    "title": "Exception in enabling Scanner using EMDK Manager",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "fc9b59c6de7c111c7893459f",
    "title": "Zebra TC75X EMDK vs DataWedge scan on view pager ?",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "cae4566e2bd9b237b14c458e",
    "title": "RS6100 EMDK support",
    "question_refs": [
      "emdk-for-android/guide/about",
      "emdk-for-android/api/reference/com/symbol/emdk/barcode/barcodemanager.deviceidentifier"
    ],
    "reply_refs": []
  },
  {
    "id": "80e14840eb3253df07b56246",
    "title": "Android Datawedge: Enable barcode Datawedge Command takes 2 seconds",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/programmers-guides/dw-programming",
      "datawedge/guide/api/scannerinputplugin"
    ]
  },
  {
    "id": "9054cbdabc67cbbe7effe737",
    "title": "Failing testing a Zebra MC3300x Android 11, DataWedge 11.4.122",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "5dac190f0d65dcdc35057857",
    "title": "EMDK Android ... INSTALL_FAILED_MISSING_SHARED_LIBRARY",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "6452eeabfe33b08090e4b914",
    "title": "MC3300x rfid stopped working with updated DataWedge",
    "question_refs": [
      "datawedge/guide/api/setconfig"
    ],
    "reply_refs": [
      "datawedge/guide/api/setconfig"
    ]
  },
  {
    "id": "e206c340163255850a6626e7",
    "title": "Receive RFID RSSI values from DataWedge scans",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/input/rfid"
    ]
  },
  {
    "id": "918c1291f966a0db866f4ff5",
    "title": "Datawedge pluign for Ionic/Angular with Capacitor",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "7b84d05847fc4199d6e8d306",
    "title": "Datawedge Decorparameter not set after intent",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/api/resultinfo"
    ]
  },
  {
    "id": "d1d55f3dab01425ec32ac658",
    "title": "EMDK with RFID?",
    "question_refs": [],
    "reply_refs": [
      "dcs/rfid/xamarin/2-0-2-94/guide/about",
      "dcs/rfid/xamarin/2-0-2-94/samples/hellorfid"
    ]
  },
  {
    "id": "5e1d3e9424766b4351316440",
    "title": "Zebra Datawedge – Improve data capture performance",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/api/setconfig"
    ]
  },
  {
    "id": "3afc5aa56d27113fc134871d",
    "title": "DataWedge – Speed Up profile updating",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/api/switchtoprofile"
    ]
  },
  {
    "id": "eb3acad4d9b085949dadaee7",
    "title": "DataWedge control when fast Pause/Resume with the power button,",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/api/scannerinputplugin",
      "datawedge/guide/api/scannerinputplugi"
    ]
  },
  {
    "id": "a43ae93e613fe20620031bd8",
    "title": "Enterprise Browser on CC600 fails to enable scanner",
    "question_refs": [],
    "reply_refs": [
      "enterprise-browser/guide/setup"
    ]
  },
  {
    "id": "3764dfc54de5c26fcb73f9a2",
    "title": "Zebra Datawedge Stops receiving scans",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "6ea022f4cae57e1556012f48",
    "title": "DataWedge API",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/input/rfid"
    ]
  },
  {
    "id": "ff1aa3b32be3745886aeda7e",
    "title": "java.lang.AbstractMethodError: abstract method \"void com.symbol.emdk.EMDKManager$EMDKListener.onOpened(com.symbol.emdk.EMDKManager)\"",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "fcff18c0cef4a6e291dfe142",
    "title": "Can't deploy templates on datawedge",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/templatebuilder"
    ]
  },
  {
    "id": "86f1b70d97403be24c7c6e33",
    "title": "EMDK for Xamarin Profile Manager Visual Studio 2022",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "f0b8009d0a16071b6640868b",
    "title": "Need some assistance with using StageNow to set some Android 11 settings for the cc600",
    "question_refs": [],
    "reply_refs": [
      "mx",
      "stagenow/csp/ui",
      "rxlogger/guide/about",
      "stagenow/csp/cert",
      "mx/accessmgr",
      "mx/settingsmgr",
      "mx/appmgr",
      "mx/uimgr",
      "ehs/guide/about"
    ]
  },
  {
    "id": "139d0e3c668e81a3a41c211b",
    "title": "Using StageNow FileMgr to copy/transfer from a Device to a Computer?",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "c0f05ec22790bf7c8a0ddcd3",
    "title": "StageNow certificate import requires local admin privileges",
    "question_refs": [],
    "reply_refs": [
      "stagenow/trustedstaging",
      "stagenow/stagingprofiles"
    ]
  },
  {
    "id": "b26f38a19adcb4c54607f5cb",
    "title": "Datawedge (Input from another app)",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/gettingstarted"
    ]
  },
  {
    "id": "0e3c560e00ae21bea1f6209b",
    "title": "Enterprise Browser 1.8 Windows Mobile and ViewPort question",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "b8f2d1ecb69400a36fc74fee",
    "title": "Allowing app on TC20 to use DataWedge scanner",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "63d63a9efdaee2495caaf714",
    "title": "DataWedge only reporting every 3rd scan???",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "b6b5f2b196a70c8333de89c3",
    "title": "Immersive mode via StageNow",
    "question_refs": [],
    "reply_refs": [
      "stagenow/csp/ui"
    ]
  },
  {
    "id": "2d9ce9478d03e718ea837814",
    "title": "Plugin EMDK profile manager is empty",
    "question_refs": [],
    "reply_refs": [
      "emdk-for-android/guide/setup"
    ]
  },
  {
    "id": "913849faf4c6a659402fb786",
    "title": "StageNow - Error \"Application error found. Please contact administrator\"",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "c6d636aa3f4fa75e38479923",
    "title": "How to detect EMDK barcode manager scanner beamtime timeouts in the android application?",
    "question_refs": [],
    "reply_refs": [
      "emdk-for-xamarin/api/barcode/scanner_istatuslistener",
      "emdk-for-xamarin/api/barcode/scanner_",
      "emdk-for-android/guide/scanner",
      "emdk-for-android/api/reference/com/symbol/emdk/barcode/scannerconfig.readerparams.readerspecific.laserspecific.html",
      "emdk-for-android/api/reference/com/symbo"
    ]
  },
  {
    "id": "83fe844eb250706c61381c25",
    "title": "identify enterprise browser via Javascript",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "a5718e2dcae9e8ec31c5d0fd",
    "title": "DataWedge UDI output on the Zebra TC52-HC",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/input/barcode"
    ]
  },
  {
    "id": "ac1246655513d961cb683cae",
    "title": "Flutter and Datawedge",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "1f9c41791733648d82eb90ab",
    "title": "EMDK for Android No longer downloadable JCentre has closed",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "8fcbb483dca08f3c3ac2a6aa",
    "title": "Datawedge app hasn't InstantReporting property",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "971bc86e272bbe035f2ad94d",
    "title": "Issue reading barcode content in EMDK Xamarin",
    "question_refs": [],
    "reply_refs": [
      "emdk-for-android/api/reference/com/symbol/emdk/barcode/scannerconfig.characterset.html",
      "emdk-for-android/api/reference/com/symbo"
    ]
  },
  {
    "id": "fb7d8c458e5e8ad48e7c3fe6",
    "title": "Android EMDK Stripping Leading 0 on EAN13 Barcodes",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/process/adf"
    ]
  },
  {
    "id": "049e9d0ffc2e4a1d91c7c23a",
    "title": "Caching in Enterprise Browser on TC70x",
    "question_refs": [],
    "reply_refs": [
      "enterprise-browser/guide/configreference"
    ]
  },
  {
    "id": "84c6e09510cdc11cb5f102e0",
    "title": "DataWedge profiles creating",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/createprofile"
    ]
  },
  {
    "id": "8c9c18c0c7a70dd1b7d4f8c8",
    "title": "EMDK Barcode Scanning lifecycle events for Xamarin.Android",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "d2536b54785e6fa76f756e97",
    "title": "Open Android App from with Enterprise Browser",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "4c07d6db4b56b976699854bc",
    "title": "DataWedge \"Single Fire\" Mode (feature request)",
    "question_refs": [],
    "reply_refs": [
      "datawedge/guide/api/softscantrigger"
    ]
  },
  {
    "id": "1eb80b1604006609f531f7fc",
    "title": "Enterprise browser - apps in tabs not responsive",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "d63b3f00f6ed0363167ebb9a",
    "title": "NativeScript Plugin for Zebra Barcode Scanning using EMDK APIs",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "5acda761b2c53c7fde9372b7",
    "title": "Datawedge Updates",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "89377fa2869e7f7ff472418f",
    "title": "DataWedge Broadcast Intents are not being delivered",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "b157db1058bf9e35afe46773",
    "title": "Installing multiple apps using the Barcode Scanner using EMDK",
    "question_refs": [
      "emdk-for-android/guide/programming_practices",
      "emdk-for-android/guide/programming_practi"
    ],
    "reply_refs": []
  },
  {
    "id": "d857086f0cee0e9942e939b7",
    "title": "Migrating from EMDK to Datawedge",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "c41724fb988be883a981904d",
    "title": "Enterprise Browser Link Broken",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "61a2337f5ccd17e23c95218a",
    "title": "EMDK on Workabout Pro4 supports RDIF?",
    "question_refs": [],
    "reply_refs": []
  },
  {
    "id": "d23f612d207eb477eb3e97f4",
    "title": "DataWedge - Trigger good / bad read sound",
    "question_refs": [],
    "reply_refs": []
  }
];
module.exports.additional=ADDITIONAL;
if(require.main===module)console.log(JSON.stringify(run(require('./evolution-retrieval-pilot.cjs'),ADDITIONAL),null,2));
// Isolated JS run receipt (not Node CLI or CI):
// {"counts":{"old":40,"oldEligible":15,"oldGroups":[1,1,7,1,1,1,1,1,1],"additional":60,"newCited":30,"newEligible":17,"newNoCitation":30,"newNoCatalogMatch":13,"newUnseenCitation":8,"allEligible":32},"oldCV":{"bm25":{"mrr":0.3153176197731568,"hit5":0.3333333333333333},"equal":{"mrr":0.35545592697588047,"hit5":0.4666666666666667},"methods":{"random":{"mrr":0.2912110018614942,"hit5":0.4,"trainingGain":0.07743669220220803,"meanFirst":0.3693602827443501,"meanLast":0.3986211698249947,"beatsBM25":4},"evolution":{"mrr":0.3017130014500603,"hit5":0.4066666666666667,"trainingGain":0.07983157939950561,"meanFirst":0.3693602827443501,"meanLast":0.4010160570222922,"beatsBM25":2},"random_anchor":{"mrr":0.272678842049032,"hit5":0.35333333333333333,"trainingGain":0.05905558326462446,"meanFirst":0.33596387357393814,"meanLast":0.3802400608874113,"beatsBM25":1},"evolution_anchor":{"mrr":0.2914605810233354,"hit5":0.38,"trainingGain":0.039220427407271566,"meanFirst":0.33596387357393814,"meanLast":0.3604049050300585,"beatsBM25":4},"random_group":{"mrr":0.29430435682636624,"hit5":0.4,"trainingGain":0.0772917229371814,"meanFirst":0.3692936785938832,"meanLast":0.398476200559968,"beatsBM25":4},"evolution_group":{"mrr":0.28751469888398173,"hit5":0.4,"trainingGain":0.08007542694594762,"meanFirst":0.3692936785938832,"meanLast":0.4012599045687343,"beatsBM25":1}}},"newFrozen":{"bm25":{"mrr":0.17697494950852588,"hit5":0.29411764705882354},"equal":{"mrr":0.2805110301053076,"hit5":0.35294117647058826},"methods":{"random":{"mrr":0.2755600481230285,"hit5":0.35294117647058826,"beatsBM25":10},"evolution":{"mrr":0.2759804905104036,"hit5":0.35294117647058826,"beatsBM25":10},"random_anchor":{"mrr":0.21691228593482592,"hit5":0.3176470588235294,"beatsBM25":4},"evolution_anchor":{"mrr":0.17697494950852583,"hit5":0.29411764705882354,"beatsBM25":0},"random_group":{"mrr":0.2755792005113983,"hit5":0.35294117647058826,"beatsBM25":10},"evolution_group":{"mrr":0.27620168978305576,"hit5":0.35294117647058826,"beatsBM25":10}}},"newUnseen":{"bm25":{"mrr":0.17883868764563657,"hit5":0.375},"equal":{"mrr":0.17612847222222222,"hit5":0.25},"methods":{"random":{"mrr":0.17094874651684208,"hit5":0.25,"beatsBM25":0},"evolution":{"mrr":0.16732352181405127,"hit5":0.25,"beatsBM25":0},"random_anchor":{"mrr":0.17476046614120208,"hit5":0.325,"beatsBM25":0},"evolution_anchor":{"mrr":0.1788386876456365,"hit5":0.375,"beatsBM25":0},"random_group":{"mrr":0.17085298346492986,"hit5":0.25,"beatsBM25":0},"evolution_group":{"mrr":0.16765354514290193,"hit5":0.25,"beatsBM25":0}}},"newCases":[{"id":"95550e62b9383365f366f75c","title":"Lastest version of EMDK SDK depedency","unseenCitation":false,"targets":["emdk-for-android/guide/about","emdk-for-android/guide/setup"],"bm25":16,"equal":1,"meanEvolutionRank":1},{"id":"75c10ff9295922189744468a","title":"EMDK For Xamarin support for .NET 10","unseenCitation":false,"targets":["emdk-for-xamarin/guide/about"],"bm25":1,"equal":1,"meanEvolutionRank":1},{"id":"6245e53e1862957535282f00","title":"Not able to update app via EMDK on Android 11 and newer","unseenCitation":false,"targets":["emdk-for-android/guide/setup"],"bm25":9,"equal":5,"meanEvolutionRank":5},{"id":"cae4566e2bd9b237b14c458e","title":"RS6100 EMDK support","unseenCitation":true,"targets":["emdk-for-android/guide/about"],"bm25":3,"equal":3,"meanEvolutionRank":3},{"id":"80e14840eb3253df07b56246","title":"Android Datawedge: Enable barcode Datawedge Command takes 2 seconds","unseenCitation":true,"targets":["datawedge/guide/api/scannerinputplugin","datawedge/guide/programmers-guides/dw-programming"],"bm25":14,"equal":10,"meanEvolutionRank":13},{"id":"6452eeabfe33b08090e4b914","title":"MC3300x rfid stopped working with updated DataWedge","unseenCitation":false,"targets":["datawedge/guide/api/setconfig"],"bm25":31,"equal":19,"meanEvolutionRank":20.1},{"id":"7b84d05847fc4199d6e8d306","title":"Datawedge Decorparameter not set after intent","unseenCitation":true,"targets":["datawedge/guide/api/resultinfo"],"bm25":7,"equal":6,"meanEvolutionRank":6},{"id":"d1d55f3dab01425ec32ac658","title":"EMDK with RFID?","unseenCitation":true,"targets":["dcs/rfid/xamarin/2-0-2-94/guide/about"],"bm25":3,"equal":8,"meanEvolutionRank":19.9},{"id":"5e1d3e9424766b4351316440","title":"Zebra Datawedge – Improve data capture performance","unseenCitation":false,"targets":["datawedge/guide/api/setconfig"],"bm25":36,"equal":30,"meanEvolutionRank":31.3},{"id":"3afc5aa56d27113fc134871d","title":"DataWedge – Speed Up profile updating","unseenCitation":false,"targets":["datawedge/guide/api/switchtoprofile"],"bm25":5,"equal":1,"meanEvolutionRank":1},{"id":"eb3acad4d9b085949dadaee7","title":"DataWedge control when fast Pause/Resume with the power button,","unseenCitation":true,"targets":["datawedge/guide/api/scannerinputplugin"],"bm25":45,"equal":36,"meanEvolutionRank":37.3},{"id":"f0b8009d0a16071b6640868b","title":"Need some assistance with using StageNow to set some Android 11 settings for the cc600","unseenCitation":false,"targets":["ehs/guide/about","mx/accessmgr","mx/appmgr","mx/settingsmgr","mx/uimgr","rxlogger/guide/about"],"bm25":10,"equal":62,"meanEvolutionRank":62},{"id":"c0f05ec22790bf7c8a0ddcd3","title":"StageNow certificate import requires local admin privileges","unseenCitation":true,"targets":["stagenow/stagingprofiles"],"bm25":318,"equal":8,"meanEvolutionRank":8},{"id":"b26f38a19adcb4c54607f5cb","title":"Datawedge (Input from another app)","unseenCitation":true,"targets":["datawedge/guide/gettingstarted"],"bm25":41,"equal":32,"meanEvolutionRank":34.6},{"id":"2d9ce9478d03e718ea837814","title":"Plugin EMDK profile manager is empty","unseenCitation":false,"targets":["emdk-for-android/guide/setup"],"bm25":42,"equal":32,"meanEvolutionRank":32.9},{"id":"84c6e09510cdc11cb5f102e0","title":"DataWedge profiles creating","unseenCitation":true,"targets":["datawedge/guide/createprofile"],"bm25":2,"equal":2,"meanEvolutionRank":2},{"id":"4c07d6db4b56b976699854bc","title":"DataWedge \"Single Fire\" Mode (feature request)","unseenCitation":false,"targets":["datawedge/guide/api/softscantrigger"],"bm25":49,"equal":38,"meanEvolutionRank":40.3}],"uniqueWeights":15214,"rankChecks":128,"modelCalls":0}
