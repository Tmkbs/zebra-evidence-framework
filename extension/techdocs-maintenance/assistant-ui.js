import './shared/answer-strategies.js';
import './shared/guidance-planner.js';
import './shared/guidance-intake.js';
import './shared/techdocs-widget.js';
import {articleScope,createAsk} from './assistant-adapter.js';

export function mountAssistant(panel, article, assertActive){
  const {ZebraGuidance:planner,ZebraIntake:intake,TechDocsWidget:widget}=globalThis;
  const scope=articleScope(article,planner);
  const doc=panel.ownerDocument;
  const fields=doc.createElement('fieldset');
  const legend=doc.createElement('legend');
  legend.textContent='Question context';
  fields.append(legend);
  const field=(text,input)=>{
    const label=doc.createElement('label');
    label.append(text,' ',input);
    fields.append(label);
    return label;
  };

  const kind=doc.createElement('select');
  for(const [value,text] of [['unknown','About the article'],['runtime','About a device in use'],['planning','About a planned setup']]){
    const option=doc.createElement('option');
    option.value=value;
    option.textContent=text;
    kind.append(option);
  }
  field('Question type',kind);
  const installed=doc.createElement('input');
  installed.maxLength=64;
  const installedLabel=field('Reported installed version or build',installed);
  const target=doc.createElement('input');
  target.maxLength=400;
  const targetLabel=field('Target devices and software',target);
  const applies=doc.createElement('input');
  applies.type='checkbox';
  const appliesLabel=field('This TechDocs edition applies to my setup',applies);
  const reviewCode=doc.createElement('input');
  reviewCode.type='password';
  reviewCode.autocomplete='off';
  field('Local review access code (online only)',reviewCode);
  const update=()=>{
    installedLabel.hidden=kind.value!=='runtime';
    targetLabel.hidden=kind.value!=='planning';
    appliesLabel.hidden=kind.value==='unknown';
    applies.checked=false;
  };
  kind.addEventListener('change',update);
  update();
  panel.append(fields);
  const ask=createAsk({scope,planner,intake,assertActive,readDetails:()=>({
    kind:kind.value,installed:installed.value,target:target.value,
    applies:applies.checked,reviewCode:reviewCode.value.trim()
  })});
  return widget.mount(panel,{scope,ask,live:true,title:article.title,renderExtras:(node,result)=>{
    if(result.runs?.length&&!result.model_runs_completed){
      const status=doc.createElement('p');
      status.setAttribute('role','status');
      status.textContent='The server retrieved source evidence, but the model did not complete.';
      node.append(status);
    }
  }});
}
