import type {State,Usage,Lift,LiftPayment,Fuel,CashMovement} from './model.ts';
import {liftFare,liftPricing} from './lift-pricing.ts';

export const cashBalance=(state:{cashMovements?:CashMovement[]})=>(state.cashMovements||[]).reduce((sum,m)=>sum+m.cents,0);
export const reimbursementDue=(fuel:Fuel)=>fuel.cents-(fuel.vanCashCents||0);
export function liftPayment(usage:Usage,lift:Lift,name:string):LiftPayment {
 return lift.payments?.find(p=>p.name===name)||{name,method:usage.paid.includes(name)?'legacy':'unpaid',at:''};
}
export function setLiftPayment(state:State,usage:Usage,liftId:string,name:string,method:unknown,reference='') {
 if(usage.type!=='lifts'||!['active','completed'].includes(usage.status))throw new Error('Payments can only be recorded on active or completed lifts.');
 if(!['cash','raffle','unpaid'].includes(String(method)))throw new Error('Choose cash, a raffle ticket or unpaid.');
 const lift=usage.lifts.find(l=>l.id===liftId);
 if(!lift||!lift.people.some(p=>p.name===name&&p.role==='pilot'))throw new Error('Paying pilot not found on this lift.');
 if(method==='raffle'&&!liftPricing(usage,lift).raffleAllowed)throw new Error('Below the minimum number of paying pilots, only cash payments are accepted.');
 const fare=liftFare(usage,lift,name),before=liftPayment(usage,lift,name),delta=(method==='cash'?fare:0)-(before.method==='cash'?fare:0);
 if(cashBalance(state)+delta<0)throw new Error('This cash has already been spent. Reconcile the van balance before changing this payment.');
 const at=new Date().toISOString();
 lift.payments=[...(lift.payments||[]).filter(p=>p.name!==name),{name,method:method as LiftPayment['method'],at:before.method===method?before.at:at,reference:method==='raffle'?reference.slice(0,200):undefined}];
 if(delta)(state.cashMovements??=[]).push({id:crypto.randomUUID(),at,cents:delta,kind:delta>0?'lift-payment':'lift-correction',usageId:usage.id,liftId,person:name});
}
export function spendVanCash(state:State,usage:Usage,fuel:Fuel) {
 const amount=fuel.vanCashCents||0;
 if(!Number.isInteger(amount)||amount<0||amount>fuel.cents)throw new Error('Van cash must be between zero and the fuel total.');
 if(amount>cashBalance(state))throw new Error('There is not enough cash in the van. Reduce the van cash amount or pay the remainder personally.');
 if(amount)(state.cashMovements??=[]).push({id:crypto.randomUUID(),at:fuel.at,cents:-amount,kind:'fuel',usageId:usage.id,fuelId:fuel.id});
}
