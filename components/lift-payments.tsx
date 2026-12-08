'use client';
import {liftPricing,liftFare} from '@/lib/lift-pricing';
import {useLanguage} from '@/lib/language';
import {liftPayment} from '@/lib/cash';
import type {Usage,Lift} from '@/lib/model';

export function LiftPayments({usage,lift,index,busy,money,date,onPayment,onEdit}:{usage:Usage;lift:Lift;index:number;busy:boolean;money:(n:number)=>string;date:(v:string)=>string;onPayment:(name:string,method:string)=>void;onEdit:()=>void}) {
 const {t}=useLanguage(),pricing=liftPricing(usage,lift);
 return <section className="lift-payment-card"><div className="lift-payment-heading"><h3>{t('Lift')} {index+1}</h3><small>{date(lift.at)}</small><button className="btn secondary small" disabled={busy} aria-label={t('Edit passengers on lift {n}',{n:index+1})} onClick={onEdit}>{t('Edit passengers')}</button></div>{!lift.people.some(p=>p.role==='driver')&&<div className="info-banner lift-retrieval"><span>{t("No designated driver. The pilots must arrange to retrieve the van from the top.")}</span></div>}
 {pricing.pilotCount<pricing.minimum&&<div className="info-banner lift-retrieval"><span>{t('Minimum {min} pilot fares: {amount} shared by {n} pilots.',{min:pricing.minimum,amount:money(pricing.total),n:pricing.pilotCount})} {t('Cash only: raffle tickets are not accepted below the minimum.')} {lift.payments?.some(p=>p.method==='raffle')&&t('Previously recorded raffle tickets must be returned and changed to cash or unpaid.')}</span></div>}
 {lift.people.map(person=>{
  const payment=liftPayment(usage,lift,person.name);
  return <div className="lift-payment-row" key={person.name}><div className="lift-person"><strong>{person.name}</strong><small>{t(person.role)}</small></div>
  {person.role==='pilot'?<><strong>{payment.method==='raffle'?t('1 ticket'):money(liftFare(usage,lift,person.name))}</strong><select disabled={busy} aria-label={t('Payment for {name} on lift {n}',{name:person.name,n:index+1})} value={payment.method} onChange={e=>onPayment(person.name,e.target.value)}>
   <option value="unpaid">{t('Unpaid')}</option><option value="cash">{t('Cash received')}</option>{pricing.raffleAllowed?<option value="raffle">{t('Raffle ticket')}</option>:payment.method==='raffle'&&<option value="raffle" disabled>{t('Previously recorded raffle ticket')}</option>}{payment.method==='legacy'&&<option value="legacy" disabled>{t('Paid previously')}</option>}
  </select></>:<span className="badge neutral lift-exempt">{t('Exempt')}</span>}</div>;
 })}</section>;
}
