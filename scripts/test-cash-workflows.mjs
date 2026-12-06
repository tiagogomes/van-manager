import assert from 'node:assert/strict';
import {bookingDay} from '../lib/bookings.ts';
import {cashBalance,reimbursementDue,liftPayment} from '../lib/cash.ts';
import {charges} from '../lib/model.ts';
const base=process.env.TEST_BASE_URL||'http://localhost:5173';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Local QA only.');
let cookie='',version;
async function read(member=true){const r=await fetch(base+'/api/club',{headers:member?{Cookie:cookie,'X-Van-Language':'en'}:{}});assert.equal(r.status,200);const d=await r.json();if(member)version=d.version;return d;}
async function request(body){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,...d};}
async function post(body,status=200){const d=await request(body);assert.equal(d.status,status,JSON.stringify(d));if(status===200)await read();return d;}
await post({action:'login',password:'Temporary-QA-password-2026'});
let state=await read();assert.equal(state.settings.club,'QA Flight Club');assert.equal(cashBalance(state),0);
const today=bookingDay(new Date().toISOString());
async function book(type,title){await post({action:'book',type,title,organiser:'Ana',start:today,end:today});state=await read();return state.usages.at(-1);}
const u=await book('lifts','QA Subidas e pagamentos');await post({action:'start',id:u.id,km:1110});
await post({action:'lift',id:u.id,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'pilot'},{name:'Duarte',role:'driver'},{name:'Eva',role:'supporter'}]});
state=await read();const first=state.usages.at(-1).lifts[0];
const pay=(liftId,name,method)=>post({action:'liftPayment',id:u.id,liftId,name,method});
await pay(first.id,'Ana','cash');assert.equal(cashBalance(await read()),500);await pay(first.id,'Ana','cash');assert.equal(cashBalance(await read()),500);
await pay(first.id,'Bruno','raffle');assert.equal(cashBalance(await read()),500);
await post({action:'liftPayment',id:u.id,liftId:first.id,name:'Duarte',method:'cash'},400);
await post({action:'fuel',id:u.id,cents:300,vanCashCents:300,litres:null,km:1115,note:'QA cash fuel'});
state=await read();let current=state.usages.at(-1);assert.equal(cashBalance(state),200);assert.equal(reimbursementDue(current.fuels[0]),0);
await post({action:'reimburse',id:u.id,fuelId:current.fuels[0].id},400);
await post({action:'fuel',id:u.id,payer:'Carla',cents:600,vanCashCents:200,litres:4,km:1116,note:'QA split fuel'});
state=await read();current=state.usages.at(-1);const splitId=current.fuels[1].id;assert.equal(cashBalance(state),0);assert.equal(reimbursementDue(current.fuels[1]),400);
await post({action:'liftPayment',id:u.id,liftId:first.id,name:'Ana',method:'unpaid'},400);
state=await read();current=state.usages.at(-1);assert.equal(liftPayment(current,current.lifts[0],'Ana').method,'cash');
await post({action:'fuel',id:u.id,payer:'Carla',cents:500,vanCashCents:1,litres:null,km:1117},400);
await post({action:'fuel',id:u.id,payer:'Carla',cents:500,vanCashCents:501,litres:null,km:1117},400);
await post({action:'paid',id:u.id,name:'Carla'},400);
await post({action:'lift',id:u.id,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Duarte',role:'driver'}]});
state=await read();current=state.usages.at(-1);const second=current.lifts[1];assert.equal(liftPayment(current,second,'Ana').method,'unpaid');assert.equal(charges(current).people.find(p=>p.name==='Ana').dueCents,500);
await pay(second.id,'Ana','cash');await post({action:'finish',id:u.id,km:1120,key:'QA cabinet'});await pay(second.id,'Bruno','cash');assert.equal(cashBalance(await read()),1000);
const trip=await book('trip','QA Viagem usa caixa');await post({action:'start',id:trip.id,km:1120,people:[{name:'Fred',role:'pilot'}],driverFee:0});
await post({action:'fuel',id:trip.id,cents:700,vanCashCents:700,litres:null,km:1121});assert.equal(cashBalance(await read()),300);
const raceVersion=version,raceFuel={action:'fuel',id:trip.id,cents:250,vanCashCents:250,litres:null,km:1123,version:raceVersion};
const race=await Promise.all([request(raceFuel),request(raceFuel)]);assert.equal(race.filter(r=>r.status===200).length,1,JSON.stringify(race));assert.equal(cashBalance(await read()),50);assert.equal((await read()).usages.at(-1).fuels.length,2);
await post({action:'reimburse',id:u.id,fuelId:splitId});assert.equal((await read()).usages.find(x=>x.id===u.id).fuels.find(f=>f.id===splitId).reimbursed,true);
await post({action:'cashCount',balance:100,note:'QA physical cash count'});assert.equal(cashBalance(await read()),100);
await post({action:'cashCount',balance:-1,note:'Invalid count'},400);
await post({action:'finish',id:trip.id,km:1130,key:'QA cabinet'});
const preview=await book('lifts','QA Subidas de hoje');await post({action:'start',id:preview.id,km:1130});await post({action:'lift',id:preview.id,people:[{name:'João',role:'pilot'},{name:'Maria',role:'pilot'},{name:'Pedro',role:'pilot'},{name:'Duarte',role:'driver'}]});state=await read();const previewLift=state.usages.at(-1).lifts[0];await post({action:'liftPayment',id:preview.id,liftId:previewLift.id,name:'João',method:'cash'});await post({action:'liftPayment',id:preview.id,liftId:previewLift.id,name:'Maria',method:'raffle'});
const publicData=await read(false);assert.equal(publicData.cashMovements,undefined);assert.equal(publicData.usages,undefined);assert.equal(publicData.settings,undefined);
console.log('PASS: live per-lift payments, raffle tickets, idempotent cash receipts, exempt roles, full/split van-funded fuel, real reimbursements, spent-cash correction guard, carryover, concurrent overspend prevention, cash reconciliation and public privacy. Local QA usage remains active for browser checks.');

