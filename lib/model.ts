export type Person = { name: string; role: 'pilot' | 'driver' | 'supporter' };
export type Lift = { id: string; at: string; people: Person[] };
export type Fuel = { id: string; payer: string; cents: number; litres: number | null; km: number; at: string; reimbursed: boolean; note: string };
export type Usage = { id: string; type: 'lifts' | 'trip'; title: string; organiser: string; start: string; end: string; status: 'booked' | 'active' | 'completed' | 'cancelled'; entryKm: number | null; exitKm: number | null; startedAt?: string; finishedAt?: string; key?: string; people: Person[]; driverFee: number; driverPaid?: boolean; rates: { lift: number; fuel: number; usage: number }; lifts: Lift[]; fuels: Fuel[]; paid: string[]; note: string };
export type Settings = { club: string; currency: 'EUR'; lift: number; fuel: number; usage: number; key: string; km: number; email: string; autoEmail: boolean };
export type State = { settings: Settings; usages: Usage[]; password?: string; owner?: string };
export const initialState = (): State => ({ settings: { club: 'Aboua Aboua Parapente', currency: 'EUR', lift: 500, fuel: 18, usage: 12, key: 'Definir a localização da chave', km: 0, email: '', autoEmail: false }, usages: [] });
export function charges(u: Usage) {
 const amounts = new Map<string, number>();
 const add = (name:string,value:number) => amounts.set(name,(amounts.get(name)||0)+value);
 const distance=u.type==='trip'&&u.exitKm!==null&&u.entryKm!==null?u.exitKm-u.entryKm:0;
 const fuel=Math.round(distance*u.rates.fuel), wear=Math.round(distance*u.rates.usage);
 if(u.type==='lifts') { for(const lift of u.lifts) for(const p of lift.people) if(p.role==='pilot') add(p.name,u.rates.lift); }
 else { const payers=u.people.filter(p=>p.role!=='driver'), total=fuel+wear+u.driverFee; payers.forEach((p,i)=>add(p.name,Math.floor(total/payers.length)+(i<total%payers.length?1:0))); }
 return {distance,fuel,wear,total:[...amounts.values()].reduce((a,b)=>a+b,0),people:[...amounts].map(([name,cents])=>({name,cents,paid:u.paid.includes(name)})),driver:u.type==='trip'?u.people.find(p=>p.role==='driver')?.name:undefined,driverFee:u.driverFee};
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
 else lines.push((pt?'Subidas: ':'Lifts: ')+u.lifts.length+(pt?'; tarifa: ':'; rate: ')+money(u.rates.lift));
 lines.push('',pt?'Pagamentos dos passageiros':'Passenger charges',...c.people.map(p=>p.name+': '+money(p.cents)+(p.paid?(pt?' (pago)':' (paid)'):'')),
  'Total: '+money(c.total),'',pt?'Pedidos de reembolso de combustível (separados dos pagamentos dos passageiros)':'Fuel reimbursement claims (separate from passenger charges)',
  ...u.fuels.map(f=>f.payer+': '+money(f.cents)+(pt?' aos ':' at ')+f.km+' km — '+(f.reimbursed?(pt?'reembolsado':'reimbursed'):(pt?'pendente':'pending'))));
 if(!u.fuels.length) lines.push(pt?'Nenhum':'None');
 lines.push('',(pt?'Chave entregue em: ':'Key returned to: ')+(u.key||s.key),(pt?'Notas: ':'Notes: ')+(u.note||'—'));
 return lines.join('\n')+'\n';
}
