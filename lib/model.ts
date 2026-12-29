import {liftFare,liftPricing} from './lift-pricing.ts';
import {liftPayment,reimbursementDue} from './cash.ts';
export type Person = { name: string; role: 'pilot' | 'driver' | 'supporter' };
export type LiftPayment = { name:string; method:'unpaid'|'cash'|'raffle'|'legacy'; at:string; reference?:string };
export type Lift = { id: string; at: string; people: Person[]; payments?:LiftPayment[] };
export type ExtraTrip = { origin:string; people:Person[]; arrivalKm:number|null; returnKm:number|null; driverFee:number; driverPaid?:boolean; paid:string[] };
export type Fuel = { id: string; payer: string; cents: number; vanCashCents?:number; litres: number | null; km: number; at: string; reimbursed: boolean; note: string };
export type CashMovement = {id:string;at:string;cents:number;kind:'lift-payment'|'lift-correction'|'fuel'|'fuel-correction'|'adjustment';usageId?:string;liftId?:string;fuelId?:string;person?:string;note?:string};
export type Usage = { id: string; type: 'lifts' | 'trip'; title: string; organiser: string; start: string; end: string; status: 'booked' | 'active' | 'completed' | 'cancelled'; entryKm: number | null; exitKm: number | null; startedAt?: string; finishedAt?: string; key?: string; people: Person[]; driverFee: number; driverPaid?: boolean; extraTrip?:ExtraTrip; rates: { lift: number; minimumPilots?:number; fuel: number; usage: number }; lifts: Lift[]; fuels: Fuel[]; paid: string[]; note: string };
export type Settings = { club: string; currency: 'EUR'; lift: number; minimumPilots?:number; fuel: number; usage: number; key: string; km: number; email: string; autoEmail: boolean };
export type State = { settings: Settings; usages: Usage[]; passengerNames?:string[]; cashMovements?:CashMovement[]; password?: string; committeePassword?: string; owner?: string };
export const initialState = (): State => ({ settings: { club: 'Aboua Aboua Parapente', currency: 'EUR', lift: 500, minimumPilots:1, fuel: 18, usage: 12, key: 'Definir a localização da chave', km: 0, email: '', autoEmail: false }, usages: [] });
export function extraTripCharges(u:Usage) {
 const trip=u.type==='lifts'?u.extraTrip:undefined;
 if(!trip)return undefined;
 const outbound=u.entryKm!==null&&trip.arrivalKm!==null?trip.arrivalKm-u.entryKm:0;
 const inbound=u.exitKm!==null&&trip.returnKm!==null?u.exitKm-trip.returnKm:0;
 const distance=outbound+inbound,fuel=Math.round(distance*u.rates.fuel),wear=Math.round(distance*u.rates.usage),total=fuel+wear+trip.driverFee;
 const payers=trip.people.filter(p=>p.role!=='driver');
 return {outbound,inbound,distance,fuel,wear,total,driver:trip.people.find(p=>p.role==='driver')?.name,driverFee:trip.driverFee,
  people:payers.map((p,i)=>({name:p.name,cents:Math.floor(total/payers.length)+(i<total%payers.length?1:0),paid:trip.paid.includes(p.name)}))};
}
export function charges(u: Usage) {
 const amounts = new Map<string, number>();
 const add = (name:string,value:number) => amounts.set(name,(amounts.get(name)||0)+value);
 const distance=u.type==='trip'&&u.exitKm!==null&&u.entryKm!==null?u.exitKm-u.entryKm:0;
 const fuel=Math.round(distance*u.rates.fuel), wear=Math.round(distance*u.rates.usage);
 if(u.type==='lifts') { for(const lift of u.lifts) for(const p of lift.people) if(p.role==='pilot') add(p.name,liftPayment(u,lift,p.name).method==='raffle'?0:liftFare(u,lift,p.name)); }
 else { const payers=u.people.filter(p=>p.role!=='driver'), total=fuel+wear+u.driverFee; payers.forEach((p,i)=>add(p.name,Math.floor(total/payers.length)+(i<total%payers.length?1:0))); }
 const extraTrip=extraTripCharges(u);
 if(extraTrip)for(const p of extraTrip.people)add(p.name,p.cents);
 const people=[...amounts].map(([name,cents])=>{
  let paidCents=0,cashCents=0,raffleTickets=0;
  if(u.type==='lifts') for(const lift of u.lifts) {
   if(!lift.people.some(p=>p.name===name&&p.role==='pilot'))continue;
   const method=liftPayment(u,lift,name).method;
   if(method==='cash'||method==='legacy')paidCents+=liftFare(u,lift,name);
   if(method==='cash')cashCents+=liftFare(u,lift,name);
   if(method==='raffle')raffleTickets+=1;
  } else paidCents=u.paid.includes(name)?cents:0;
  const extra=extraTrip?.people.find(p=>p.name===name);
  if(extra?.paid)paidCents+=extra.cents;
  return {name,cents,paidCents,cashCents,raffleTickets,dueCents:cents-paidCents,paid:paidCents===cents};
 });
 return {distance,fuel,wear,total:[...amounts.values()].reduce((a,b)=>a+b,0),raffleTickets:people.reduce((sum,p)=>sum+p.raffleTickets,0),people,extraTrip,driver:u.type==='trip'?u.people.find(p=>p.role==='driver')?.name:undefined,driverFee:u.driverFee};
}
export function report(u:Usage,s:Settings,language:'pt-PT'|'en'='pt-PT') {
 const pt=language==='pt-PT', c=charges(u);
 const money=(n:number)=>new Intl.NumberFormat(pt?'pt-PT':'en-GB',{style:'currency',currency:s.currency}).format(n/100);
 const date=(v:string)=>new Date(v).toLocaleString(pt?'pt-PT':'en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Lisbon'});
 const lines=[s.club+' · '+(pt?'Relatório de utilização da carrinha':'Van usage report'),u.title+' ('+(u.type==='trip'?(pt?'Viagem':'Away trip'):(pt?'Subidas locais':'Local lifts'))+')',
  (pt?'Responsável: ':'Organiser: ')+u.organiser,date(u.startedAt||u.start)+' — '+date(u.finishedAt||u.end)];
 if(u.type==='trip') lines.push((pt?'Conta-quilómetros: ':'Odometer: ')+u.entryKm+' → '+u.exitKm+' km ('+c.distance+' km)',
  (pt?'Parcela de combustível: ':'Fuel allowance: ')+money(c.fuel)+(pt?'; utilização: ':'; usage: ')+money(c.wear),
  (pt?'Condutor: ':'Driver: ')+(c.driver||(pt?'Nenhum':'None'))+(pt?'; remuneração: ':'; fee: ')+money(c.driverFee),
  (pt?'Pagamento ao condutor: ':'Driver payout: ')+(u.driverPaid?(pt?'pago':'paid'):(pt?'pendente':'pending')));
 else lines.push((pt?'Subidas: ':'Lifts: ')+u.lifts.length+(pt?'; tarifa em numerário: ':'; cash rate: ')+money(u.rates.lift));
 if(c.extraTrip&&u.extraTrip) {
  const e=c.extraTrip,x=u.extraTrip;
  lines.push('',pt?'Deslocação adicional (ida e volta)':'Extra return trip',x.origin+' ↔ '+u.title,
   (pt?'Conta-quilómetros: ':'Odometer: ')+u.entryKm+' → '+(x.arrivalKm??'…')+' / '+(x.returnKm??'…')+' → '+(u.exitKm??'…'),
   (pt?'Ida: ':'Outbound: ')+e.outbound+' km; '+(pt?'volta: ':'return: ')+e.inbound+' km; '+(pt?'total: ':'total: ')+e.distance+' km',
   (pt?'Os quilómetros das subidas estão excluídos.':'Mountain lift kilometres are excluded.'),
   (pt?'Combustível: ':'Fuel: ')+money(e.fuel)+(pt?'; utilização: ':'; usage: ')+money(e.wear),
   (pt?'Condutor: ':'Driver: ')+(e.driver||(pt?'Nenhum':'None'))+(pt?'; remuneração: ':'; fee: ')+money(e.driverFee),
   (pt?'Pagamento ao condutor: ':'Driver payout: ')+(x.driverPaid?(pt?'pago':'paid'):(pt?'pendente':'pending')),
   ...e.people.map(p=>p.name+': '+money(p.cents)+(p.paid?(pt?' (pago)':' (paid)'):(pt?' (pendente)':' (pending)'))),
   (pt?'Total da deslocação adicional: ':'Extra trip total: ')+money(e.total));
 }
 lines.push('',pt?'Pagamentos dos passageiros':'Passenger charges',...c.people.map(p=>p.name+': '+(p.cents>0||!p.raffleTickets?money(p.cents)+(p.paid?(pt?' (pago)':' (paid)'):'')+(pt?'; em falta: ':'; due: ')+money(p.dueCents):'')+(p.raffleTickets?(p.cents>0?'; ':'')+p.raffleTickets+(pt?(p.raffleTickets===1?' bilhete de rifa':' bilhetes de rifa'):(p.raffleTickets===1?' raffle ticket':' raffle tickets')):'')),
  (u.type==='lifts'?(pt?'Total em numerário: ':'Total cash charges: '):'Total: ')+money(c.total),'',pt?'Pedidos de reembolso de combustível (separados dos pagamentos dos passageiros)':'Fuel reimbursement claims (separate from passenger charges)',
  ...u.fuels.filter(f=>reimbursementDue(f)>0).map(f=>f.payer+': '+money(reimbursementDue(f))+(pt?' aos ':' at ')+f.km+' km — '+(f.reimbursed?(pt?'reembolsado':'reimbursed'):(pt?'pendente':'pending'))));
 if(!u.fuels.some(f=>reimbursementDue(f)>0)) lines.push(pt?'Nenhum':'None');
 if(u.type==='lifts') {
  lines.push('',pt?'Pagamentos por subida':'Payments by lift');
  for(const [index,lift]of u.lifts.entries()) {
   lines.push((pt?'Subida ':'Lift ')+(index+1)+' · '+date(lift.at));
   const pricing=liftPricing(u,lift);
   if(pricing.pilotCount<pricing.minimum)lines.push((pt?'Mínimo: ':'Minimum: ')+pricing.minimum+(pt?' tarifas de piloto; total a dividir: ':' pilot fares; total to share: ')+money(pricing.total));
   if(!pricing.raffleAllowed)lines.push(pt?'Apenas numerário: não são aceites rifas abaixo do mínimo.':'Cash only: raffle tickets are not accepted below the minimum.');
   if(!lift.people.some(p=>p.role==='driver'))lines.push(pt?'Sem condutor designado. Os pilotos têm de combinar a recolha da carrinha no topo.':'No designated driver. The pilots must arrange to retrieve the van from the top.');
   for(const p of lift.people) {
    const method=liftPayment(u,lift,p.name).method;
    const label=method==='cash'?(pt?'numerário':'cash'):method==='raffle'?(pt?'rifa':'raffle ticket'):method==='legacy'?(pt?'pago anteriormente':'paid previously'):(pt?'por pagar':'unpaid');
    lines.push(p.name+': '+(p.role==='pilot'?(method==='raffle'?(pt?'1 bilhete':'1 ticket'):money(liftFare(u,lift,p.name)))+' — '+label+(liftPayment(u,lift,p.name).reference?' ('+liftPayment(u,lift,p.name).reference+')':''):(pt?'isento':'exempt')));
   }
  }
  lines.push((pt?'Numerário recebido nas subidas: ':'Cash received for lifts: ')+money(c.people.reduce((sum,p)=>sum+p.cashCents,0)),(pt?'Bilhetes de rifa utilizados: ':'Raffle tickets used: ')+c.raffleTickets);
 }
 if(u.fuels.length) lines.push('',pt?'Abastecimentos':'Fuel fillings',...u.fuels.map(f=>money(f.cents)+' — '+(pt?'caixa da carrinha: ':'van cash: ')+money(f.vanCashCents||0)+(pt?'; adiantado pelo associado: ':'; advanced by associate: ')+money(reimbursementDue(f))));
 lines.push('',(pt?'Chave entregue em: ':'Key returned to: ')+(u.key||s.key),(pt?'Notas: ':'Notes: ')+(u.note||'—'));
 return lines.join('\n')+'\n';
}
