import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addExtraTrip} from '../lib/extra-trip.ts';
import {charges,extraTripCharges,initialState,report,type Usage,type ExtraTrip} from '../lib/model.ts';
import {cashBalance,setLiftPayment} from '../lib/cash.ts';

const trip=():ExtraTrip=>({origin:'Sede',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'}],driverFee:0,arrivalKm:1040,returnKm:null,paid:[]});
const usage=():Usage=>({id:'day',type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-08',end:'2026-12-08',status:'active',entryKm:1000,exitKm:null,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},lifts:[{id:'one',at:'',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'}]}],fuels:[],paid:[],note:''});

test('adding a trip after paid lifts preserves cash, tickets, rosters and odometers',()=>{
 const u=usage(),s=initialState();s.usages=[u];
 setLiftPayment(s,u,'one','Ana','cash');setLiftPayment(s,u,'one','Bruno','raffle');
 const lifts=structuredClone(u.lifts),ledger=structuredClone(s.cashMovements),settings=structuredClone(s.settings);
 addExtraTrip(u,trip());
 assert.deepEqual(u.lifts,lifts);assert.deepEqual(s.cashMovements,ledger);assert.deepEqual(s.settings,settings);
 assert.equal(cashBalance(s),500);assert.equal(charges(u).raffleTickets,1);
 assert.equal(u.entryKm,1000);assert.equal(u.exitKm,null);assert.deepEqual(u.extraTrip!.paid,[]);
 assert.equal(extraTripCharges(u)!.distance,40);
});

test('a completed day can gain a separate trip, excluding mountain distance',()=>{
 const u=usage();u.status='completed';u.exitKm=1110;u.paid=['Ana'];
 addExtraTrip(u,{...trip(),returnKm:1070});
 assert.equal(extraTripCharges(u)!.distance,80);assert.equal(extraTripCharges(u)!.total,2400);
 assert.equal(charges(u).people.find(p=>p.name==='Ana')!.dueCents,1200);
 assert.match(report(u,initialState().settings,'en'),/1000 → 1040 \/ 1070 → 1110/);
 assert.deepEqual(u.paid,['Ana']);assert.equal(u.status,'completed');
});

test('before arrival a day without lifts can attach a trip without a reading',()=>{
 const u=usage();u.lifts=[];addExtraTrip(u,{...trip(),arrivalKm:null});
 assert.equal(u.extraTrip!.arrivalKm,null);assert.equal(extraTripCharges(u)!.distance,0);
});

test('historical arrival can precede a later fuel filling',()=>{
 const u=usage();u.fuels=[{id:'fuel',payer:'Ana',cents:1000,km:1060,litres:null,at:'',reimbursed:false,note:''}];
 addExtraTrip(u,trip());assert.equal(u.extraTrip!.arrivalKm,1040);
});

test('missing, out-of-order and out-of-range readings reject without mutation',()=>{
 for(const [changes,readings] of [
  [{},{arrivalKm:null}],
  [{},{arrivalKm:999}],
  [{},{arrivalKm:1040.5}],
  [{},{returnKm:1030}],
  [{status:'completed',exitKm:1110},{returnKm:null}],
  [{status:'completed',exitKm:1110},{returnKm:1111}],
  [{status:'completed',exitKm:1110},{arrivalKm:1111,returnKm:1111}],
  [{entryKm:null},{}],
 ] as [Partial<Usage>,Partial<ExtraTrip>][]){
  const u={...usage(),...changes},before=structuredClone(u);
  assert.throws(()=>addExtraTrip(u,{...trip(),...readings}));assert.deepEqual(u,before);
 }
});

test('booked, cancelled, trip-mode and duplicate extra trips are rejected',()=>{
 for(const changes of [{status:'booked'},{status:'cancelled'},{type:'trip'},{extraTrip:trip()}] as Partial<Usage>[]){
  const u={...usage(),...changes},before=structuredClone(u);
  assert.throws(()=>addExtraTrip(u,trip()));assert.deepEqual(u,before);
 }
});
