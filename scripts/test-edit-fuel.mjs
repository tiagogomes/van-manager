import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {initialState} from '../lib/model.ts';

// Dedicated .wrangler/fuel-edit-qa database, served on port 5174.
if(process.argv.includes('--seed')){
 const s=initialState(),salt='fuel-edit-qa';
 s.settings={...s.settings,club:'Fuel edit QA',key:'QA cabinet',km:1000};
 s.password=salt+':'+pbkdf2Sync('Fuel-Edit-Associate-QA-2026',salt,100000,32,'sha256').toString('hex');
 const schema=readFileSync('drizzle/0000_rapid_mole_man.sql','utf8').replaceAll('CREATE TABLE','CREATE TABLE IF NOT EXISTS');
 writeFileSync('outputs/fuel-edit-qa.sql',schema+"\nINSERT OR REPLACE INTO club_state(id,version,data) VALUES(1,1,'"+JSON.stringify(s).replaceAll("'","''")+"');");
 console.log('Isolated fuel-editing seed prepared.');
}else{
 const base='http://127.0.0.1:5174';let cookie='',version;
 async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
 async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
 const balance=s=>(s.cashMovements||[]).reduce((sum,m)=>sum+m.cents,0);
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'}),people=[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'}];
 const book=title=>post({action:'book',type:'lifts',title,organiser:'Ana',start:day,end:day});
 await post({action:'editFuel',id:'missing',fuelId:'missing'},401);
 await post({action:'login',password:'Fuel-Edit-Associate-QA-2026'});assert.equal((await get()).settings.club,'Fuel edit QA');
 await post({action:'cashCount',balance:10000,note:'QA initial cash'});
 await book('Fuel correction · completed');let id=(await get()).usages.at(-1).id;
 await post({action:'start',id,km:1000});await post({action:'lift',id,people});
 await post({action:'fuel',id,payer:'Ana',cents:5000,vanCashCents:3000,litres:30,km:1010,note:'Receipt'});
 let state=await get(),f=state.usages.at(-1).fuels[0];assert.equal(balance(state),7000);
 const edit={action:'editFuel',id,fuelId:f.id,payer:'Bruno',cents:6000,vanCashCents:2000,litres:35,note:'Corrected'};
 for(const change of [{cents:0},{vanCashCents:6001},{cents:20000,vanCashCents:20000},{fuelId:'missing'}])await post({...edit,...change},400);
 await post({...edit,version:version-1},409);assert.deepEqual((await get()).usages,state.usages);
 await post({...edit,km:999999});state=await get();let changed=state.usages.at(-1).fuels[0];
 assert.equal(balance(state),8000);assert.equal(changed.cents-changed.vanCashCents,4000);assert.equal(changed.km,f.km);assert.equal(changed.at,f.at);assert.equal(changed.id,f.id);
 const count=state.cashMovements.length;await post(edit);assert.equal((await get()).cashMovements.length,count);
 await post({action:'finish',id,km:1100,key:'QA cabinet'});
 await post({...edit,vanCashCents:6000});state=await get();assert.equal(balance(state),4000);assert.equal(state.usages.at(-1).fuels[0].payer,'Van cash');
 await post({...edit,vanCashCents:0});assert.equal(balance(await get()),10000);
 await post({action:'reimburse',id,fuelId:f.id});await post({...edit,vanCashCents:0,cents:6500},400);
 await post({...edit,vanCashCents:0,note:'Reference fixed'});assert.equal((await get()).usages.at(-1).fuels[0].reimbursed,true);
 await post({action:'reimburse',id,fuelId:f.id});await post({...edit,vanCashCents:0,cents:6500});
 assert.equal((await get()).settings.km,1100);
 await book('Abastecimento · revisão');id=(await get()).usages.at(-1).id;
 await post({action:'start',id,km:1100});await post({action:'lift',id,people});
 await post({action:'fuel',id,cents:5000,vanCashCents:5000,litres:30,km:1110,note:'Browser QA'});
 console.log('PASS: associate authorization, active/completed corrections, idempotent cash deltas, stale/invalid rejection, reimbursement guards and preserved odometer. Active full-van receipt ready for browser QA.');
}
