import type {State,Usage,Fuel} from './model.ts';
import {cashBalance} from './cash.ts';

export type FuelCorrection=Pick<Fuel,'cents'|'payer'|'litres'|'note'>&{vanCashCents:number};

export function updateFuel(state:State,usage:Usage,fuelId:string,input:FuelCorrection) {
 if(!['active','completed'].includes(usage.status))throw new Error('Fuel fillings can only be edited on active or completed usages.');
 const fuel=usage.fuels.find(f=>f.id===fuelId);
 if(!fuel)throw new Error('Fuel claim not found.');
 if(!Number.isInteger(input.cents)||input.cents<=0||input.cents>1000000)throw new Error('Fuel amount must be greater than zero and at most €10,000.');
 if(!Number.isInteger(input.vanCashCents)||input.vanCashCents<0||input.vanCashCents>input.cents)throw new Error('Van cash must be between zero and the fuel total.');
 const payer=input.vanCashCents===input.cents?'Van cash':input.payer.trim();
 if(!payer||payer.length>80)throw new Error('Enter who paid (up to 80 characters).');
 if(input.litres!==null&&(!Number.isFinite(input.litres)||input.litres<0||input.litres>500))throw new Error('Invalid litres.');
 const moneyChanged=fuel.cents!==input.cents||(fuel.vanCashCents||0)!==input.vanCashCents||fuel.payer!==payer;
 if(fuel.reimbursed&&moneyChanged)throw new Error('This filling is already reimbursed. Resolve the reimbursement and mark it pending in Expenses before changing its amount, payer or payment source.');
 const delta=(fuel.vanCashCents||0)-input.vanCashCents;
 if(cashBalance(state)+delta<0)throw new Error('There is not enough cash in the van. Reduce the van cash amount or pay the remainder personally.');
 if(delta)(state.cashMovements??=[]).push({id:crypto.randomUUID(),at:new Date().toISOString(),cents:delta,kind:'fuel-correction',usageId:usage.id,fuelId});
 Object.assign(fuel,{cents:input.cents,vanCashCents:input.vanCashCents,payer,litres:input.litres,note:input.note.slice(0,500)});
}
