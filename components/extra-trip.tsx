'use client';
import {MapPin,Gauge,Users} from 'lucide-react';
import {extraTripCharges,type Usage} from '@/lib/model';
import {useLanguage} from '@/lib/language';

export function ExtraTripPanel({usage,busy,money,onMilestone,onPayment,onDriverPayment,onEdit,onFinish}:{usage:Usage;busy:boolean;money:(n:number)=>string;onMilestone:(action:'extraTripArrival'|'extraTripReturn')=>void;onPayment:(name:string)=>void;onDriverPayment:()=>void;onEdit:()=>void;onFinish:()=>void}) {
 const {t}=useLanguage(),x=usage.extraTrip,c=extraTripCharges(usage);
 if(!x||!c)return null;
 const complete=usage.status==='completed';
 const nextStep=usage.status==='active'?(x.arrivalKm===null?'arrival':x.returnKm===null?'departure':'finish'):null;
 const readings=[
  {label:'Departure from starting place',value:usage.entryKm,step:null,action:undefined,button:''},
  {label:'Arrival at flying site',value:x.arrivalKm,step:'arrival',action:()=>onMilestone('extraTripArrival'),button:'Record arrival at flying site'},
  {label:'Departure from flying site',value:x.returnKm,step:'departure',action:()=>onMilestone('extraTripReturn'),button:'Start return trip'},
  {label:'Return to starting place',value:usage.exitKm,step:'finish',action:onFinish,button:'Record return & finish'},
 ];
 return <section className="extra-trip-panel">
  <div className="panel-heading"><div><h3><MapPin size={19}/>{t('Extra return trip')}</h3><p>{x.origin} ↔ {usage.title}</p></div><span className="badge neutral">{t('Separate group')}</span></div>
  <p>{t('Only this group shares the fuel, usage and agreed driver fee. Mountain lift kilometres are excluded.')}</p>
  <dl className="extra-trip-readings">
   {readings.map(reading=><div key={reading.label} className={nextStep&&reading.step===nextStep?'is-next':''}>
    <dt>{nextStep&&reading.step===nextStep&&<span className="next-step-label">{t('Next step')}</span>}{t(reading.label)}</dt><dd>{reading.value===null?'—':reading.value+' km'}</dd>
    {nextStep&&reading.step===nextStep&&<dd className="reading-action"><button className="btn primary" disabled={busy} onClick={reading.action}>{t(reading.button)}</button></dd>}
   </div>)}
  </dl>
  <div className="people-tags">{x.people.map(p=><span className="badge neutral" key={p.name}><Users size={13}/>{p.name} · {p.role==='driver'?t('driver, free'):t('pays')}</span>)}</div>
  {!complete&&<div className="info-banner"><Gauge size={20}/><span>{t(x.arrivalKm===null?'Record arrival before adding lifts.':x.returnKm===null?'Log the lifts, then record departure when leaving the flying site.':'Return to the starting place, then finish the usage with the final odometer.')}</span></div>}
  <div className="button-row"><button className="btn secondary" disabled={busy} onClick={onEdit}>{t('Edit extra-trip passengers')}</button></div>
  <div className="extra-trip-costs"><span>{t('Outbound')}: <strong>{c.outbound} km</strong></span><span>{t('Return')}: <strong>{complete?c.inbound+' km':t('In progress')}</strong></span><span>{t('Fuel')}: <strong>{money(c.fuel)}</strong></span><span>{t('Van usage')}: <strong>{money(c.wear)}</strong></span><span>{t('Driver fee')}: <strong>{money(c.driverFee)}</strong></span><span>{t(complete?'Extra trip total':'Extra trip subtotal')}: <strong>{money(c.total)}</strong></span></div>
  {!complete?<p className="muted">{t('The final extra-trip split is calculated after returning. Lift payments can be recorded as usual.')}</p>:<>
   <h4>{t('Extra-trip passenger payments')}</h4>
   <p>{t('These payments are separate from lift cash and raffle tickets. Marking paid does not add money to the van cash ledger.')}</p>
   {c.people.map(p=><div className="payment-row" key={p.name}><span>{p.name}</span><strong>{money(p.cents)}</strong><button className={`btn small ${p.paid?'secondary':'primary'}`} disabled={busy} onClick={()=>onPayment(p.name)}>{t(p.paid?'Paid':'Mark paid')}</button></div>)}
   {x.driverFee>0&&<div className="payment-row"><span>{t('Driver payout · ')}{c.driver}</span><strong>{money(x.driverFee)}</strong><button className={`btn small ${x.driverPaid?'secondary':'primary'}`} disabled={busy} onClick={onDriverPayment}>{t(x.driverPaid?'Driver paid':'Mark driver paid')}</button></div>}
  </>}
 </section>;
}
