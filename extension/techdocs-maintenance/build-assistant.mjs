import {copyFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

if(process.argv.length!==3)throw Error('Usage: node build-assistant.mjs <new-output-directory>');
const output=resolve(process.argv[2]);
const local=fileURLToPath(new URL('.',import.meta.url));
const classroom=resolve(local,'../../classroom');
await mkdir(output);
await mkdir(join(output,'shared'));
for(const file of ['manifest.json','popup.html','popup.css','popup.js','capture.js','assistant-adapter.js','assistant-ui.js','team-case.js'])
  await copyFile(join(local,file),join(output,file));
for(const file of ['answer-strategies.js','guidance-planner.js','guidance-intake.js','guidance-team-bridge.js','techdocs-widget.js'])
  await copyFile(join(classroom,file),join(output,'shared',file));
console.log(output);
