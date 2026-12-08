import assert from 'node:assert/strict';
import {charges} from '../lib/model.ts';
const base='http://127.0.0.1:5173';let cookie='',version;
async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
await post({action:'login',password:'Temporary-QA-password-2026'});
let state=await get();assert.equal(state.settings.club,'Aboua · Pré-visualização','Use the disposable local review fixtures.');
const active=state.usages.find(u=>u.status==='active');
if(active){
 assert.equal(active.title,'Serra · subidas e deslocação');assert.ok(active.extraTrip?.arrivalKm!==null);
 const km=Math.max(active.extraTrip.arrivalKm,active.entryKm,...active.fuels.map(f=>f.km));
 if(active.extraTrip.returnKm===null)await post({action:'extraTripReturn',id:active.id,km:km+10});
 await post({action:'finish',id:active.id,km:Math.max(active.extraTrip.returnKm||0,km+30),key:'Sede do clube'});
}
state=await get();const entry=state.settings.km,day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'});
await post({action:'book',type:'lifts',title:'Todos voam · sem condutor',organiser:'Ana',start:day,end:day});
state=await get();const id=state.usages.at(-1).id,group=['Ana','Bruno','Carla'].map(name=>({name,role:'pilot'}));
await post({action:'start',id,km:entry,extraTrip:{origin:'Sede do clube',people:group,driverFee:600}},400);
await post({action:'start',id,km:entry,extraTrip:{origin:'Sede do clube',people:group,driverFee:0}});
await post({action:'extraTripArrival',id,km:entry+40});
await post({action:'lift',id,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'driver'},{name:'Carla',role:'driver'}]},400);
await post({action:'lift',id,people:[{name:'Ana',role:'supporter'}]},400);
await post({action:'lift',id,people:group});
state=await get();let current=state.usages.at(-1);assert.deepEqual(current.lifts[0].people,group);
await post({action:'liftPayment',id,liftId:current.lifts[0].id,name:'Carla',method:'cash'});
await post({action:'liftPayment',id,liftId:current.lifts[0].id,name:'Bruno',method:'raffle'});
await post({action:'extraTripReturn',id,km:entry+70});
await post({action:'finish',id,km:entry+110,key:'Sede do clube'});
state=await get();current=state.usages.at(-1);const c=charges(current);
assert.equal(c.extraTrip.driver,undefined);assert.equal(c.extraTrip.total,2400);assert.deepEqual(c.extraTrip.people.map(p=>p.cents),[800,800,800]);
assert.equal(c.total,3400);assert.deepEqual(c.people.map(p=>[p.name,p.cents,p.dueCents]),[['Ana',1300,1300],['Bruno',800,800],['Carla',1300,800]]);assert.equal(c.raffleTickets,1);
await post({action:'extraTripDriverPaid',id},400);
console.log('PASS: all-pilot lift accepted, two drivers rejected, empty paying group rejected, no-driver extra-trip fees/split, cash and raffle payments. Local all-pilot example ready.');
