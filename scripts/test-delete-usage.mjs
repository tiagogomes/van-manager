import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {initialState} from '../lib/model.ts';

// Dedicated .wrangler/delete-usage-qa database served on port 5174.
if(process.argv.includes('--seed')){
 const s=initialState(),salt='delete-usage-qa',hash=p=>salt+':'+pbkdf2Sync(p,salt,100000,32,'sha256').toString('hex');
 s.settings={...s.settings,club:'Delete usage QA',key:'QA cabinet',km:1000};
 s.password=hash('Delete-Associate-QA-2026');s.committeePassword=hash('Delete-Committee-QA-2026');
 const schema=readFileSync('drizzle/0000_rapid_mole_man.sql','utf8').replaceAll('CREATE TABLE','CREATE TABLE IF NOT EXISTS');
 writeFileSync('outputs/delete-usage-qa.sql',schema+"\nINSERT OR REPLACE INTO club_state(id,version,data) VALUES(1,1,'"+JSON.stringify(s).replaceAll("'","''")+"');");
 console.log('Isolated usage-deletion seed prepared.');
}else{
 const base='http://127.0.0.1:5174';let cookie='',version;
 async function get(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
 async function post(body,status=200){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await get();return d;}
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Lisbon'}),people=[{name:'Ana',role:'pilot'}];
 async function book(title,type='lifts'){await post({action:'book',type,title,organiser:'Ana',start:day,end:day});return (await get()).usages.at(-1).id;}
 const remove=(id,extra={})=>post({action:'deleteUsage',id,confirm:true,...extra});
 const balance=s=>(s.cashMovements||[]).reduce((sum,m)=>sum+m.cents,0);
 await post({action:'deleteUsage',id:'missing',confirm:true},401);
 await post({action:'login',password:'Delete-Associate-QA-2026'});const associate=cookie;assert.equal((await get()).settings.club,'Delete usage QA');
 const source=await book('Cash source');await post({action:'start',id:source,km:1000});await post({action:'lift',id:source,people});
 let u=(await get()).usages.at(-1);await post({action:'liftPayment',id:source,liftId:u.lifts[0].id,name:'Ana',method:'cash'});
 await post({action:'fuel',id:source,cents:200,vanCashCents:200,litres:null,km:1005});await post({action:'finish',id:source,km:1010,key:'QA cabinet'});
 const spender=await book('Fuel spender');await post({action:'start',id:spender,km:1010});await post({action:'lift',id:spender,people});
 await post({action:'fuel',id:spender,cents:300,vanCashCents:300,litres:null,km:1015});await post({action:'finish',id:spender,km:1020,key:'QA cabinet'});
 await post({action:'deleteUsage',id:source,confirm:true},403);let before=await get();
 await post({action:'login',profile:'committee',password:'Delete-Committee-QA-2026'});const committee=cookie;
 await post({action:'deleteUsage',id:source,confirm:true},400);assert.deepEqual((await get()).usages,before.usages);
 await post({action:'deleteUsage',id:spender,confirm:false},400);
 await post({action:'deleteUsage',id:spender,confirm:true,version:version-1},409);
 await remove(spender);assert.equal(balance(await get()),300);await remove(source);let state=await get();assert.equal(balance(state),0);assert.deepEqual(state.usages,[]);assert.deepEqual(state.cashMovements,[]);assert.equal(state.settings.km,1020);
 await post({action:'deleteUsage',id:source,confirm:true},400);
 const active=await book('Active test');await post({action:'start',id:active,km:1020});await remove(active);assert.equal((await get()).usages.some(u=>u.status==='active'),false);
 const cancelled=await book('Cancelled test');await post({action:'cancel',id:cancelled});await remove(cancelled);
 const booked=await book('Booking test');await remove(booked);
 const trip=await book('Trip test','trip');await post({action:'start',id:trip,km:1020,people,driverFee:0});await post({action:'finish',id:trip,km:1040,key:'QA cabinet'});await post({action:'paid',id:trip,name:'Ana'});await remove(trip);
 // Leave disposable examples for browser QA in both modes and cancelled bookings.
 const demo=await book('Eliminar · concluída');await post({action:'start',id:demo,km:1040});await post({action:'lift',id:demo,people});
 u=(await get()).usages.at(-1);await post({action:'liftPayment',id:demo,liftId:u.lifts[0].id,name:'Ana',method:'raffle'});await post({action:'fuel',id:demo,payer:'Ana',cents:1000,vanCashCents:0,litres:5,km:1050});await post({action:'finish',id:demo,km:1060,key:'QA cabinet'});
 const cancelDemo=await book('Eliminar · cancelada');await post({action:'cancel',id:cancelDemo});
 const tripDemo=await book('Eliminar · viagem','trip');await post({action:'start',id:tripDemo,km:1060,people,driverFee:0});await post({action:'finish',id:tripDemo,km:1100,key:'QA cabinet'});
 cookie=associate;await get();await post({action:'deleteUsage',id:demo,confirm:true},403);cookie=committee;
 console.log('PASS: committee-only deletion, explicit confirmation, stale/missing rejection, cash dependencies, linked record removal, preserved settings, both modes and every status. Disposable examples ready for browser QA.');
}
