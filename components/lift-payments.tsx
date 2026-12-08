'use client';
import {useLanguage} from '@/lib/language';
import {liftPayment} from '@/lib/cash';
import type {Usage,Lift} from '@/lib/model';

export function LiftPayments({usage,lift,index,busy,money,date,onPayment,onEdit}:{usage:Usage;lift:Lift;index:number;busy:boolean;money:(n:number)=>string;date:(v:string)=>string;onPayment:(name:string,method:string)=>void;onEdit:()=>void}) {
 const {t}=useLanguage();
 return <section className="lift-payment-card"><div className="lift-payment-heading"><h3>{t('Lift')} {index+1}</h3><small>{date(lift.at)}</small><button className="btn secondary small" disabled={busy} aria-label={t('Edit passengers on lift {n}',{n:index+1})} onClick={onEdit}>{t('Edit passengers')}</button></div>{!lift.people.some(p=>p.role==='driver')&&<div className="info-banner lift-retrieval"><span>{t("No designated driver. The pilots must arrange to retrieve the van from the top.")}</span></div>}
 {lift.people.map(person=>{
  const payment=liftPayment(usage,lift,person.name);
  return <div className="lift-payment-row" key={person.name}><div className="lift-person"><strong>{person.name}</strong><small>{t(person.role)}</small></div>
  {person.role==='pilot'?<><strong>{payment.method==='raffle'?t('1 ticket'):money(usage.rates.lift)}</strong><select disabled={busy} aria-label={t('Payment for {name} on lift {n}',{name:person.name,n:index+1})} value={payment.method} onChange={e=>onPayment(person.name,e.target.value)}>
   <option value="unpaid">{t('Unpaid')}</option><option value="cash">{t('Cash received')}</option><option value="raffle">{t('Raffle ticket')}</option>{payment.method==='legacy'&&<option value="legacy" disabled>{t('Paid previously')}</option>}
  </select></>:<span className="badge neutral lift-exempt">{t('Exempt')}</span>}</div>;
 })}</section>;
}
