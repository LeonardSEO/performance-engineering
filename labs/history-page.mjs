export const historyPage=`<!doctype html><html lang="en"><meta charset="utf-8"><title>History scope fixture</title>
<h1>History restoration</h1><section id="private" hidden></section><p id="status">Checking scope</p><a href="/health">Leave</a>
<script>
// Synthetic identities only. Production must use the real server auth/session.
const state={events:[],settled:false,scope:null};window.historyLab=state;let generation=0;
const content=document.querySelector('#private');
function hide(){
 generation++;content.hidden=true;content.textContent='';state.settled=false;state.scope=null;
 document.querySelector('#status').textContent='Checking scope';
}
addEventListener('pagehide',()=>{hide();state.events.push({type:'pagehide',masked:content.hidden});});
addEventListener('pageshow',event=>{state.events.push({persisted:event.persisted});refresh();});
addEventListener('storage',event=>{if(event.key==='fixtureScope'||event.key===null)refresh();});
async function refresh(){
 hide();
 const request=generation,scope=localStorage.getItem('fixtureScope');
 if(scope!=='a'&&scope!=='b'){document.querySelector('#status').textContent='Signed out';state.settled=true;return;}
 try{
  const response=await fetch('/preference',{headers:{Authorization:'Bearer fixture-'+scope}});if(!response.ok)throw Error('Scope unavailable');await response.json();
  if(request!==generation)return;
  if(localStorage.getItem('fixtureScope')!==scope)return refresh();
  content.textContent='Authorized fixture scope '+scope;content.hidden=false;state.scope=scope;state.settled=true;document.querySelector('#status').textContent='Ready';
 }catch{if(request!==generation)return;content.textContent='';state.scope=null;document.querySelector('#status').textContent='Refresh failed';state.settled=true;}
}
</script></html>`;
