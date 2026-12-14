import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startLab} from '../labs/server.mjs';

test('real HTTP writes enforce CAS across tabs, restarted clients, scope and a lost response',async t=>{
 const lab=await startLab();t.after(lab.close);
 const headers={Authorization:'Bearer fixture-a','Content-Type':'application/json'};
 const read=()=>fetch(lab.url+'/preference',{headers});
 const put=(value,tag,key,suffix='')=>fetch(lab.url+'/preference'+suffix,{method:'PUT',headers:{...headers,...(tag?{'If-Match':tag}:{}),'Idempotency-Key':key},body:JSON.stringify({value})});
 const initial=await read();assert.equal(initial.headers.get('etag'),'"0"');
 const tabs=await Promise.all([put(true,'"0"','tab-a'),put(false,'"0"','tab-b')]);
 assert.deepEqual(tabs.map(x=>x.status).sort(),[200,412]);
 assert.equal((await (await read()).json()).revision,1);
 assert.equal((await put(false,'"0"','restarted-client-counter-1')).status,412);
 assert.equal((await put(false,null,'missing-precondition')).status,428);
 await assert.rejects(()=>put(false,'"1"','uncertain-write','?drop=1'));
 assert.deepEqual(await (await read()).json(),{value:false,revision:2});
 const retry=await put(false,'"1"','uncertain-write');assert.equal(retry.status,200);assert.equal(retry.headers.get('idempotency-replayed'),'true');
 assert.equal((await retry.json()).revision,2);
 assert.equal((await put(true,'"1"','uncertain-write')).status,409);
 const other=await fetch(lab.url+'/preference',{headers:{Authorization:'Bearer fixture-b'}});assert.deepEqual(await other.json(),{value:false,revision:0});
 assert.equal((await fetch(lab.url+'/preference')).status,401);
});
test('HTTP ETag revalidation returns a bodyless 304 and avoids a second body transfer',async t=>{
 const lab=await startLab();t.after(lab.close);
 const first=await fetch(lab.url+'/revalidate');assert.equal(first.status,200);await first.text();
 const next=await fetch(lab.url+'/revalidate',{headers:{'If-None-Match':first.headers.get('etag')}});
 assert.equal(next.status,304);assert.equal(await next.text(),'');
 assert.equal((await (await fetch(lab.url+'/counters')).json()).revalidationBodies,1);
});

test('invalid writes leave state intact and late replay cannot replace newer canonical state',async t=>{
 const lab=await startLab();t.after(lab.close);
 const headers={Authorization:'Bearer fixture-a','If-Match':'"0"','Idempotency-Key':'early','Content-Type':'application/json'};
 const send=(body,extra={})=>fetch(lab.url+'/preference',{method:'PUT',headers:{...headers,...extra},body});
 for(const body of ['','not json','null','{}','{"value":"false"}'])assert.equal((await send(body)).status,400);
 assert.equal((await send(JSON.stringify({value:true,padding:'é'.repeat(2100)}))).status,413);
 assert.equal((await send('{"value":true}')).status,200);
 assert.equal((await send('{"value":false}',{'If-Match':'"1"','Idempotency-Key':'latest'})).status,200);
 const previous=await send('{"value":true}');
 assert.equal(previous.headers.get('idempotency-replayed'),'true');
 assert.deepEqual(await previous.json(),{value:true,revision:1});
 const current=await fetch(lab.url+'/preference',{headers:{Authorization:headers.Authorization}});
 assert.deepEqual(await current.json(),{value:false,revision:2});
});
test('revalidation recognizes a weak match in a list and transfers a new representation on a miss',async t=>{
 const lab=await startLab();t.after(lab.close);
 const conditional=tag=>fetch(lab.url+'/revalidate',{headers:{'If-None-Match':tag}});
 for(const tag of ['"old", W/"catalog-v1"','*']) {
  const match=await conditional(tag);
  assert.equal(match.status,304);assert.equal(await match.text(),'');
 }
 assert.equal((await conditional('"old"')).status,200);
});
test('issued receipts cannot be mutated through returned record references',async()=>{
 const {VersionedStore}=await import('../labs/contracts.mjs');
 const store=new VersionedStore();
 const op={tenant:'a',id:'item',mutationId:'first',value:true,ifMatch:'"0"'};
 const result=store.write(op);
 assert.throws(()=>result.record.value=false);
 assert.equal(store.write(op).record.value,true);
 assert.equal(store.read('a','item').value,true);
 assert.equal(store.write({...op,mutationId:123}).status,400);
});
