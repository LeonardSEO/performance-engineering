import { reviewPrompt } from '../scripts/fixtures.mjs';
import { routingReport,bilingual } from '../scripts/evaluate-routing.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { handleHook, routePrompt, routeFiles, detectStack } from '../plugins/performance-engineering/scripts/engine.mjs';
const pluginRoot = fileURLToPath(new URL('../plugins/performance-engineering/',import.meta.url));
const cli = path.join(pluginRoot,'scripts/hook.mjs');
function fixture(t, pkg = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'performance-test-'));
  const cwd = path.join(root,'project'), dataRoot = path.join(root,'data');
  fs.mkdirSync(cwd);fs.writeFileSync(path.join(cwd,'package.json'),JSON.stringify(pkg));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const input = (event,extra={}) => ({hook_event_name:event,cwd,session_id:'session',...extra});
  const run = (event,extra={},host='codex') => handleHook(input(event,extra),{host,pluginRoot,dataRoot});
  const write = (relative,content) => { const p = path.join(cwd,relative);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);return p; };
  return {root,cwd,dataRoot,input,run,write};
}
const context = out => out ? JSON.parse(out).hookSpecificOutput.additionalContext : '';
test('complete evaluation payloads route by the actual opening request',t=>{
  const f=fixture(t),cases=JSON.parse(fs.readFileSync(new URL('../evals/cases.json',import.meta.url)));
  for(const c of cases){
    const prompt=reviewPrompt(c);
    const out=context(f.run('UserPromptSubmit',{session_id:c.id,prompt}));
    if(!c.domains.length)assert.equal(out,'');
    else assert.deepEqual([...out.matchAll(/skills[\\/]([^\\/]+)[\\/]SKILL\.md/g)].map(m=>m[1]).sort(),[...c.domains].sort(),c.id);
  }
});
for (const host of ['codex','claude']) {
  test(`${host}: routes only relevant English and Dutch prompts with valid JSON`, t => {
    const f = fixture(t);
    const first=f.run('UserPromptSubmit',{prompt:'Make this slow API faster: N+1 queries and tenant caching.'},host);
    const parsed=JSON.parse(first);assert.equal(parsed.hookSpecificOutput.hookEventName,'UserPromptSubmit');
    assert.match(context(first),/backend-performance/);assert.match(context(first),/data-performance/);
    assert.ok(context(first).length<=3000);
    assert.equal(f.run('UserPromptSubmit',{prompt:'Fix a spelling mistake in README.'},host),'');
    assert.equal(f.run('UserPromptSubmit',{prompt:'Update the performance documentation typo.'},host),'');
    assert.equal(f.run('UserPromptSubmit',{prompt:'Correct the spelling mistake in this README. Do not review code, performance, or tooling.'},host),'');
    const dutch=f.run('UserPromptSubmit',{prompt:'De knop reageert traag; verbeter feedback en opslaan.'},host);
    assert.match(context(dutch),/doherty-threshold/);
  });
  test(`${host}: repeated events deduplicate and compaction restores routing`,t=>{
    const f=fixture(t);
    const task={prompt:'Optimize the LCP image and font bundle.'};
    assert.match(context(f.run('UserPromptSubmit',task,host)),/asset-performance/);
    assert.equal(f.run('UserPromptSubmit',task,host),'');
    const startup=f.run('SessionStart',{source:'compact'},host);
    assert.ok(context(startup).length<=1000);assert.match(context(startup),/performance-engineering/);
    assert.match(context(f.run('UserPromptSubmit',task,host)),/asset-performance/);
  });
  test(`${host}: patch/edit/result formats do not guess arbitrary shell effects`,t=>{
    const f=fixture(t);
    f.write('src/routes/page.js','export const x = 1;');
    const patch=f.run('PostToolUse',{tool_name:'apply_patch',tool_input:{command:'*** Begin Patch\n*** Update File: src/routes/page.js\n@@\n-a\n+if(isLoading) return skeleton();\n*** End Patch'}},host);
    assert.match(context(patch),/progressive-page-rendering/);
    f.write('src/style.css','a {transition: opacity .2s}');
    assert.match(context(f.run('PostToolUse',{tool_name:'Edit',tool_input:{file_path:path.join(f.cwd,'src/style.css')}},host)),/rendering-performance/);
    f.write('assets/hero.webp','test');
    assert.match(context(f.run('PostToolUse',{tool_name:'Bash',tool_input:{command:'image-tool'},tool_response:{changed_files:['assets/hero.webp']}},host)),/asset-performance/);
    assert.equal(f.run('PostToolUse',{tool_name:'Bash',tool_input:{command:'python -c "rewrite_everything()"'},tool_response:{stdout:'done'}},host),'');
  });
}
test('native precedence, nested workspace isolation and TSX ambiguity',t=>{
  const f=fixture(t,{dependencies:{next:'16','react-dom':'19'}});
  const native=f.write('apps/mobile/package.json',JSON.stringify({dependencies:{'react-native':'0.87'}}));
  const file=f.write('apps/mobile/src/Screen.tsx','export default function Screen() { return null }');
  assert.equal(detectStack(f.cwd,file),'native');assert.deepEqual(routeFiles([file],f.cwd),['react-native-performance']);
  const generic=f.write('apps/plain/package.json','{}');
  const plain=f.write('apps/plain/View.tsx','export const View = null;');
  assert.equal(detectStack(f.cwd,plain),'generic');assert.deepEqual(routeFiles([plain],f.cwd),[]);
  assert.deepEqual(routePrompt('Optimize animation jank in React Native with Hermes.'),['react-native-performance']);
  assert.ok(!routePrompt('Optimize React Native startup and CSS animation.').includes('rendering-performance'));
});
test('import evidence recognizes native without a framework dependency',t=>{
  const f=fixture(t);
  const file=f.write('src/Button.tsx',"import {View} from 'react-native';");
  assert.deepEqual(routeFiles([file],f.cwd),['react-native-performance']);
});
test('state stores only domain flags; no prompt, code or project files are written',t=>{
  const f=fixture(t);f.write('src/api/route.js','const secret = "SOURCE_SENTINEL";');
  const before=fs.readdirSync(f.cwd,{recursive:true});
  f.run('UserPromptSubmit',{prompt:'Optimize slow N+1 queries. PRIVATE_PROMPT_SENTINEL'});
  const files=fs.readdirSync(path.join(f.dataRoot,'hook-state-v1'));
  assert.equal(files.length,1);const state=fs.readFileSync(path.join(f.dataRoot,'hook-state-v1',files[0]),'utf8');
  assert.doesNotMatch(state,/SENTINEL|project|session|cwd|prompt/);assert.ok(state.length<1024);
  assert.deepEqual(fs.readdirSync(f.cwd,{recursive:true}),before);
});
test('unknown, oversized, malformed and unsafe input fail open',t=>{
  const f=fixture(t);
  assert.equal(handleHook(null,{}),'');assert.equal(handleHook({},{}),'');
  assert.equal(f.run('Stop',{prompt:'slow page'}),'');
  assert.equal(f.run('UserPromptSubmit',{prompt:{text:'slow'}}),'');
  assert.equal(f.run('UserPromptSubmit',{session_id:'',prompt:'slow'}),'');
  assert.equal(f.run('UserPromptSubmit',{prompt:'slow'.repeat(100000)}),'');
  assert.equal(handleHook(f.input('UserPromptSubmit',{prompt:'slow'}),{host:'codex',pluginRoot,dataRoot:f.cwd}),'');
  const bad=spawnSync(process.execPath,[cli,'codex'],{input:'{invalid',encoding:'utf8'});assert.equal(bad.status,0);assert.equal(bad.stdout,'');assert.equal(bad.stderr,'');
  const large=spawnSync(process.execPath,[cli,'codex'],{input:'x'.repeat(1024*1024+1),encoding:'utf8'});assert.equal(large.status,0);assert.equal(large.stdout,'');
});
test('symlinks and out-of-project paths do not disclose external source',t=>{
  const f=fixture(t);const outside=path.join(f.root,'outside');fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside,'Screen.tsx'),"import { View } from 'react-native';");
  try {fs.symlinkSync(outside,path.join(f.cwd,'linked'),'junction');} catch(error) {if(error.code==='EPERM'){t.skip('Symlink privileges unavailable');return;}throw error;}
  assert.deepEqual(routeFiles([path.join(f.cwd,'linked','Screen.tsx')],f.cwd),[]);
  assert.equal(f.run('PostToolUse',{tool_name:'Edit',tool_input:{file_path:path.join(outside,'Screen.tsx')}}),'');
});
test('parallel hooks cannot corrupt state or inject the same domain twice',async t=>{
  const f=fixture(t);const payload=JSON.stringify(f.input('UserPromptSubmit',{prompt:'Optimize LCP image and fonts.'}));
  const run=()=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[cli,'codex'],{env:{...process.env,PLUGIN_DATA:f.dataRoot},stdio:['pipe','pipe','pipe']});
    let out='',err='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);child.on('error',reject);
    child.on('close',code=>resolve({code,out,err}));child.stdin.end(payload);
  });
  const results=await Promise.all(Array.from({length:12},run));
  assert.ok(results.every(r=>r.code===0 && !r.err));assert.equal(results.filter(r=>r.out).length,1);
  const stateFiles=fs.readdirSync(path.join(f.dataRoot,'hook-state-v1')).filter(n=>n.endsWith('.json'));
  assert.equal(stateFiles.length,1);assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.dataRoot,'hook-state-v1',stateFiles[0]))).domains,['asset-performance']);
});
test('a state-directory symlink cannot create metadata in the user project',t=>{
  const f=fixture(t),link=path.join(f.root,'state-link');
  try {fs.symlinkSync(f.cwd,link,'junction');} catch(error) {if(error.code==='EPERM'){t.skip('Symlink privileges unavailable');return;}throw error;}
  const result=handleHook(f.input('UserPromptSubmit',{prompt:'Optimize slow API queries.'}),{host:'codex',pluginRoot,dataRoot:link});
  assert.equal(result,'');assert.ok(!fs.existsSync(path.join(f.cwd,'hook-state-v1')));
});
test('state count and TTL are bounded; documented opt-out is silent',t=>{
  const f=fixture(t);const dir=path.join(f.dataRoot,'hook-state-v1');fs.mkdirSync(dir,{recursive:true});
  for(let i=0;i<140;i++)fs.writeFileSync(path.join(dir,i.toString(16).padStart(64,'0')+'.json'),'{}');
  f.run('SessionStart',{source:'startup'});
  assert.ok(fs.readdirSync(dir).filter(x=>x.endsWith('.json')).length<=128);
  const result=spawnSync(process.execPath,[cli,'codex'],{input:JSON.stringify(f.input('SessionStart')),encoding:'utf8',env:{...process.env,PERFORMANCE_ENGINEERING_HOOKS:'off'}});
  assert.equal(result.status,0);assert.equal(result.stdout,'');
});

test('routing corpus activates intended guidance and stays silent for unrelated work',()=>{
 const report = routingReport();
 assert.ok(report.bilingual.total>=150 && report.bilingual.silent/report.bilingual.total>=0.4);
 assert.equal(report.byLanguage.en.total,report.byLanguage.nl.total);
 assert.equal(new Set(bilingual.map(c=>c.prompt)).size,bilingual.length);
 for (const group of [report.bilingual,report.legacy]) assert.deepEqual(group.errors,[]);
 for (const lang of Object.values(report.byLanguage)) for (const count of Object.values(lang.counts)) assert.ok(count.tp>0);
 const examples=fs.readFileSync(new URL('../README.md',import.meta.url),'utf8').matchAll(/^- “(.+)”$/gm);
 const prompts=[...examples].map(m=>m[1]);
 assert.ok(prompts.length>=5);
 for (const prompt of prompts) assert.ok(bilingual.some(c=>c.prompt===prompt&&c.required.length),prompt);
});
test('affected markup uses asset/readiness evidence without auditing plain text edits',t=>{
 const f=fixture(t);
 const image=f.write('index.html','<img src="hero.webp" width="800" height="450" loading="lazy">');
 assert.deepEqual(routeFiles([image],f.cwd),['asset-performance']);
 const ready=f.write('view.svelte','<section aria-busy="true"><img src="a.webp"></section>');
 assert.deepEqual(routeFiles([ready],f.cwd),['asset-performance','progressive-page-rendering']);
 const prose=f.write('about.html','<p>Hello world.</p>');assert.deepEqual(routeFiles([prose],f.cwd),[]);
});

test('irrelevant events and cosmetic edits do not create or touch state',t=>{
  const f=fixture(t,{dependencies:{'react-dom':'19'}});
  f.write('Button.tsx','const hero=<img src="a"/>; const action=useMemo(compute,[])');
  for(const [tool_name,tool_input] of [
    ['Edit',{file_path:'button.css',old_string:'red',new_string:'green'}],
    ['Edit',{file_path:'Button.tsx',old_string:'Save',new_string:'Continue'}],
    ['Write',{file_path:'theme.css',content:'a {color: green}'}],
    ['Write',{file_path:'assets/icon.svg',content:'<svg/>'}],
    ['apply_patch',{input:'*** Begin Patch\n*** Update File: src/services/index.ts\n@@\n fetch(url)\n-label="Hello"\n+label="Hallo"\n*** End Patch'}],
    ['Bash',{command:'pwd'}],['Unknown',{}],
  ]) assert.equal(f.run('PostToolUse',{tool_name,tool_input}),'',tool_name);
  assert.equal(f.run('UserPromptSubmit',{prompt:'Maak de knop groen.'}),'');
  assert.equal(fs.existsSync(f.dataRoot),false);
  const input={prompt:'Optimize LCP'};
  assert.ok(f.run('UserPromptSubmit',input));
  const dir=path.join(f.dataRoot,'hook-state-v1');
  const before=fs.statSync(dir,{bigint:true}).mtimeNs;
  assert.equal(f.run('UserPromptSubmit',input),'');
  assert.equal(f.run('UserPromptSubmit',{prompt:'Make the button green'}),'');
  assert.equal(fs.statSync(dir,{bigint:true}).mtimeNs,before);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,fs.readdirSync(dir)[0]))),{v:1,domains:['asset-performance']});
});
test('meaningful notebook, CSS, React, SQL, and multiple patch formats select only relevant skills',t=>{
  const f=fixture(t,{dependencies:{'react-dom':'19'}});
  for (const [tool_name,tool_input,expected] of [
    ['NotebookEdit',{notebook_path:'lab.ipynb',new_source:'import tracemalloc'},'memory-performance'],
    ['Edit',{file_path:'button.css',new_string:'transition: all 1s'},'rendering-performance'],
    ['MultiEdit',{file_path:'View.tsx',edits:[{new_string:'useTransition()'}]},'react-performance'],
    ['Write',{file_path:'orders.sql',content:'SELECT id FROM orders'},'database-performance'],
    ['apply_patch',{patch:'*** Begin Patch\n*** Add File: page.tsx\n+<Suspense fallback={pending}>\n*** End Patch'},'progressive-page-rendering'],
    ['apply_patch',{input:'*** Begin Patch\n*** Update File: old.txt\n*** Move to: new.js\n+fetch(url)\n*** End Patch'},'data-performance'],
  ]) assert.ok(context(f.run('PostToolUse',{tool_name,tool_input})).includes(expected),expected);
});
test('matcher inventory matches host capabilities',()=>{
  for (const host of ['claude','codex']){
    const matcher=new RegExp(JSON.parse(fs.readFileSync(path.join(pluginRoot,'hooks',host+'.json'))).hooks.PostToolUse[0].matcher);
    assert.ok(!matcher.test('Bash')&&!matcher.test('Read'));
    assert.equal(matcher.test('NotebookEdit'),host==='claude');
    assert.equal(matcher.test('apply_patch'),host==='codex');
    assert.ok(matcher.test('Write')&&matcher.test('Edit'));
  }
});
test('root and incidental evidence cannot override task or exclusions',()=>{
  for(const prompt of [
    'Optimize the LCP image. Do not touch React Native.',
    'Optimize the LCP image.\n\nFILE foo.ts\nimport {View} from "react-native"',
    'Improve image performance, not React Native.',
    'Do not optimize React Native, but improve LCP.',
    'Optimaliseer de afbeelding, niet React Native.',
    'Improve LCP.\n\`\`\`js\nimport {View} from "react-native"\n\`\`\`',
  ]) assert.deepEqual(routePrompt(prompt,'native'),['asset-performance'],prompt);
  assert.deepEqual(routePrompt('Analyze slow scrolling','native'),['react-native-performance']);
  assert.deepEqual(routePrompt('Optimize the Next.js dashboard','native'),['react-performance']);
  assert.deepEqual(routePrompt('Fix typo in docs\n\nFILE demo.ts\nimport "react-native"'),[]);
});
test('legacy records expire in long sessions and store all twelve domains',t=>{
  const f=fixture(t),input=f.input('UserPromptSubmit',{prompt:'Investigate slow LCP'});
  const options={host:'codex',pluginRoot,dataRoot:f.dataRoot};
  assert.ok(handleHook(input,options));
  const dir=path.join(f.dataRoot,'hook-state-v1'),file=path.join(dir,fs.readdirSync(dir)[0]);
  fs.writeFileSync(file,JSON.stringify({v:1,active:true,domains:['asset-performance','unknown']}));
  assert.equal(handleHook(input,options),'');
  assert.ok(handleHook(input,{...options,now:Date.now()+86_401_000}));
  for(const c of bilingual.filter(c=>c.lang==='en'&&c.required.length)) f.run('UserPromptSubmit',{prompt:c.prompt});
  assert.equal(JSON.parse(fs.readFileSync(file)).domains.length,12);
});

test('task text after desktop attachment headers overrides attachment names',()=>{
  const header='# Files pasted by the user:\n\n## "Lighthouse and Expo memory leak": /tmp/profile.txt\n\n';
  assert.deepEqual(routePrompt(header+'## My request:\nHet dashboard laadt langzaam op mobiel'),['performance-engineering']);
  assert.deepEqual(routePrompt(header+'## My request for Codex:\nSpeed this query up by 100x'),['database-performance']);
  assert.deepEqual(routePrompt(header+'## Mijn verzoek:\nHerstel de spelfout.'),[]);
  assert.deepEqual(routePrompt(header),[]);
});

test('common acceleration, latency and negation patterns survive mixed context',()=>{
  for (const [prompt,domain] of [
    ['Speed this up by 100x and prove it.','performance-engineering'],
    ['Can you improve the speed of this code?','performance-engineering'],
    ['The dashboard is too slow. I already tried to clear the npm cache.','performance-engineering'],
    ['Waarom moet ik 8 seconden wachten op de resultaten?','performance-engineering'],
    ['Why do these imports take 20 seconds?','performance-engineering'],
    ['De API reageert niet meer tijdens piekbelasting','backend-performance'],
    ['This service does not respond under load','backend-performance'],
    ['My app is not responding to clicks','doherty-threshold'],
    ['Reduce the number of queries during database export','database-performance'],
    ['Deze query loopt al 20 seconden','database-performance'],
    ['Uit mijn meting blijkt dat het geheugen blijft groeien','memory-performance'],
  ]) assert.deepEqual(routePrompt(prompt),[domain],prompt);
  for (const prompt of [
    'No performance fixes needed. Just change the label','Stop showing the LCP recommendations.',
    'Add another slide to the performance review deck','Write a slow burn romance',
    'Compare the performance of two marketing agencies','Make the animation move slower',
  ])assert.deepEqual(routePrompt(prompt),[],prompt);
});
test('post-edit routing combines repeated hunks, multiline SQL and explicit benchmark tooling',t=>{
  const f=fixture(t);
  const patches='*** Begin Patch\n*** Update File: app.js\n+fetch(url)\n*** Update File: app.js\n+let n=1\n*** End Patch';
  assert.match(context(f.run('PostToolUse',{tool_name:'apply_patch',tool_input:{patch:patches}})),/data-performance/);
  assert.match(context(f.run('PostToolUse',{tool_name:'Write',tool_input:{file_path:'report.sql',content:'SELECT id,\n title\nFROM orders'}})),/database-performance/);
  assert.match(context(f.run('PostToolUse',{tool_name:'Edit',tool_input:{file_path:'load.js',new_string:"import http from 'k6/http'"}})),/performance-testing/);
});
