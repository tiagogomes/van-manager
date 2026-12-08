import {test} from 'node:test';
import assert from 'node:assert/strict';
import {charges,extraTripCharges,initialState,report,type Usage} from '../lib/model.ts';
function usage():Usage{return {id:'extra',type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-08',end:'2026-12-08',status:'completed',entryKm:1000,exitKm:1110,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},paid:[],fuels:[],note:'',extraTrip:{origin:'Sede',arrivalKm:1040,returnKm:1070,people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}],driverFee:600,paid:[]},lifts:[{id:'one',at:'2026-12-08T11:00:00Z',people:[{name:'Ana',role:'pilot'},{name:'Carla',role:'pilot'},{name:'Duarte',role:'driver'}],payments:[{name:'Ana',method:'raffle',at:''},{name:'Carla',method:'cash',at:''}]},{id:'two',at:'2026-12-08T12:00:00Z',people:[{name:'Bruno',role:'pilot'},{name:'Ana',role:'driver'},{name:'Carla',role:'supporter'}]}]};}
test('only outbound and return kilometres are split among the extra-trip group',()=>{
 const u=usage(),e=extraTripCharges(u)!;
 assert.deepEqual([e.outbound,e.inbound,e.distance,e.fuel,e.wear,e.driverFee,e.total],[40,40,80,1440,960,600,3000]);
 assert.deepEqual(e.people.map(p=>[p.name,p.cents]),[['Ana',1500],['Bruno',1500]]);
 const c=charges(u);assert.equal(c.total,4000);assert.deepEqual(c.people.map(p=>[p.name,p.cents,p.dueCents]),[['Ana',1500,1500],['Carla',500,0],['Bruno',2000,2000]]);
 assert.equal(c.raffleTickets,1);assert.equal(c.people.reduce((sum,p)=>sum+p.cashCents,0),500);
});
test('extra-trip payments do not settle unpaid lifts or create lift cash',()=>{
 const u=usage();u.extraTrip!.paid=['Ana','Bruno'];const c=charges(u);
 assert.equal(c.people.find(p=>p.name==='Ana')!.dueCents,0);
 assert.equal(c.people.find(p=>p.name==='Bruno')!.dueCents,500);
 assert.equal(c.people.find(p=>p.name==='Bruno')!.cashCents,0);
 assert.equal(c.raffleTickets,1);
});
test('all-pilot lifts charge everyone while an extra trip with no designated driver splits among everyone',()=>{
 const u=usage();u.lifts=[{id:'everyone-flies',at:'2026-12-08T11:00:00Z',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'pilot'}]}];
 u.extraTrip!.people.forEach(p=>p.role='pilot');u.extraTrip!.driverFee=0;
 const e=extraTripCharges(u)!;assert.equal(e.driver,undefined);assert.deepEqual(e.people.map(p=>p.cents),[800,800,800]);
 const c=charges(u);assert.equal(c.total,3900);assert.deepEqual(c.people.map(p=>p.cents),[1300,1300,1300]);
 assert.match(report(u,initialState().settings,'en'),/pilots must arrange to retrieve the van from the top/);
 assert.match(report(u,initialState().settings),/pilotos têm de combinar a recolha da carrinha no topo/);
});
test('without an extra-trip driver everyone in that group shares exact rounded costs',()=>{
 const u=usage();u.extraTrip!.people.forEach(p=>p.role='pilot');u.extraTrip!.driverFee=1;u.exitKm=1111;u.rates={lift:500,fuel:18.5,usage:12.5};
 const e=extraTripCharges(u)!;assert.equal(e.total,2513);assert.deepEqual(e.people.map(p=>p.cents),[838,838,837]);assert.equal(e.driver,undefined);
});
test('an optional trip can have no lifts and still charge its own passengers',()=>{
 const u=usage();u.lifts=[];assert.equal(charges(u).total,3000);assert.equal(charges(u).raffleTickets,0);
 delete u.extraTrip;assert.equal(charges(u).total,0);assert.equal(extraTripCharges(u),undefined);
});
test('active extra-trip charges include recorded outward distance without inventing return kilometres',()=>{
 const u=usage();u.status='active';u.exitKm=null;u.extraTrip!.returnKm=null;
 assert.equal(extraTripCharges(u)!.distance,40);assert.equal(extraTripCharges(u)!.total,1800);
});
test('both report languages identify the separate group, odometers and trip/lift payments',()=>{
 const u=usage();for(const lang of ['pt-PT','en'] as const){const text=report(u,initialState().settings,lang);assert.match(text,/1000 → 1040 \/ 1070 → 1110/);assert.match(text,/80 km/);assert.match(text,/Ana:.*15[,.]00/);assert.match(text,lang==='en'?/Extra return trip/:/Deslocação adicional/);assert.match(text,lang==='en'?/Mountain lift kilometres are excluded/:/quilómetros das subidas estão excluídos/);}
});
