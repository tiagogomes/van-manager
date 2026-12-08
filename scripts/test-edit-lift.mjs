import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173';let cookie='',version;
async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
await post({action:'login',password:'Temporary-QA-password-2026'});
let state=await get();assert.equal(state.settings.club,'Aboua · Pré-visualização');
let u=state.usages.find(u=>u.title==='Todos voam · sem condutor');assert.ok(u);
if(u.lifts[0].people.some(p=>p.name==='Found on the way')){await post({action:'editLift',id:u.id,liftId:u.lifts[0].id,people:u.lifts[0].people.filter(p=>p.name!=='Found on the way')});state=await get();u=state.usages.find(x=>x.id===u.id);}
const id=u.id,lift=u.lifts[0],liftId=lift.id,group=lift.people,other=JSON.stringify(state.usages.filter(x=>x.id!==id)),extra=JSON.stringify(u.extraTrip),ledger=JSON.stringify(state.cashMovements);
const edit=(people,status=200,extra={})=>post({action:'editLift',id,liftId,people,...extra},status);
await edit(group.filter(p=>p.name!=='Bruno'),400);await edit(group.map(p=>p.name==='Carla'?{...p,role:'driver'}:p),400);
await edit([...group,{name:'Ana',role:'pilot'}],400);
await edit([{name:'No pilot',role:'supporter'}],400);
await post({action:'editLift',id,liftId:'missing',people:group},400);
const stale=version;
await edit([...group,{name:'Found on the way',role:'pilot'}]);
await edit(group,409,{version:stale});
state=await get();const updated=state.usages.find(u=>u.id===id);
assert.equal(updated.lifts[0].payments.find(p=>p.name==='Found on the way').method,'unpaid');
assert.equal(JSON.stringify(updated.extraTrip),extra);assert.equal(JSON.stringify(state.cashMovements),ledger);assert.equal(JSON.stringify(state.usages.filter(x=>x.id!==id)),other);
for(const name of ['Bruno','Carla'])assert.deepEqual(updated.lifts[0].payments.find(p=>p.name===name),lift.payments.find(p=>p.name===name));
await edit(group);state=await get();assert.equal(state.usages.find(u=>u.id===id).lifts[0].people.length,3);
// Restore the original roster; no test-only passenger remains.
console.log('PASS: recorded lift editing, validation, paid-pilot safeguards, stale writes and independent trip/ledger/history preservation.');
