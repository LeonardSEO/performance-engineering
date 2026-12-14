import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import {hash,writeJson,meta} from './shared.mjs';
import {scan,sorted,indexed,direct,workload} from '../labs/report-lookup.mjs';
import {proveSpeedup} from '../plugins/performance-engineering/scripts/prove-speedup.mjs';

const str={type:'string'};
const {values:args}=parseArgs({options:{size:str,pairs:str,output:str}});
const size=Number(args.size??30000),pairs=Number(args.pairs??7);
assert.ok(Number.isSafeInteger(size)&&size>0&&Number.isSafeInteger(pairs)&&pairs>=5);
const dir=path.resolve(args.output??'validation/private/speedup');
const startLoad=os.loadavg();
const methods={scan,sorted,indexed,direct};
const inputs=workload(size);
const digest=hash(inputs.expected);
const workloadId=hash(JSON.stringify([inputs.rows,inputs.ids]));
const fixtureRevision=hash(fs.readFileSync(new URL('../labs/report-lookup.mjs',import.meta.url)));
const conditions=[process.version,process.platform,process.arch,os.cpus()[0].model,'warm process, no reused index, one report'].join(' / ');
const raw=[];
for(const fn of Object.values(methods)){
  const w=workload(500);
  for(let i=0;i<5;i++)assert.equal(fn(w.rows,w.ids,'current'),w.expected);
}
// Rotate and reverse so all three methods see multiple positions in the run.
for(let i=0;i<pairs;i++){
  const position=Math.floor(i/2)%4;
  const names=Object.keys(methods);
  const order=[...names.slice(position),...names.slice(0,position)];
  if(i%2)order.reverse();
  for(const method of order){
    const t=process.hrtime.bigint();
    const result=methods[method](inputs.rows,inputs.ids,'current');
    const ms=Number(process.hrtime.bigint()-t)/1e6;
    assert.equal(hash(result),digest,'Different output: '+method);
    const decoded=JSON.parse(result);
    assert.equal(decoded.length,size);
    assert.equal(hash(JSON.stringify([inputs.rows,inputs.ids])),workloadId,'Input changed');
    raw.push({method,iteration:i,ms,order,completed:decoded.length,digest});
  }
}
writeJson(path.join(dir,'trials.json'),{version:meta.version,size,fixtureRevision,conditions,startLoad,endLoad:os.loadavg(),logicalCPUs:os.cpus().length,workloadId,raw});
const evidence={journey:'In-memory authorized report lookup through complete JSON serialization',
  command:'npm run bench:speedup -- --size '+size+' --pairs '+pairs,
  baselineRevision:fixtureRevision+'#scan',precisionMs:0.001,
  approaches:['sorted','indexed','direct'].map(method=>({method,evidence:'trials.json#'+method})),
};
const results=[];
for(const method of ['sorted','indexed','direct']){
  const proof={...evidence,candidateRevision:fixtureRevision+'#'+method,pairs:[]};
  for(let i=0;i<pairs;i++){
    const arm=name=>{
      const r=raw.find(x=>x.method===name&&x.iteration===i);
      return {ms:r.ms,conditions,workload:workloadId,attempted:size,completed:r.completed,errors:0,
        checks:{functionality:true,accuracy:r.digest===digest,reliability:r.completed===size,scope:r.digest===digest},
        evidence:'trials.json#'+name+'-'+i};
    };
    const {order}=raw.find(r=>r.iteration===i);
    proof.pairs.push({id:'trial-'+i,order:order.indexOf('scan')<order.indexOf(method)?'AB':'BA',baseline:arm('scan'),candidate:arm(method)});
  }
  const outcome=proveSpeedup(proof);
  writeJson(path.join(dir,method+'.json'),proof);
  results.push({method,...outcome});
}
results.sort((a,b)=>b.factor-a.factor);
writeJson(path.join(dir,'results.json'),{results});
for(const r of results)console.log(r.method,r.status,r.factor.toFixed(2)+'x',r.baselineMs,r.candidateMs);
