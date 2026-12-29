import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,type Usage} from '../lib/model.ts';
import {cashBalance} from '../lib/cash.ts';
import {removeUsage} from '../lib/usages.ts';

const usage=(id:string):Usage=>({id,type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-06',end:'2026-12-06',status:'completed',entryKm:1000,exitKm:1100,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},lifts:[{id:'one',at:'',people:[{name:'Ana',role:'pilot'}],payments:[{name:'Ana',method:'raffle',at:''}]}],fuels:[{id:'fuel',at:'',payer:'Ana',cents:1000,vanCashCents:200,litres:5,km:1050,reimbursed:true,note:''}],paid:[],note:'',extraTrip:{origin:'Sede',people:[{name:'Ana',role:'pilot'}],arrivalKm:1020,returnKm:1080,driverFee:0,paid:['Ana']}});

test('deletion removes all usage records and linked cash entries while preserving other records and settings',()=>{
 const s=initialState(),keep=usage('keep');s.usages=[usage('delete'),keep];s.settings.km=1100;s.settings.key='Bruno';s.passengerNames=['Ana'];s.password='hash';s.committeePassword='committee';
 s.cashMovements=[{id:'initial',at:'',kind:'adjustment',cents:1000},{id:'lift',at:'',kind:'lift-payment',usageId:'delete',liftId:'one',cents:500},{id:'fuel',at:'',kind:'fuel',usageId:'delete',fuelId:'fuel',cents:-200},{id:'correction',at:'',kind:'fuel-correction',usageId:'delete',fuelId:'fuel',cents:100},{id:'other',at:'',kind:'fuel',usageId:'keep',cents:-100}];
 const before=structuredClone(s);removeUsage(s,'delete');
 assert.deepEqual(s.usages,[keep]);assert.deepEqual(s.settings,before.settings);assert.deepEqual(s.passengerNames,before.passengerNames);assert.equal(s.password,'hash');assert.equal(s.committeePassword,'committee');
 assert.deepEqual(s.cashMovements,before.cashMovements!.filter(m=>!m.usageId||m.usageId==='keep'));assert.equal(cashBalance(s),900);
});

test('deletion rejects cash received here that has already been spent by another usage, without mutation',()=>{
 const s=initialState();s.usages=[usage('source'),usage('spender')];s.cashMovements=[{id:'cash',at:'',kind:'lift-payment',cents:500,usageId:'source'},{id:'fuel',at:'',kind:'fuel',cents:-500,usageId:'spender'}];
 const before=structuredClone(s);assert.throws(()=>removeUsage(s,'source'),/negative/);assert.deepEqual(s,before);
 removeUsage(s,'spender');assert.equal(cashBalance(s),500);removeUsage(s,'source');assert.equal(cashBalance(s),0);assert.deepEqual(s.usages,[]);
});

test('all statuses and both usage modes can be deleted without requiring a cash ledger',()=>{
 for(const status of ['booked','active','completed','cancelled'] as const)for(const type of ['lifts','trip'] as const){
  const s=initialState();s.usages=[{...usage('test'),status,type}];removeUsage(s,'test');assert.deepEqual(s.usages,[]);assert.equal(s.cashMovements,undefined);
 }
});

test('unknown and repeated deletion leave the state untouched',()=>{
 const s=initialState();s.usages=[usage('test')];const before=structuredClone(s);
 assert.throws(()=>removeUsage(s,'missing'),/not found/);assert.deepEqual(s,before);removeUsage(s,'test');
 const after=structuredClone(s);assert.throws(()=>removeUsage(s,'test'),/not found/);assert.deepEqual(s,after);
});
