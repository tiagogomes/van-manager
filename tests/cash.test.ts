import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,charges,report,type Usage,type Fuel} from '../lib/model.ts';
import {cashBalance,liftPayment,reimbursementDue,setLiftPayment,spendVanCash} from '../lib/cash.ts';

function fixture(){const state=initialState();const usage:Usage={id:'u',type:'lifts',title:'Local flying',organiser:'Ana',start:'2026-12-06',end:'2026-12-06',status:'active',entryKm:1000,exitKm:null,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},lifts:[{id:'one',at:'2026-12-06T10:00:00Z',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'driver'},{name:'Carla',role:'supporter'}]},{id:'two',at:'2026-12-06T12:00:00Z',people:[{name:'Ana',role:'pilot'},{name:'Bruno',role:'pilot'},{name:'Carla',role:'driver'}]}],fuels:[],paid:[],note:''};state.usages.push(usage);return {state,usage};}
const fuel=(partial:Partial<Fuel>={}):Fuel=>({id:'f',at:'2026-12-06T13:00:00Z',payer:'Ana',cents:1000,vanCashCents:0,litres:5,km:1010,reimbursed:false,note:'',...partial});

test('one cash payment settles only that lift, and repeated saves never add cash twice',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');
 let ana=charges(usage).people.find(p=>p.name==='Ana')!;
 assert.equal(ana.cents,1000);assert.equal(ana.paidCents,500);assert.equal(ana.dueCents,500);assert.equal(ana.paid,false);assert.equal(cashBalance(state),500);
 setLiftPayment(state,usage,'one','Ana','cash');assert.equal(cashBalance(state),500);assert.equal(state.cashMovements?.length,1);
 setLiftPayment(state,usage,'two','Ana','raffle','Ticket 12');ana=charges(usage).people.find(p=>p.name==='Ana')!;
 assert.equal(ana.dueCents,0);assert.equal(ana.cashCents,500);assert.equal(ana.raffleTickets,1);assert.equal(ana.paid,true);assert.equal(cashBalance(state),500);
 assert.equal(liftPayment(usage,usage.lifts[1],'Ana').reference,'Ticket 12');
});
test('raffle tickets settle lifts without generating spendable van cash',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','raffle');
 assert.equal(cashBalance(state),0);assert.equal(charges(usage).people.find(p=>p.name==='Ana')!.dueCents,500);
 assert.throws(()=>spendVanCash(state,usage,fuel({vanCashCents:1})),/not enough cash/);
});
test('one ticket pays one lift with no associated money value, regardless of the cash rate',()=>{
 const {state,usage}=fixture();
 setLiftPayment(state,usage,'one','Ana','raffle');setLiftPayment(state,usage,'two','Ana','raffle');setLiftPayment(state,usage,'two','Bruno','raffle');
 usage.rates.lift=25000;
 const c=charges(usage),ana=c.people.find(p=>p.name==='Ana')!;
 assert.equal(c.raffleTickets,3);assert.equal(c.total,0);assert.equal(ana.raffleTickets,2);assert.equal(ana.cents,0);assert.equal(ana.paidCents,0);assert.equal(ana.dueCents,0);assert.equal(ana.paid,true);
 assert.equal('raffleCents' in ana,false);assert.equal(cashBalance(state),0);
 const text=report(usage,state.settings,'en');assert.match(text,/Ana: 2 raffle tickets/);assert.doesNotMatch(text,/Ana: €/);assert.match(text,/Raffle tickets used: 3/);
});
test('drivers/supporters cannot be charged and booked usages cannot receive payments',()=>{
 const {state,usage}=fixture();for(const name of ['Bruno','Carla','Missing'])assert.throws(()=>setLiftPayment(state,usage,'one',name,'cash'),/pilot not found/);
 usage.status='booked';assert.throws(()=>setLiftPayment(state,usage,'one','Ana','cash'),/active or completed/);
 usage.status='completed';assert.doesNotThrow(()=>setLiftPayment(state,usage,'one','Ana','cash'));
});
test('cash spent on full or split fuel reduces the balance and only the personal advance needs reimbursement',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');setLiftPayment(state,usage,'two','Ana','cash');
 const split=fuel({vanCashCents:600});spendVanCash(state,usage,split);usage.fuels.push(split);
 assert.equal(cashBalance(state),400);assert.equal(reimbursementDue(split),400);
 const full=fuel({id:'full',cents:400,vanCashCents:400});spendVanCash(state,usage,full);usage.fuels.push(full);
 assert.equal(cashBalance(state),0);assert.equal(reimbursementDue(full),0);assert.equal(charges(usage).total,1500);
 assert.equal(reimbursementDue(fuel({vanCashCents:undefined})),1000);
 assert.equal(state.cashMovements?.filter(m=>m.kind==='fuel').reduce((sum,m)=>sum+m.cents,0),-1000);
});
test('the shared balance carries from one usage to another',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');usage.status='completed';
 const next={...usage,id:'next',type:'trip' as const,fuels:[]};state.usages.push(next);
 spendVanCash(state,next,fuel({cents:300,vanCashCents:300}));assert.equal(cashBalance(state),200);
 assert.equal(state.cashMovements?.at(-1)?.usageId,'next');
});
test('corrections reverse available cash and cannot create a negative balance after it has been spent',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');setLiftPayment(state,usage,'one','Ana','raffle');
 assert.equal(cashBalance(state),0);assert.equal(state.cashMovements?.at(-1)?.kind,'lift-correction');
 setLiftPayment(state,usage,'one','Ana','cash');spendVanCash(state,usage,fuel({cents:500,vanCashCents:500}));
 assert.throws(()=>setLiftPayment(state,usage,'one','Ana','unpaid'),/already been spent/);assert.equal(liftPayment(usage,usage.lifts[0],'Ana').method,'cash');assert.equal(cashBalance(state),0);
});
test('legacy paid flags stay settled without inventing cash, and a single legacy payment can be corrected',()=>{
 const {state,usage}=fixture();usage.paid=['Ana'];usage.status='completed';
 assert.equal(charges(usage).people.find(p=>p.name==='Ana')!.dueCents,0);assert.equal(liftPayment(usage,usage.lifts[0],'Ana').method,'legacy');assert.equal(cashBalance(state),0);
 setLiftPayment(state,usage,'one','Ana','unpaid');assert.equal(charges(usage).people.find(p=>p.name==='Ana')!.dueCents,500);assert.equal(cashBalance(state),0);
 assert.equal(liftPayment(usage,usage.lifts[1],'Ana').method,'legacy');
});
test('invalid fuel allocations leave cash untouched',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');
 for(const allocation of [-1,0.5,1001])assert.throws(()=>spendVanCash(state,usage,fuel({vanCashCents:allocation})),/between zero/);
 assert.equal(cashBalance(state),500);
});
test('both report languages distinguish raffle tickets, van cash and the actual reimbursement amount',()=>{
 const {state,usage}=fixture();setLiftPayment(state,usage,'one','Ana','cash');setLiftPayment(state,usage,'two','Ana','raffle');
 const receipt=fuel({vanCashCents:500});spendVanCash(state,usage,receipt);usage.fuels.push(receipt);
 const en=report(usage,state.settings,'en');assert.match(en,/Ana: €5\.00 at/);assert.match(en,/1 ticket — raffle ticket/);assert.match(en,/van cash: €5\.00; advanced by associate: €5\.00/);
 const pt=report(usage,state.settings);assert.match(pt,/1 bilhete — rifa/);assert.match(pt,/caixa da carrinha: 5,00\s*€/);
});
