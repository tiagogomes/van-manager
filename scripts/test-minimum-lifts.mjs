import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {initialState,charges} from '../lib/model.ts';
if(process.argv.includes('--seed')){
 const s=initialState(),hash=password=>'minimum-qa:'+pbkdf2Sync(password,'minimum-qa',100000,32,'sha256').toString('hex');
 s.settings={...s.settings,club:'Minimum lift QA',key:'QA cabinet',km:1000,lift:250};s.password=hash('Minimum-Associate-QA-2026');s.committeePassword=hash('Minimum-Committee-QA-2026');s.owner='qa';
 writeFileSync('outputs/minimum-qa.sql',"DELETE FROM club_sessions; DELETE FROM login_attempts; INSERT OR REPLACE INTO club_state(id,version,data) VALUES(1,1,'"+JSON.stringify(s).replaceAll("'","''")+"');");
 console.log('Isolated minimum-pricing QA seed prepared.');
}else{
 const base='http://127.0.0.1:5174';let cookie='',version;
 async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
 async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
 await post({action:'login',password:'Minimum-Associate-QA-2026'});const associate=cookie;
 let state=await get();assert.equal(state.settings.club,'Minimum lift QA');const settings={...state.settings};
 await post({action:'settings',settings:{...settings,minimumPilots:4}},403);
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'}),book=title=>post({action:'book',type:'lifts',title,organiser:'Ana',start:day,end:day});
 await book('Old minimum');state=await get();const old=state.usages.at(-1);await post({action:'cancel',id:old.id});
 await post({action:'login',profile:'committee',password:'Minimum-Committee-QA-2026'});const committee=cookie;
 for(const minimumPilots of [0,1.5,41])await post({action:'settings',settings:{...settings,minimumPilots}},400);
 await post({action:'settings',settings:{...settings,minimumPilots:4}});state=await get();assert.equal(state.usages.find(u=>u.id===old.id).rates.minimumPilots,1);
 cookie=associate;await get();await book('Minimum 4 · two pilots');state=await get();const id=state.usages.at(-1).id;
 assert.equal(state.usages.at(-1).rates.minimumPilots,4);await post({action:'start',id,km:1000});
 const people=[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'},{name:'Support',role:'supporter'}];
 await post({action:'lift',id,people});state=await get();let u=state.usages.at(-1);const liftId=u.lifts[0].id;assert.deepEqual(charges(u).people.map(p=>p.cents),[500,500]);
 await post({action:'liftPayment',id,liftId,name:'Ana',method:'cash'});await post({action:'liftPayment',id,liftId,name:'Bruno',method:'raffle'},400);
 state=await get();u=state.usages.at(-1);assert.equal(charges(u).total,1000);assert.equal(charges(u).raffleTickets,0);assert.equal(state.cashMovements.reduce((a,m)=>a+m.cents,0),500);
 const next=[...people,{name:'Guest Rita',role:'pilot'}];await post({action:'editLift',id,liftId,people:next},400);
 await post({action:'liftPayment',id,liftId,name:'Ana',method:'unpaid'});await post({action:'editLift',id,liftId,people:next});
 state=await get();u=state.usages.at(-1);assert.deepEqual(charges(u).people.map(p=>p.cents),[334,333,333]);assert.equal(state.cashMovements.reduce((a,m)=>a+m.cents,0),0);
 await post({action:'liftPayment',id,liftId,name:'Ana',method:'cash'});
 await post({action:'lift',id,people:[...next,{name:'Fourth pilot',role:'pilot'}]});state=await get();const eligibleLift=state.usages.at(-1).lifts.at(-1);await post({action:'liftPayment',id,liftId:eligibleLift.id,name:'Bruno',method:'raffle'});await post({action:'editLift',id,liftId:eligibleLift.id,people:next},400);
 await post({action:'finish',id,km:1010,key:'QA cabinet'});
 cookie=committee;await get();await post({action:'settings',settings:{...settings,km:1010,minimumPilots:5}});state=await get();assert.equal(state.usages.at(-1).rates.minimumPilots,4);assert.equal(charges(state.usages.at(-1)).people.find(p=>p.name==='Ana').cashCents,334);
 console.log('PASS: committee authorization, settings bounds, booking snapshots, cash-only minimum payments and tickets at the minimum and safe passenger repricing.');
}
