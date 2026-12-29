import type {ExtraTrip,Usage} from './model.ts';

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
