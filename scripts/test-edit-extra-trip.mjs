import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {initialState,extraTripCharges} from '../lib/model.ts';

// Dedicated .wrangler/extra-passengers-qa database served on port 5174.
if(process.argv.includes('--seed')){
 const s=initialState(),salt='extra-passengers-qa';
 s.settings={...s.settings,club:'Extra passengers QA',key:'QA cabinet',km:1000};s.passengerNames=['Ana','Bruno','Carla','Duarte'];
 s.password=salt+':'+pbkdf2Sync('Extra-Passengers-Associate-QA-2026',salt,100000,32,'sha256').toString('hex');
 const schema=readFileSync('drizzle/0000_rapid_mole_man.sql','utf8').replaceAll('CREATE TABLE','CREATE TABLE IF NOT EXISTS');
 writeFileSync('outputs/extra-passengers-qa.sql',schema+"\nINSERT OR REPLACE INTO club_state(id,version,data) VALUES(1,1,'"+JSON.stringify(s).replaceAll("'","''")+"');");
 console.log('Isolated extra-trip passenger seed prepared.');
}else{
 const base='http://127.0.0.1:5174';let cookie='',version;
 async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
 async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'}),group=[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}];
 async function book(title){await post({action:'book',type:'lifts',title,organiser:'Ana',start:day,end:day});return (await get()).usages.at(-1).id;}
 await post({action:'editExtraTrip',id:'missing',people:group,driverFee:600},401);
 await post({action:'login',password:'Extra-Passengers-Associate-QA-2026'});assert.equal((await get()).settings.club,'Extra passengers QA');
 let id=await book('Extra passengers · completed');
 await post({action:'editExtraTrip',id,people:group,driverFee:600},400);
 await post({action:'start',id,km:1000,extraTrip:{origin:'Sede',people:group,driverFee:600}});
 for(const people of [[],[{name:'Ana',role:'pilot'},{name:'ana',role:'pilot'}],[{name:'Carla',role:'driver'}],[{name:'Ana',role:'pilot'},{name:'Carla',role:'driver'},{name:'Duarte',role:'driver'}]])await post({action:'editExtraTrip',id,people,driverFee:0},400);
 await post({action:'editExtraTrip',id,people:group,driverFee:600,version:version-1},409);
 const added=[...group,{name:'Guest Rita',role:'pilot'}];await post({action:'editExtraTrip',id,people:added,driverFee:600});
 const two=added.filter(p=>p.name!=='Bruno');await post({action:'editExtraTrip',id,people:two,driverFee:600});
 await post({action:'extraTripArrival',id,km:1040});
 await post({action:'lift',id,people:[{name:'Ana',role:'pilot'},{name:'Carla',role:'pilot'},{name:'Duarte',role:'driver'}]});
 let u=(await get()).usages.at(-1),liftId=u.lifts[0].id;
 await post({action:'liftPayment',id,liftId,name:'Ana',method:'cash'});await post({action:'liftPayment',id,liftId,name:'Carla',method:'raffle'});
 await post({action:'fuel',id,payer:'Ana',cents:1000,vanCashCents:500,litres:null,km:1050});
 await post({action:'extraTripReturn',id,km:1070});await post({action:'finish',id,km:1110,key:'QA cabinet'});
 const before=await get();u=before.usages.at(-1);assert.deepEqual(extraTripCharges(u).people.map(p=>p.cents),[1500,1500]);
 await post({action:'extraTripPaid',id,name:'Ana'});await post({action:'editExtraTrip',id,people:added,driverFee:600},400);
 const replaced=two.map(p=>p.name==='Guest Rita'?{...p,name:'Duarte'}:p);await post({action:'editExtraTrip',id,people:replaced,driverFee:600});
 await post({action:'extraTripDriverPaid',id});
 const driverChanged=replaced.map(p=>p.role==='driver'?{...p,name:'Eva'}:p);await post({action:'editExtraTrip',id,people:driverChanged,driverFee:600},400);
 await post({action:'extraTripDriverPaid',id});await post({action:'editExtraTrip',id,people:driverChanged,driverFee:600});
 assert.deepEqual((await get()).usages.at(-1).extraTrip.paid,['Ana']);
 await post({action:'extraTripPaid',id,name:'Ana'});await post({action:'editExtraTrip',id,people:driverChanged.map(p=>({...p,role:'pilot'})),driverFee:0});
 const state=await get();u=state.usages.at(-1);assert.deepEqual(extraTripCharges(u).people.map(p=>p.cents),[800,800,800]);
 assert.deepEqual(u.lifts,before.usages.at(-1).lifts);assert.deepEqual(u.fuels,before.usages.at(-1).fuels);assert.deepEqual(state.cashMovements,before.cashMovements);assert.deepEqual(state.settings,before.settings);
 id=await book('Passageiros da deslocação · revisão');await post({action:'start',id,km:1110,extraTrip:{origin:'Sede',people:group,driverFee:600}});await post({action:'extraTripArrival',id,km:1140});
 await post({action:'lift',id,people:group});u=(await get()).usages.at(-1);await post({action:'liftPayment',id,liftId:u.lifts[0].id,name:'Ana',method:'cash'});
 console.log('PASS: associate access, active/completed roster edits, duplicate/empty/driver validation, stale rejection, settled passenger and driver guards, preserved lift/fuel/cash records and recalculated shares. Active fixture ready for browser QA.');
}
