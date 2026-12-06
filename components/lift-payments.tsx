'use client';
import {useLanguage} from '@/lib/language';
import {liftPayment} from '@/lib/cash';
import type {Usage,Lift} from '@/lib/model';

export function LiftPayments({usage,lift,index,busy,money,date,onPayment}:{usage:Usage;lift:Lift;index:number;busy:boolean;money:(n:number)=>string;date:(v:string)=>string;onPayment:(name:string,method:string)=>void}) {
 const {t}=useLanguage();
 return <section className="lift-payment-card"><div className="lift-payment-heading"><h3>{t('Lift')} {index+1}</h3><small>{date(lift.at)}</small></div>
 {lift.people.map(person=>{
  const payment=liftPayment(usage,lift,person.name);
  return <div className="lift-payment-row" key={person.name}><div className="lift-person"><strong>{person.name}</strong><small>{t(person.role)}</small></div>
  {person.role==='pilot'?<><strong>{payment.method==='raffle'?t('1 ticket'):money(usage.rates.lift)}</strong><select disabled={busy} aria-label={t('Payment for {name} on lift {n}',{name:person.name,n:index+1})} value={payment.method} onChange={e=>onPayment(person.name,e.target.value)}>
   <option value="unpaid">{t('Unpaid')}</option><option value="cash">{t('Cash received')}</option><option value="raffle">{t('Raffle ticket')}</option>{payment.method==='legacy'&&<option value="legacy" disabled>{t('Paid previously')}</option>}
  </select></>:<span className="badge neutral lift-exempt">{t('Exempt')}</span>}</div>;
 })}</section>;
}
