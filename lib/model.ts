export type Person = { name: string; role: 'pilot' | 'driver' | 'supporter' };
export type Lift = { id: string; at: string; people: Person[] };
export type Fuel = { id: string; payer: string; cents: number; litres: number | null; km: number; at: string; reimbursed: boolean; note: string };
export type Usage = { id: string; type: 'lifts' | 'trip'; title: string; organiser: string; start: string; end: string; status: 'booked' | 'active' | 'completed' | 'cancelled'; entryKm: number | null; exitKm: number | null; startedAt?: string; finishedAt?: string; key?: string; people: Person[]; driverFee: number; driverPaid?: boolean; rates: { lift: number; fuel: number; usage: number }; lifts: Lift[]; fuels: Fuel[]; paid: string[]; note: string };
export type Settings = { club: string; currency: 'EUR'; lift: number; fuel: number; usage: number; key: string; km: number; email: string; autoEmail: boolean };
export type State = { settings: Settings; usages: Usage[]; password?: string; owner?: string };
export const initialState = (): State => ({ settings: { club: 'Flight Club', currency: 'EUR', lift: 500, fuel: 18, usage: 12, key: 'Set the key location', km: 0, email: '', autoEmail: false }, usages: [] });
export function charges(u: Usage) {
 const amounts = new Map<string, number>();
 const add = (name:string,value:number) => amounts.set(name,(amounts.get(name)||0)+value);
 const distance=u.type==='trip'&&u.exitKm!==null&&u.entryKm!==null?u.exitKm-u.entryKm:0;
 const fuel=Math.round(distance*u.rates.fuel), wear=Math.round(distance*u.rates.usage);
 if(u.type==='lifts') { for(const lift of u.lifts) for(const p of lift.people) if(p.role==='pilot') add(p.name,u.rates.lift); }
 else { const payers=u.people.filter(p=>p.role!=='driver'), total=fuel+wear+u.driverFee; payers.forEach((p,i)=>add(p.name,Math.floor(total/payers.length)+(i<total%payers.length?1:0))); }
 return {distance,fuel,wear,total:[...amounts.values()].reduce((a,b)=>a+b,0),people:[...amounts].map(([name,cents])=>({name,cents,paid:u.paid.includes(name)})),driver:u.type==='trip'?u.people.find(p=>p.role==='driver')?.name:undefined,driverFee:u.driverFee};
}
export function report(u:Usage,s:Settings) {
 const c=charges(u),money=(n:number)=>new Intl.NumberFormat('en-IE',{style:'currency',currency:s.currency}).format(n/100);
 return `${s.club} · Van usage report\n${u.title} (${u.type})\nOrganiser: ${u.organiser}\n${u.startedAt||u.start} — ${u.finishedAt||u.end}\n${u.type==='trip'?`Odometer: ${u.entryKm} → ${u.exitKm} km (${c.distance} km)\nFuel allowance: ${money(c.fuel)}; usage: ${money(c.wear)}\nDriver: ${c.driver||'None'}; fee: ${money(c.driverFee)}`:`Lifts: ${u.lifts.length}; rate: ${money(u.rates.lift)}`}\n\nPassenger charges\n${c.people.map(p=>`${p.name}: ${money(p.cents)}${p.paid?' (paid)':''}`).join('\n')}\nTotal: ${money(c.total)}\n\nFuel reimbursement claims (separate from passenger charges)\n${u.fuels.map(f=>`${f.payer}: ${money(f.cents)} at ${f.km} km — ${f.reimbursed?'reimbursed':'pending'}`).join('\n')||'None'}\n\nKey returned to: ${u.key||s.key}\nNotes: ${u.note||'—'}\n`;
}

