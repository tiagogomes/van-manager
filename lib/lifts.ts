import type {Usage,Person} from './model.ts';
import {liftPayment} from './cash.ts';
import {liftFare,liftPricing} from './lift-pricing.ts';

/** Input roster is validated by the API before this payment-preserving edit. */
export function updateLiftPeople(usage:Usage,liftId:string,people:Person[]) {
 if(usage.type!=='lifts'||!['active','completed'].includes(usage.status))throw new Error('Passengers can only be edited on active or completed lifts.');
 const lift=usage.lifts.find(l=>l.id===liftId);
 if(!lift)throw new Error('Lift not found.');
 if(!liftPricing(usage,{...lift,people}).raffleAllowed&&people.some(p=>p.role==='pilot'&&lift.people.some(old=>old.name===p.name&&old.role==='pilot')&&liftPayment(usage,lift,p.name).method==='raffle'))
  throw new Error('This passenger list is below the minimum. Return the recorded raffle tickets and mark those payments unpaid before changing the list.');
 for(const p of lift.people) {
  if(p.role==='pilot'&&!people.some(n=>n.name===p.name&&n.role==='pilot')&&liftPayment(usage,lift,p.name).method!=='unpaid')
   throw new Error('Before removing or changing a paid pilot, return any cash or raffle ticket and mark their lift payment unpaid.');
  const method=liftPayment(usage,lift,p.name).method;
  if(p.role==='pilot'&&['cash','legacy'].includes(method)&&liftFare(usage,lift,p.name)!==liftFare(usage,{...lift,people},p.name))
   throw new Error('This edit changes a paid pilot’s share of the minimum charge. Refund and mark affected cash payments unpaid before changing the passenger list.');
 }
 const at=new Date().toISOString();
 const payments=people.filter(p=>p.role==='pilot').map(p=>lift.people.some(old=>old.name===p.name&&old.role==='pilot')?liftPayment(usage,lift,p.name):{name:p.name,method:'unpaid' as const,at});
 lift.people=people;
 lift.payments=payments;
}
