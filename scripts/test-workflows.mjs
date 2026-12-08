import assert from 'node:assert/strict';
import {bookingDay} from '../lib/bookings.ts';
const base=process.env.TEST_BASE_URL||'http://localhost:5173';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Workflow checks are restricted to a disposable local preview.');
let cookie='',version;
async function read(member=true){const r=await fetch(base+'/api/club',{headers:member?{Cookie:cookie}:{}});const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));if(member)version=d.version;return d;}
async function post(body,status=200,extra={}){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Cookie:cookie,...extra},body:JSON.stringify({version,...body})});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];if(r.ok)await read();return d;}
const start=bookingDay(new Date().toISOString()),end=start;
const pub=await read(false);assert.equal(pub.setup,true,'Run only against a fresh disposable local database.');assert.equal(pub.settings,undefined);
const signin=await fetch(base+'/signin-with-chatgpt?return_to=/',{redirect:'manual'});cookie=signin.headers.get('set-cookie').split(';')[0];
await post({action:'setup',club:'QA Flight Club',key:'QA clubhouse',km:1000,password:'Temporary-QA-password-2026'},200,{'oai-authenticated-user-id':'local_qa'});
await post({action:'book',type:'trip',title:'QA mountain trip',organiser:'Ana',start,end});
let state=await read(),trip=state.usages[0],stale=version;
await post({action:'book',type:'lifts',title:'Overlap',organiser:'Bruno',start,end},400);
await post({action:'start',id:trip.id,km:999,people:[{name:'Ana',role:'pilot'}],driverFee:0},400);
await post({action:'start',id:trip.id,km:1000,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}],driverFee:2000});
const publicActive=await read(false);assert.equal(publicActive.status,'in use');assert.equal(publicActive.usages,undefined);assert.equal(publicActive.settings,undefined);
await post({action:'fuel',id:trip.id,payer:'Ana',cents:5000,litres:30,km:1050,note:'QA receipt'});
await post({action:'finish',id:trip.id,km:1049,key:'QA cabinet'},400);
await post({action:'finish',id:trip.id,km:1100,key:'QA cabinet'});
state=await read();assert.equal(state.settings.key,'QA cabinet');assert.equal(state.settings.km,1100);assert.equal(state.usages[0].status,'completed');
await post({action:'paid',id:trip.id,name:'Ana'});
state=await read();assert.deepEqual(state.usages[0].paid,['Ana']);assert.equal(state.usages[0].fuels[0].reimbursed,false);
await post({action:'reimburse',id:trip.id,fuelId:state.usages[0].fuels[0].id});
await post({action:'book',version:stale,type:'lifts',title:'Stale update',organiser:'Ana',start,end},409);
await post({action:'book',type:'lifts',title:'QA local lifts',organiser:'Ana',start,end});
state=await read();const lift=state.usages.at(-1);
await post({action:'start',id:lift.id,km:1100});
await post({action:'lift',id:lift.id,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'driver'},{name:'Carla',role:'driver'}]},400);
await post({action:'lift',id:lift.id,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'driver'},{name:'Carla',role:'supporter'}]});
await post({action:'finish',id:lift.id,km:1110,key:''});
state=await read();assert.equal(state.settings.key,'QA cabinet');assert.equal(state.usages.at(-1).lifts.length,1);
await post({action:'logout'});
assert.equal((await read(false)).member,false);
await post({action:'login',password:'incorrect'},401);
await post({action:'login',password:'Temporary-QA-password-2026'});
assert.equal((await read()).member,true);
const csrf=await fetch(base+'/api/club',{method:'POST',headers:{Origin:'https://other.invalid','Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action:'book'})});assert.equal(csrf.status,403);
console.log('PASS: setup, authentication, public privacy, booking conflicts, stale writes, odometers, trip, lift roles, fuel, key handover, paid and reimbursed states, CSRF. Local QA records remain for visual inspection.');


