import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,charges,report,type Usage,type Fuel} from '../lib/model.ts';
import {cashBalance,reimbursementDue,spendVanCash} from '../lib/cash.ts';
import {updateFuel,type FuelCorrection} from '../lib/fuel.ts';

function fixture(){
 const s=initialState(),f:Fuel={id:'fuel',at:'2026-12-06T13:00:00Z',payer:'Ana',cents:5000,vanCashCents:3000,litres:30,km:1010,reimbursed:false,note:'Receipt'};
 const u:Usage={id:'day',type:'lifts',title:'Serra',organiser:'Ana',start:'2026-12-06',end:'2026-12-06',status:'active',entryKm:1000,exitKm:null,people:[],driverFee:0,rates:{lift:500,fuel:18,usage:12},lifts:[{id:'one',at:'',people:[{name:'Ana',role:'pilot'}],payments:[{name:'Ana',method:'cash',at:''}]}],fuels:[f],paid:[],note:''};
 s.usages=[u];s.cashMovements=[{id:'initial',at:'',cents:10000,kind:'adjustment'}];spendVanCash(s,u,f);
 return {s,u,f,patch:{cents:f.cents,vanCashCents:f.vanCashCents!,payer:f.payer,litres:f.litres,note:f.note}};
}

test('a fuel correction updates the claim and appends only the cash difference',()=>{
 const {s,u,f,patch}=fixture(),lifts=structuredClone(u.lifts),before=charges(u).total;
 updateFuel(s,u,f.id,{...patch,cents:8000,vanCashCents:2000,payer:'Bruno',litres:45,note:'Corrected receipt'});
 assert.equal(cashBalance(s),8000);assert.equal(reimbursementDue(f),6000);
 assert.equal(s.cashMovements!.at(-1)!.kind,'fuel-correction');assert.equal(s.cashMovements!.at(-1)!.cents,1000);
 assert.equal(s.cashMovements!.at(-1)!.fuelId,f.id);assert.equal(s.cashMovements!.at(-1)!.usageId,u.id);
 assert.equal(f.at,'2026-12-06T13:00:00Z');assert.equal(f.km,1010);assert.equal(f.payer,'Bruno');
 assert.equal(f.litres,45);assert.equal(f.note,'Corrected receipt');assert.deepEqual(u.lifts,lifts);assert.equal(charges(u).total,before);
});

test('full van payment can reuse its original cash allocation and repeated corrections are idempotent',()=>{
 const {s,u,f,patch}=fixture();const change={...patch,cents:10000,vanCashCents:10000};
 updateFuel(s,u,f.id,change);assert.equal(cashBalance(s),0);assert.equal(f.payer,'Van cash');assert.equal(reimbursementDue(f),0);
 const movements=structuredClone(s.cashMovements);updateFuel(s,u,f.id,change);assert.deepEqual(s.cashMovements,movements);
 updateFuel(s,u,f.id,{...patch,cents:9000,vanCashCents:9000});assert.equal(cashBalance(s),1000);
});

test('legacy personal receipts and completed usages can be corrected without changing the saved odometer',()=>{
 const {s,u,f,patch}=fixture();delete f.vanCashCents;u.status='completed';u.exitKm=1100;
 const before=cashBalance(s);updateFuel(s,u,f.id,{...patch,cents:6000,vanCashCents:0});
 assert.equal(reimbursementDue(f),6000);assert.equal(cashBalance(s),before);assert.equal(u.exitKm,1100);
 assert.match(report(u,s.settings,'en'),/advanced by associate: €60\.00/);
});

test('reimbursed financial details require explicit resolution, while receipt notes can be corrected',()=>{
 const {s,u,f,patch}=fixture();f.reimbursed=true;
 for(const change of [{cents:6000},{vanCashCents:2000},{payer:'Bruno'}]){
  const before=structuredClone(s);assert.throws(()=>updateFuel(s,u,f.id,{...patch,...change}),/already reimbursed/);assert.deepEqual(s,before);
 }
 updateFuel(s,u,f.id,{...patch,note:'Receipt reference fixed',litres:32});assert.equal(f.reimbursed,true);
 f.reimbursed=false;updateFuel(s,u,f.id,{...patch,cents:6000});assert.equal(reimbursementDue(f),3000);
});

test('invalid amounts and insufficient funds leave the receipt and ledger unchanged',()=>{
 for(const change of [{cents:0},{cents:0.5},{cents:1000001},{vanCashCents:-1},{vanCashCents:0.5},{vanCashCents:5001},{payer:''},{litres:501},{litres:NaN},{cents:10001,vanCashCents:10001}]){
  const {s,u,f,patch}=fixture(),before=structuredClone(s);
  assert.throws(()=>updateFuel(s,u,f.id,{...patch,...change} as FuelCorrection));assert.deepEqual(s,before);
 }
});

test('missing receipts and unstarted or cancelled usages cannot be edited',()=>{
 const {s,u,patch}=fixture();assert.throws(()=>updateFuel(s,u,'missing',patch),/not found/);
 for(const status of ['booked','cancelled'] as const){u.status=status;const before=structuredClone(s);assert.throws(()=>updateFuel(s,u,'fuel',patch),/active or completed/);assert.deepEqual(s,before);}
});
