"use strict";
/* Real Chromium smoke test for the unpacked extension's loopback request.
 * No public-source or model network call is allowed; the server is local and
 * inference is deliberately disabled. This verifies the actual browser
 * extension origin, not just Node's HTTP handling of an OPTIONS request.
 */
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const {spawn,spawnSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const server=require("../../../campus_review_server.cjs");
const browser=process.env.BROWSER_EXECUTABLE||"google-chrome";
const root=path.resolve(__dirname,"../../..");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function extensionIdFromPublicKey(publicKey){
 const digest=crypto.createHash("sha256").update(publicKey).digest();
 return [...digest.subarray(0,16)].map(byte=>String.fromCharCode(97+(byte>>4),97+(byte&15))).join("");
}
async function until(fn,timeout=15000){
 const end=Date.now()+timeout;
 while(Date.now()<end){const value=await fn();if(value)return value;await sleep(100)}
 throw Error("Timed out waiting for Chromium extension smoke state");
}
function connect(url){
 return new Promise((resolve,reject)=>{
  const ws=new WebSocket(url),pending=new Map();let next=0,closed=false;
  const fail=error=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(error)}pending.clear()};
  ws.addEventListener("error",()=>{const error=Error("Chromium CDP connection failed");fail(error);reject(error)});
  ws.addEventListener("close",()=>{closed=true;fail(Error("Chromium CDP disconnected"))});
  ws.addEventListener("message",event=>{
   const message=JSON.parse(event.data),entry=pending.get(message.id);if(!entry)return;
   pending.delete(message.id);clearTimeout(entry.timer);
   message.error?entry.reject(Error(message.error.message)):entry.resolve(message.result);
  });
  ws.addEventListener("open",()=>resolve({
   close:()=>{if(!closed)ws.close()},
   send(method,params={}){
    return new Promise((resolve,reject)=>{
     const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error("CDP timeout: "+method))},15000);
     pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
    });
   }
  }),{once:true});
 });
}
async function main(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"zebra-extension-browser-"));
 const extensionDir=path.join(temp,"unpacked-extension"),profile=path.join(temp,"chrome-profile");
 let app=null,child=null,cdp=null,stderr="",preflights=0,posts=0,observedOrigin="";
 try{
  const build=spawnSync(process.execPath,[path.join(__dirname,"../build-assistant.mjs"),extensionDir],{cwd:root,encoding:"utf8",timeout:15000});
  if(build.error)throw build.error;
  assert.equal(build.status,0,build.stderr||build.stdout);
  const {publicKey}=crypto.generateKeyPairSync("rsa",{
   modulusLength:2048,
   publicKeyEncoding:{type:"spki",format:"der"},
   privateKeyEncoding:{type:"pkcs8",format:"pem"}
  });
  const manifestPath=path.join(extensionDir,"manifest.json");
  const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
  manifest.key=publicKey.toString("base64");
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
  const expectedId=extensionIdFromPublicKey(publicKey);
  const token="browser-smoke-"+crypto.randomBytes(12).toString("hex");
  child=spawn("xvfb-run",[
   "-a",browser,"--no-sandbox","--disable-dev-shm-usage","--disable-background-networking",
   "--disable-default-apps","--no-first-run","--no-default-browser-check","--disable-gpu",
   "--remote-debugging-port=0","--user-data-dir="+profile,
   "--disable-extensions-except="+extensionDir,"--load-extension="+extensionDir,
   "about:blank"
  ],{stdio:["ignore","ignore","pipe"],detached:process.platform!=="win32"});
  child.stderr.on("data",chunk=>{stderr=(stderr+chunk.toString()).slice(-3000)});
  let launchError;child.once("error",error=>launchError=error);
  const port=await until(()=>{
   if(launchError)throw launchError;
   if(child.exitCode!==null)throw Error("Chromium exited before loading extension: "+stderr);
   try{return Number(fs.readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").split("\n")[0])}catch{return 0}
  });
  const targets=await until(async()=>{
   const response=await fetch("http://127.0.0.1:"+port+"/json/list");
   if(!response.ok)return null;
   const list=await response.json();
   return list.find(target=>target.type==="page")||null;
  });
  cdp=await connect(targets.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  const evaluate=async expression=>{
   const result=await cdp.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true,userGesture:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
   return result.result?.value;
  };
  await cdp.send("Page.navigate",{url:"chrome://extensions/"});
  await until(async()=>await evaluate("document.readyState==='complete'"));
  const allCards=await until(async()=>evaluate("(()=>{const found=[];const walk=root=>{for(const el of root.querySelectorAll('*')){if(el.tagName.toLowerCase()==='extensions-item'){const shadow=el.shadowRoot;found.push({id:el.getAttribute('id'),name:el.getAttribute('name'),text:(shadow?.textContent||el.textContent||'').slice(0,1200)})}if(el.shadowRoot)walk(el.shadowRoot)}};walk(document);return found})()")).catch(async error=>{
   const details=await evaluate("({url:location.href,title:document.title,body:document.body?.innerText?.slice(0,2000)})").catch(()=>null);
   throw Error(error.message+"; chrome://extensions details: "+JSON.stringify(details)+"; stderr: "+stderr);
  });
  const extensionCards=allCards.filter(card=>card.id===expectedId||/Zebra TechDocs Evidence Capture/i.test(card.name||"")||/Zebra TechDocs Evidence Capture/i.test(card.text||""));
  const extensionsPage=await evaluate("({body:document.body?.innerText?.slice(0,4000),manager:!!document.querySelector('extensions-manager'),tags:[...document.querySelectorAll('*')].map(x=>x.tagName.toLowerCase()).filter(x=>x.startsWith('extensions-')).slice(0,40)})");
  assert.ok(extensionCards.length===1,"Expected one Zebra extension card. Expected ID: "+expectedId+"; all cards: "+JSON.stringify(allCards)+"; page: "+JSON.stringify(extensionsPage)+"; stderr: "+stderr);
  const actualId=extensionCards[0].id;
  assert.match(actualId,/^[a-p]{32}$/,"Could not read the installed Chrome extension ID");
  const extensionOrigin="chrome-extension://"+actualId;
  const cfg=server.configure({
   ZEBRA_MODEL_MODE:"off",
   ZEBRA_REVIEW_EXTENSION_ID:actualId,
   ZEBRA_REVIEW_PORT:"3000",
   AI_REVIEW_ACCESS_TOKEN:token
  });
  app=server.buildServer(cfg,async()=>{throw Error("Unexpected upstream request in browser smoke test")});
  app.on("request",req=>{
   if(!String(req.url||"").startsWith("/api/answer-guidance"))return;
   if(req.method==="OPTIONS")preflights++;
   if(req.method==="POST"){posts++;observedOrigin=String(req.headers.origin||"")}
  });
  await new Promise((resolve,reject)=>{
   app.once("error",reject);app.listen(3000,"127.0.0.1",resolve);
  });
  await cdp.send("Page.navigate",{url:extensionOrigin+"/popup.html"});
  await until(async()=>await evaluate("document.readyState==='complete'&&!!chrome.runtime"));
  assert.equal(await evaluate("chrome.runtime.id"),actualId,"Popup runtime ID differs from extensions page ID");
  const payload={
   action:"guided",
   question:"What does the DataWedge Soft Scan Trigger API document?",
   context:"",
   public_only:true,
   product:"datawedge",
   version:"6.8",
   source_urls:["https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/"],
   version_context:{kind:"runtime",reported_installed_version:"6.8.12"},
   source_applicability_reviewed:true
  };
  const expression="(async()=>{try{const response=await fetch('http://127.0.0.1:3000/api/answer-guidance',{method:'POST',headers:{'Content-Type':'application/json','X-Review-Access':"+JSON.stringify(token)+"},body:"+JSON.stringify(JSON.stringify(payload))+"});return {ok:true,status:response.status,body:await response.json()}}catch(error){return {ok:false,error:String(error)}}})()";
  const result=await evaluate(expression);
  assert.equal(result.ok,true,"Chrome extension fetch failed (CORS/PNA/local permission): "+result.error);
  assert.equal(result.status,422,"The paired local server did not return its expected inference-disabled response");
  assert.equal(result.body.model_calls_confirmed,false);
  assert.match(result.body.error,/Model inference is disabled by administrator/);
  await until(()=>posts===1);
  assert.equal(observedOrigin,extensionOrigin,"Server did not receive the exact chrome-extension origin");
  assert.ok(preflights<=1,"Unexpected duplicate CORS preflight count");
  console.log("PASS real Chromium unpacked extension request: paired origin, loopback auth and JSON response; OPTIONS preflights observed: "+preflights);
 }finally{
  cdp?.close();
  if(child?.pid){
   const closed=child.exitCode!==null||child.signalCode!==null?Promise.resolve():new Promise(resolve=>child.once("close",resolve));
   try{if(process.platform==="win32")child.kill("SIGTERM");else process.kill(-child.pid,"SIGTERM")}catch(e){if(e.code!=="ESRCH")throw e}
   await Promise.race([closed,sleep(1500)]);
   try{if(process.platform==="win32")child.kill("SIGKILL");else process.kill(-child.pid,"SIGKILL")}catch(e){if(e.code!=="ESRCH")throw e}
   await Promise.race([closed,sleep(1000)]);
  }
  if(app?.listening)await new Promise(resolve=>app.close(resolve));
  await fs.promises.rm(temp,{recursive:true,force:true,maxRetries:15,retryDelay:150}).catch(error=>console.warn("Temporary browser profile cleanup:",error.code));
 }
}
main().catch(error=>{console.error(error.stack||error);process.exitCode=1});
