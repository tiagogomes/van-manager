import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,charges,type Usage} from '../lib/model.ts';
import {setLiftPayment,liftPayment,cashBalance} from '../lib/cash.ts';
import {updateLiftPeople} from '../lib/lifts.ts';
function fixture(){const s=initialState();const u:Usage={id:'u',type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-08',end:'2026-12-08',status:'active',entryKm:1000,exitKm:null,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},paid:[],fuels:[],note:'',lifts:[{id:'one',at:'original-time',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}]},{id:'two',at:'other-time',people:[{name:'Ana',role:'pilot'}]}],extraTrip:{origin:'Sede',people:[{name:'Ana',role:'pilot'}],arrivalKm:1040,returnKm:null,driverFee:0,paid:[]}};s.usages=[u];return {s,u};}
test('adding a passenger preserves settled payments, timestamp, other lifts and the extra-trip group',()=>{
 const {s,u}=fixture();setLiftPayment(s,u,'one','Ana','cash');setLiftPayment(s,u,'one','Bruno','raffle','Ticket 1');
 const payments=JSON.stringify(u.lifts[0].payments),other=JSON.stringify(u.lifts[1]),extra=JSON.stringify(u.extraTrip),ledger=JSON.stringify(s.cashMovements);
 updateLiftPeople(u,'one',[...u.lifts[0].people,{name:'Guest Rita',role:'pilot'}]);
 assert.equal(JSON.stringify(u.lifts[0].payments!.slice(0,2)),payments);assert.equal(liftPayment(u,u.lifts[0],'Guest Rita').method,'unpaid');
 assert.equal(u.lifts[0].at,'original-time');assert.equal(JSON.stringify(u.lifts[1]),other);assert.equal(JSON.stringify(u.extraTrip),extra);assert.equal(JSON.stringify(s.cashMovements),ledger);
});
test('an unpaid passenger can be removed or changed to an exempt role and charges recalculate',()=>{
 const {u}=fixture();updateLiftPeople(u,'one',[{name:'Ana',role:'pilot'},{name:'Bruno',role:'supporter'}]);
 assert.equal(charges(u).people.some(p=>p.name==='Bruno'),false);assert.equal(u.lifts[0].people.length,2);
});
test('paid cash, raffle and legacy pilots cannot be silently removed or changed to an exempt role',()=>{
 for(const method of ['cash','raffle','legacy'] as const){const {s,u}=fixture();if(method==='legacy')u.paid=['Ana'];else setLiftPayment(s,u,'one','Ana',method);
  const before=JSON.stringify(s);
  assert.throws(()=>updateLiftPeople(u,'one',u.lifts[0].people.filter(p=>p.name!=='Ana')),/return any cash or raffle ticket/);
  assert.throws(()=>updateLiftPeople(u,'one',u.lifts[0].people.map(p=>p.name==='Ana'?{...p,role:'supporter'}:p)),/return any cash or raffle ticket/);
  assert.equal(JSON.stringify(s),before);
 }
});
test('after correcting a payment to unpaid, removing the passenger leaves no stale ticket or payment',()=>{
 const {s,u}=fixture();setLiftPayment(s,u,'one','Ana','raffle');setLiftPayment(s,u,'one','Ana','unpaid');
 updateLiftPeople(u,'one',u.lifts[0].people.filter(p=>p.name!=='Ana'));assert.equal(u.lifts[0].payments!.some(p=>p.name==='Ana'),false);assert.equal(charges(u).raffleTickets,0);assert.equal(cashBalance(s),0);
});
test('adding a legacy-paid name or promoting an exempt person starts that lift unpaid',()=>{
 const {u}=fixture();u.paid=['Carla','Guest Rita'];updateLiftPeople(u,'one',[{name:'Ana',role:'pilot'},{name:'Carla',role:'pilot'},{name:'Guest Rita',role:'pilot'}]);
 for(const name of ['Carla','Guest Rita'])assert.equal(liftPayment(u,u.lifts[0],name).method,'unpaid');
});
test('removing the non-flying driver permits an all-pilot lift with unchanged pilot payments',()=>{
 const {s,u}=fixture();setLiftPayment(s,u,'one','Ana','cash');updateLiftPeople(u,'one',u.lifts[0].people.filter(p=>p.role!=='driver'));
 assert.equal(u.lifts[0].people.every(p=>p.role==='pilot'),true);assert.equal(liftPayment(u,u.lifts[0],'Ana').method,'cash');assert.equal(cashBalance(s),500);
});
test('completed lift records can be corrected; booked, cancelled, trip and missing lift edits fail',()=>{
 const {u}=fixture();u.status='completed';assert.doesNotThrow(()=>updateLiftPeople(u,'one',u.lifts[0].people));
 for(const status of ['booked','cancelled'] as const){u.status=status;assert.throws(()=>updateLiftPeople(u,'one',u.lifts[0].people),/active or completed/);}
 u.status='active';assert.throws(()=>updateLiftPeople(u,'missing',[]),/Lift not found/);u.type='trip';assert.throws(()=>updateLiftPeople(u,'one',u.lifts[0].people),/active or completed/);
});
