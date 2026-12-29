import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {initialState,extraTripCharges} from '../lib/model.ts';

// Run only against the isolated .wrangler/extra-trip-qa database on port 5174.
if(process.argv.includes('--seed')){
 const s=initialState(),salt='extra-trip-qa';
 s.settings={...s.settings,club:'Extra trip QA',key:'QA cabinet',km:1000};
 s.password=salt+':'+pbkdf2Sync('Extra-Trip-Associate-QA-2026',salt,100000,32,'sha256').toString('hex');
 const schema=readFileSync('drizzle/0000_rapid_mole_man.sql','utf8').replaceAll('CREATE TABLE','CREATE TABLE IF NOT EXISTS');
 writeFileSync('outputs/extra-trip-qa.sql',schema+"\nINSERT OR REPLACE INTO club_state(id,version,data) VALUES(1,1,'"+JSON.stringify(s).replaceAll("'","''")+"');");
 console.log('Isolated extra-trip QA seed prepared.');
}else{
 const base='http://127.0.0.1:5174';let cookie='',version;
 async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
 async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
 const group=[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'}];
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'});
 const book=title=>post({action:'book',type:'lifts',title,organiser:'Ana',start:day,end:day});
 const extra=id=>({action:'addExtraTrip',id,origin:'Sede',people:group,driverFee:0,arrivalKm:1040,returnKm:null});
 await post(extra('missing'),401);
 await post({action:'login',password:'Extra-Trip-Associate-QA-2026'});
 assert.equal((await get()).settings.club,'Extra trip QA');
 await book('Add later · active');let u=(await get()).usages.at(-1),id=u.id;
 await post(extra(id),400);await post({action:'start',id,km:1000});
 await post({action:'lift',id,people:group});u=(await get()).usages.at(-1);
 await post({action:'liftPayment',id,liftId:u.lifts[0].id,name:'Ana',method:'cash'});
 await post({action:'liftPayment',id,liftId:u.lifts[0].id,name:'Bruno',method:'raffle'});
 await post({action:'fuel',id,payer:'Ana',cents:1000,vanCashCents:0,litres:null,km:1060});
 const before=await get();
 await post({...extra(id),arrivalKm:null},400);
 await post({...extra(id),driverFee:100},400);
 await post({...extra(id),version:version-1},409);
 assert.deepEqual((await get()).usages,before.usages);
 await post(extra(id));let state=await get();u=state.usages.at(-1);
 assert.deepEqual(u.lifts,before.usages.at(-1).lifts);assert.deepEqual(state.cashMovements,before.cashMovements);assert.deepEqual(u.fuels,before.usages.at(-1).fuels);
 await post(extra(id),400);
 await post({action:'lift',id,people:group});
 await post({action:'extraTripReturn',id,km:1070});await post({action:'finish',id,km:1110,key:'QA cabinet'});
 assert.equal(extraTripCharges((await get()).usages.at(-1)).distance,80);
 await book('Add later · completed');id=(await get()).usages.at(-1).id;
 await post({action:'start',id,km:1110});await post({action:'lift',id,people:group});await post({action:'finish',id,km:1200,key:'QA cabinet'});
 await post({...extra(id),arrivalKm:1140},400);
 await post({...extra(id),arrivalKm:1140,returnKm:1201},400);
 await post({...extra(id),arrivalKm:1140,returnKm:1170});
 state=await get();assert.equal(extraTripCharges(state.usages.at(-1)).distance,60);assert.equal(state.settings.km,1200);
 await book('Adicionar deslocação · revisão');id=(await get()).usages.at(-1).id;
 await post({action:'start',id,km:1200});await post({action:'lift',id,people:group});
 u=(await get()).usages.at(-1);await post({action:'liftPayment',id,liftId:u.lifts[0].id,name:'Ana',method:'cash'});
 console.log('PASS: associate authorization, active/completed attachment, historical fuel readings, duplicate/stale/invalid rejection, preserved cash/tickets/lifts and excluded mountain distance. Active fixture ready for browser QA.');
}
