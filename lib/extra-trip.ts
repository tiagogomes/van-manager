import {extraTripCharges,type ExtraTrip,type Usage,type Person} from './model.ts';

/** Attach historical readings without changing lift payments or the van odometer. */
export function addExtraTrip(usage:Usage,trip:ExtraTrip) {
 if(usage.type!=='lifts'||!['active','completed'].includes(usage.status))throw new Error('An extra return trip can only be added to active or completed local lifts.');
 if(usage.extraTrip)throw new Error('This usage already has an extra return trip.');
 const {arrivalKm,returnKm}=trip;
 if(usage.entryKm===null)throw new Error('The usage needs an entry odometer reading.');
 for(const km of [arrivalKm,returnKm])if(km!==null&&(!Number.isInteger(km)||km<0||km>10000000))throw new Error('Invalid odometer.');
 if(arrivalKm===null&&(usage.lifts.length>0||usage.status==='completed'||returnKm!==null))throw new Error('Enter the arrival reading from before the first lift.');
 if(arrivalKm!==null&&arrivalKm<usage.entryKm)throw new Error('Arrival cannot be below the usage entry reading.');
 if(returnKm!==null&&(arrivalKm===null||returnKm<arrivalKm))throw new Error('Departure cannot be below the arrival reading.');
 if(usage.status==='completed'&&(returnKm===null||usage.exitKm===null))throw new Error('Enter the departure reading from after the last lift.');
 if(usage.exitKm!==null&&Math.max(arrivalKm??0,returnKm??0)>usage.exitKm)throw new Error('Extra-trip readings cannot exceed the usage return reading.');
 usage.extraTrip=trip;
}

/** The API validates the roster before applying this payment-preserving edit. */
export function updateExtraTripPeople(usage:Usage,people:Person[],driverFee:number) {
 const trip=usage.extraTrip;
 if(usage.type!=='lifts'||!['active','completed'].includes(usage.status)||!trip)throw new Error('Extra-trip passengers can only be edited on active or completed local lifts with an extra trip.');
 if(!Number.isInteger(driverFee)||driverFee<0||driverFee>1000000)throw new Error('Invalid driver fee.');
 if(driverFee&&!people.some(p=>p.role==='driver'))throw new Error('A driver fee requires a designated driver.');
 const before=extraTripCharges(usage)!;
 const next={...trip,people:people.map(p=>({...p})),driverFee};
 const after=extraTripCharges({...usage,extraTrip:next})!;
 for(const p of before.people)if(p.paid){
  const updated=after.people.find(n=>n.name===p.name);
  if(!updated||updated.cents!==p.cents)throw new Error('This edit changes a settled extra-trip payment. Resolve affected payments and mark them unpaid in the extra-trip section before changing the group.');
 }
 const driverChanged=before.driver!==after.driver||trip.driverFee!==driverFee;
 if(trip.driverPaid&&driverChanged)throw new Error('This extra-trip driver is already paid. Resolve the payout and mark the driver unpaid before changing the driver or fee.');
 next.paid=before.people.filter(p=>p.paid&&after.people.some(n=>n.name===p.name)).map(p=>p.name);
 next.driverPaid=driverChanged?false:trip.driverPaid;
 usage.extraTrip=next;
}
