import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extraTripCharges,charges,initialState,report,type Usage} from '../lib/model.ts';
import {updateExtraTripPeople} from '../lib/extra-trip.ts';

const usage=():Usage=>({id:'day',type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-06',end:'2026-12-06',status:'completed',entryKm:1000,exitKm:1110,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},lifts:[{id:'one',at:'',people:[{name:'Ana',role:'pilot'},{name:'Carla',role:'pilot'}],payments:[{name:'Ana',method:'cash',at:''},{name:'Carla',method:'raffle',at:''}]}],fuels:[{id:'f',at:'',payer:'Ana',cents:1000,vanCashCents:0,litres:null,km:1050,reimbursed:false,note:''}],paid:[],note:'',extraTrip:{origin:'Sede',arrivalKm:1040,returnKm:1070,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}],driverFee:600,paid:[]}});

test('adding or removing extra-trip passengers recalculates shares and preserves lifts, fuel and readings',()=>{
 const u=usage(),before=structuredClone(u),people=[...u.extraTrip!.people,{name:'Guest Rita',role:'pilot' as const}];
 updateExtraTripPeople(u,people,600);assert.deepEqual(extraTripCharges(u)!.people.map(p=>p.cents),[1000,1000,1000]);
 assert.deepEqual(u.lifts,before.lifts);assert.deepEqual(u.fuels,before.fuels);assert.deepEqual(u.rates,before.rates);
 assert.equal(u.entryKm,before.entryKm);assert.equal(u.exitKm,before.exitKm);assert.equal(u.extraTrip!.arrivalKm,1040);assert.equal(u.extraTrip!.returnKm,1070);assert.equal(u.extraTrip!.origin,'Sede');
 assert.equal(charges(u).raffleTickets,1);assert.equal(charges(u).people.find(p=>p.name==='Ana')!.cashCents,500);
 updateExtraTripPeople(u,people.filter(p=>p.name!=='Bruno'),600);assert.deepEqual(extraTripCharges(u)!.people.map(p=>p.cents),[1500,1500]);
 assert.match(report(u,initialState().settings,'en'),/Guest Rita/);
});

test('an active group can be changed outbound, at the site and during the return',()=>{
 for(const [arrivalKm,returnKm] of [[null,null],[1040,null],[1040,1070]]){
  const u=usage();u.status='active';u.exitKm=null;Object.assign(u.extraTrip!,{arrivalKm,returnKm});
  updateExtraTripPeople(u,[...u.extraTrip!.people,{name:'Guest',role:'pilot'}],600);assert.equal(u.extraTrip!.people.length,4);
 }
});

test('settled passengers cannot be removed, renamed, made free or silently repriced',()=>{
 for(const change of ['remove','rename','driver','add','fee'] as const){
  const u=usage();u.extraTrip!.paid=['Ana'];const before=structuredClone(u);
  let people=u.extraTrip!.people.map(p=>({...p}));
  if(change==='remove')people=people.filter(p=>p.name!=='Ana');
  if(change==='rename')people[0].name='Another Ana';
  if(change==='driver'){people[0].role='driver';people[2].role='pilot';}
  if(change==='add')people.push({name:'Guest',role:'pilot'});
  assert.throws(()=>updateExtraTripPeople(u,people,change==='fee'?601:600),/settled/);assert.deepEqual(u,before);
 }
});

test('unchanged settled shares survive roster edits, and new passengers cannot inherit stale paid flags',()=>{
 const u=usage();u.extraTrip!.paid=['Ana','Guest Rita'];
 const people=u.extraTrip!.people.map(p=>p.name==='Bruno'?{...p,name:'Guest Rita'}:p);
 updateExtraTripPeople(u,people,600);assert.deepEqual(u.extraTrip!.paid,['Ana']);
 assert.equal(extraTripCharges(u)!.people.find(p=>p.name==='Ana')!.paid,true);assert.equal(extraTripCharges(u)!.people.find(p=>p.name==='Guest Rita')!.paid,false);
});

test('paid driver payouts cannot be reassigned or changed until resolved',()=>{
 for(const change of ['driver','fee']){
  const u=usage();u.extraTrip!.driverPaid=true;const before=structuredClone(u);
  const people=u.extraTrip!.people.map(p=>p.role==='driver'&&change==='driver'?{...p,name:'Duarte'}:p);
  assert.throws(()=>updateExtraTripPeople(u,people,change==='fee'?700:600),/driver is already paid/);assert.deepEqual(u,before);
 }
 const u=usage();u.extraTrip!.driverPaid=true;updateExtraTripPeople(u,[...u.extraTrip!.people,{name:'Guest',role:'pilot'}],600);assert.equal(u.extraTrip!.driverPaid,true);
 u.extraTrip!.driverPaid=false;updateExtraTripPeople(u,u.extraTrip!.people.map(p=>p.role==='driver'?{...p,name:'Duarte'}:p),700);assert.equal(u.extraTrip!.driverPaid,false);
});

test('without a designated driver everyone shares the cost and no driver fee is accepted',()=>{
 const u=usage(),people=u.extraTrip!.people.map(p=>({...p,role:'pilot' as const})),before=structuredClone(u);
 assert.throws(()=>updateExtraTripPeople(u,people,600),/requires a designated driver/);assert.deepEqual(u,before);
 updateExtraTripPeople(u,people,0);assert.equal(extraTripCharges(u)!.driver,undefined);assert.deepEqual(extraTripCharges(u)!.people.map(p=>p.cents),[800,800,800]);
});

test('missing extra trips, wrong mode/status and invalid fees cannot be edited',()=>{
 for(const changes of [{type:'trip'},{status:'booked'},{status:'cancelled'},{extraTrip:undefined}] as Partial<Usage>[]){
  const u={...usage(),...changes},before=structuredClone(u);assert.throws(()=>updateExtraTripPeople(u,[{name:'Ana',role:'pilot'}],0));assert.deepEqual(u,before);
 }
 for(const fee of [-1,0.5,NaN,1000001]){const u=usage(),before=structuredClone(u);assert.throws(()=>updateExtraTripPeople(u,u.extraTrip!.people,fee));assert.deepEqual(u,before);}
});
