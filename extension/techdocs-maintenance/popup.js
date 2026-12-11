import {captureActive,checkSource,readActiveBrowserTab,readActiveTab} from './capture.js';
import {findTeamCase} from './team-case.js';
import './shared/guidance-team-bridge.js';

const el=id=>document.getElementById(id);
const permit=el('public'), capture=el('capture'), save=el('save'), status=el('status');
let selected=null, packet=null, assistant=null;
const closeAssistant=()=>{
  assistant?.destroy();
  assistant=null;
  el('assistant-panel').replaceChildren();
};
const reset=()=>{packet=null;save.disabled=true;el('preview').hidden=true;el('blocks').replaceChildren();};
async function init() {
  try{
    const tab=await readActiveBrowserTab(chrome);
    const pilot=findTeamCase(tab.url,globalThis.ZebraTeamVisual);
    if(pilot){
      const {record,official,guide}=pilot;
      el('case-question').textContent=record.question;
      el('case-versions').textContent='Developer reported DataWedge '+record.reported_version+'. Reader edition: '+record.reader_document_edition+'.';
      el('case-report').href=record.archive_url;
      el('case-official').href=official;
      el('case-reader').href=record.reader_url;
      el('case-guide').href=guide;
      el('team-case').hidden=false;
      if(pilot.readOnly){
        el('target').textContent=record.reader_url;
        el('capture-panel').hidden=true;
        return;
      }
    }
    selected={tabId:tab.id,source:checkSource(tab.url)};
    el('target').textContent=selected.source.url;
    permit.disabled=false;
    if(selected.source.kind==='techdocs')el('assistant').hidden=false;
    if(selected.source.url==='https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/')
      el('narration').hidden=false;
  }catch(e){
    selected=null;
    el('target').textContent='Unsupported active tab.';
    status.textContent=e.message;
  }
}
permit.addEventListener('change',()=>{
  capture.disabled=!permit.checked;
  el('open-assistant').disabled=!permit.checked;
  if(!permit.checked)closeAssistant();
  if(!permit.checked)reset();
});
capture.addEventListener('click',async()=>{
  if(!selected||!permit.checked||capture.disabled)return;
  reset();capture.disabled=true;permit.disabled=true;
  status.textContent='Reading the authorized public article…';
  try{
    const result=await captureActive(chrome,selected);
    if(result.source_url!==selected.source.url)throw new Error('The active page changed. Reopen the extension.');
    packet=result;
    const items=packet.blocks.map(b=>{
      const item=document.createElement('li');
      const label=document.createElement('strong');
      label.textContent=b.kind.replaceAll('_',' ')+': ';
      item.append(label,document.createTextNode(b.text));
      return item;
    });
    el('blocks').replaceChildren(...items);
    el('preview').hidden=false;el('preview').open=true;save.disabled=false;
    status.textContent=packet.truncated
      ? 'Only part of the article was captured (size limit). Inspect before saving.'
      : `Captured ${items.length} text blocks. Inspect before saving.`;
  }catch(e){
    status.textContent='Capture stopped. Use a supported public article in the same tab and try again.';
    reset();
  }finally{permit.disabled=false;capture.disabled=!permit.checked;}
});
save.addEventListener('click',()=>{
  if(!packet||!permit.checked)return;
  const blob=new Blob([JSON.stringify(packet,null,2)+'\n'],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const download=document.createElement('a');
  download.href=url;download.download='zebra-doc-capture-'+packet.source_kind+'-'+packet.captured_at.slice(0,10)+'.json';
  document.body.append(download);
  download.click();download.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  status.textContent='Requested a local download. Check the browser’s downloads to confirm.';
});
const openAssistant=el('open-assistant');
openAssistant.addEventListener('click',async()=>{
  if(!selected||!permit.checked)return;
  openAssistant.disabled=true;
  permit.disabled=true;
  const status=el('assistant-status'), panel=el('assistant-panel');
  status.textContent='Checking this article…';
  try{
    const {mountAssistant}=await import('./assistant-ui.js');
    const article=await captureActive(chrome,selected);
    closeAssistant();
    assistant=mountAssistant(panel,article,async()=>{
      if(!permit.checked)throw Error('Confirm the article is public before continuing.');
      const current=await readActiveTab(chrome);
      if(current.tabId!==selected.tabId||current.source.url!==selected.source.url)
        throw Error('The active page changed. Reopen the extension.');
    });
    status.textContent='';
  }catch(error){
    status.textContent=error instanceof TypeError
      ?'Build and load the packaged extension to use the assistant.'
      :error.message;
  }finally{
    openAssistant.disabled=false;
    permit.disabled=false;
  }
});
init();
