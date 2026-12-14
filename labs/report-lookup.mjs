// Same authorized tenant, source ordering, first-match semantics, missing rows,
// repeated IDs and final JSON bytes for all designs. Index construction is timed.
export function scan(rows,ids,tenant) {
  return JSON.stringify(ids.map(id=>rows.find(r=>r.id===id && r.tenant===tenant)?.title??null));
}

export function sorted(rows,ids,tenant){
  const local=rows.filter(r=>r.tenant===tenant).sort((a,b)=>a.id-b.id);
  return JSON.stringify(ids.map(id=>{
    let lo=0, hi=local.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2);
      if(local[mid].id<id)lo=mid+1;
      else hi=mid;
    }
    return local[lo]?.id===id?local[lo].title:null;
  }));
}

export function indexed(rows,ids,tenant){
  const byId=new Map();
  for(const row of rows) if(row.tenant===tenant&&!byId.has(row.id)) byId.set(row.id,row.title);
  return JSON.stringify(ids.map(id=>byId.get(id)??null));
}

export function workload(size) {
  let seed=31;
  const rows=[],ids=[];
  for(let id=0;id<size;id++){
    if(id%7===0)rows.push({id,tenant:'other',title:'private'});
    rows.push({id,tenant:'current',title:'title-'+id});
    if(id%11===0)rows.push({id,tenant:'current',title:'later'});
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    ids.push(seed%(size+Math.ceil(size/10)));
  }
  const expected=JSON.stringify(ids.map(id=>id<size?'title-'+id:null));
  return {rows,ids,expected};
}

// Direct addressing for dense, small nonnegative integer IDs. Store the row,
// not just its value, so a first null title still wins over later duplicates.
export function direct(rows,ids,tenant){
  const slots=new Array(rows.length);
  for(const row of rows){
    if(row.tenant!==tenant)continue;
    if(!Number.isSafeInteger(row.id)||row.id<0||row.id>=slots.length)return indexed(rows,ids,tenant);
    if(slots[row.id]===undefined)slots[row.id]=row;
  }
  return JSON.stringify(ids.map(id=>Number.isSafeInteger(id)?slots[id]?.title??null:null));
}
