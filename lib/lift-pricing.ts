import type {Usage,Lift} from './model.ts';

export function liftPricing(usage:Usage,lift:Lift) {
 const pilots=lift.people.filter(p=>p.role==='pilot');
 const minimum=usage.rates.minimumPilots??1;
 const billable=Math.max(pilots.length,minimum);
 const total=pilots.length?billable*usage.rates.lift:0;
 return {minimum,billable,total,pilotCount:pilots.length,raffleAllowed:pilots.length>=minimum,people:pilots.map((p,i)=>({name:p.name,cents:Math.floor(total/pilots.length)+(i<total%pilots.length?1:0)}))};
}
export const liftFare=(usage:Usage,lift:Lift,name:string)=>liftPricing(usage,lift).people.find(p=>p.name===name)?.cents??0;
