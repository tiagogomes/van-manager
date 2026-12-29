import type {State} from './model.ts';
import {cashBalance} from './cash.ts';

/** Remove the record and its ledger entries together, without rewriting van settings. */
export function removeUsage(state:State,id:string) {
 if(!state.usages.some(u=>u.id===id))throw new Error('Usage not found.');
 const movements=state.cashMovements?.filter(m=>m.usageId!==id);
 if(cashBalance({cashMovements:movements})<0)throw new Error('Deleting this usage would make van cash negative. Check and reconcile the van cash records first.');
 state.usages=state.usages.filter(u=>u.id!==id);
 if(movements)state.cashMovements=movements;
}
