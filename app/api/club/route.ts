import {cashBalance,setLiftPayment,spendVanCash,reimbursementDue} from '@/lib/cash';
import {bookingDay,bookingRange,validateBooking,isBookingDay} from '@/lib/bookings';
import {translate,requestLanguage} from '@/lib/i18n';
import {passengerNames} from '@/lib/passengers';
import {addExtraTrip,updateExtraTripPeople} from '@/lib/extra-trip';
import {removeUsage} from '@/lib/usages';
import {updateFuel} from '@/lib/fuel';
import {updateLiftPeople} from '@/lib/lifts';
import { env } from 'cloudflare:workers';
import { initialState, charges, extraTripCharges, report, type State, type Usage, type Person, type Fuel } from '@/lib/model';
export const dynamic = 'force-dynamic';
const responseJson=(req:Request,data:unknown,status=200,headers:Record<string,string>={})=>{ const body=data as Record<string,unknown>; for(const key of ['error','message']) if(typeof body[key]==='string') body[key]=translate(body[key] as string,requestLanguage(req)); return Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});};
const fail=(message:string):never=>{throw new Error(message)};
const str=(v:unknown,label:string,max=200)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():fail(`Enter ${label} (up to ${max} characters).`);
const num=(v:unknown,label:string,max=10000000)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:fail(`Invalid ${label}.`);
const int=(v:unknown,label:string,max=10000000)=>Number.isInteger(num(v,label,max))?v as number:fail(`${label} must be a whole number.`);
const now=()=>new Date().toISOString();
function db(){if(!env.DB)throw new Error('Database is not configured.');return env.DB;}
async function load(){const row=await db().prepare('SELECT version,data FROM club_state WHERE id=1').first<{version:number;data:string}>();return row?{version:row.version,state:JSON.parse(row.data) as State}:{version:0,state:initialState()};}
async function hash(value:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,'0')).join('');}
async function derive(password:string,salt:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256);return [...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join('');}
async function passwordHash(password:string){const salt=crypto.randomUUID();return `${salt}:${await derive(password,salt)}`;}
// Existing unprefixed session hashes retain associate access. Only the server can
// create the committee-prefixed record; the browser receives an opaque token.
async function authenticated(req:Request):Promise<'associate'|'committee'|null>{const token=req.headers.get('cookie')?.match(/(?:^|;\s*)van_session=([^;]+)/)?.[1];if(!token)return null;const digest=await hash(token);const row=await db().prepare('SELECT token FROM club_sessions WHERE token IN (?,?) AND expires>?').bind(digest,'committee:'+digest,Date.now()).first<{token:string}>();return row?row.token.startsWith('committee:')?'committee':'associate':null;}
async function session(req:Request,role:'associate'|'committee'='associate'){const token=crypto.randomUUID()+crypto.randomUUID();await db().prepare('INSERT INTO club_sessions (token,expires) VALUES (?,?)').bind((role==='committee'?'committee:':'')+await hash(token),Date.now()+7*86400000).run();return `van_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${new URL(req.url).protocol==='https:'?'; Secure':''}`;}
const isOwner=(req:Request,s:State)=>!!s.owner&&req.headers.get('oai-authenticated-user-id')===s.owner;
async function verifyPassword(value:string,stored?:string){const [salt,expected]=(stored||'').split(':');const actual=await derive(value,salt||'unset');return !!expected&&actual===expected;}
function validPassword(value:unknown):asserts value is string{if(typeof value!=='string'||value.length<12||value.length>200)fail('Choose a password with 12–200 characters.');}
function people(raw:unknown,type:string):Person[]{if(!Array.isArray(raw)||!raw.length||raw.length>40)fail('Add between 1 and 40 people.');const rows=(raw as any[]).map(p=>({name:str(p.name,'a name',80),role:p.role}));if(rows.some(p=>!['pilot','supporter','driver'].includes(p.role)))fail('Invalid passenger role.');if(new Set(rows.map(p=>p.name.toLowerCase())).size!==rows.length)fail('Each person can only appear once.');const drivers=rows.filter(p=>p.role==='driver').length;if(drivers>1)fail('Only one designated driver is allowed.');if(!rows.some(p=>p.role!=='driver'&&(type==='trip'||p.role==='pilot')))fail('Add at least one paying passenger.');return rows;}
function validateSchedule(s:State,u:Usage){validateBooking({...u,...bookingRange(u)},s.usages);}
async function save(state:State,version:number){const result=version===0?await db().prepare('INSERT OR IGNORE INTO club_state (id,version,data) VALUES (1,1,?)').bind(JSON.stringify(state)).run():await db().prepare('UPDATE club_state SET version=version+1,data=? WHERE id=1 AND version=?').bind(JSON.stringify(state),version).run();if(!result.meta.changes)fail('Someone updated the van. Refresh and try again.');}
export async function GET(req:Request){const json=(data:unknown,status=200,headers:Record<string,string>={})=>responseJson(req,data,status,headers);try{const {state,version}=await load();const role=await authenticated(req),active=state.usages.find(u=>u.status==='active');const access={canSetCommitteePassword:!!state.password&&!state.committeePassword&&isOwner(req,state)};if(!role)return json({member:false,...access,setup:!state.password,club:state.settings.club,status:active?'in use':'available',mode:active?.type,until:active?bookingRange(active).end:undefined});const {password,committeePassword,owner,...safe}=state;return json({member:true,role,...access,version,...safe,emailConfigured:!!(env as any).RESEND_API_KEY&&!!(env as any).EMAIL_FROM});}catch{return json({error:'Unable to load the club database.'},503);}}
export async function POST(req:Request){const json=(data:unknown,status=200,headers:Record<string,string>={})=>responseJson(req,data,status,headers);try{
 if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Request origin not allowed.'},403);
 if(Number(req.headers.get('content-length')||0)>100000)return json({error:'Request too large.'},413);
 const raw=await req.text();if(raw.length>100000)return json({error:'Request too large.'},413);const b=JSON.parse(raw),{state:s,version}=await load();
 if(b.action==='login'){
  const key=await hash(req.headers.get('cf-connecting-ip')||'shared-local');const attempt=await db().prepare('SELECT count,until FROM login_attempts WHERE key=?').bind(key).first<{count:number;until:number}>();
  if(attempt&&attempt.until>Date.now()&&attempt.count>=8)return json({error:'Too many attempts. Try again in 15 minutes.'},429);
  await db().prepare('INSERT INTO login_attempts (key,count,until) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END').bind(key,Date.now()+900000,Date.now(),Date.now()).run();
  const role=b.profile==='committee'?'committee':'associate';if(!await verifyPassword(String(b.password||'').slice(0,200),role==='committee'?s.committeePassword:s.password))return json({error:'Incorrect club password.'},401);
  await db().prepare('DELETE FROM login_attempts WHERE key=?').bind(key).run();return json({ok:true},200,{'Set-Cookie':await session(req,role)});
 }
 if(b.action==='setup'){
  if(s.password)fail('The club has already been set up.');const owner=req.headers.get('oai-authenticated-user-id');if(!owner)return json({error:'Sign in with ChatGPT to set up the club.'},403);
  if(typeof b.password!=='string'||b.password.length<12||b.password.length>200)fail('Choose a club password with 12–200 characters.');
  s.password=await passwordHash(b.password);s.owner=owner;s.settings.club=str(b.club,'the club name',80);s.settings.key=str(b.key,'the key location');s.settings.km=int(b.km,'odometer');await save(s,version);return json({ok:true},200,{'Set-Cookie':await session(req)});
 }
 if(b.action==='setupCommittee'){
  if(!s.password||s.committeePassword||!isOwner(req,s))return json({error:'Only the original club owner can create committee access.'},403);
  validPassword(b.password);if(await verifyPassword(b.password,s.password))fail('Use different passwords for associates and the committee.');s.committeePassword=await passwordHash(b.password);await save(s,version);return json({ok:true},200,{'Set-Cookie':await session(req,'committee')});
 }
 const role=await authenticated(req);if(!role)return json({error:'Unlock member access first.'},401);
 if(b.action==='logout'){const token=req.headers.get('cookie')?.match(/(?:^|;\s*)van_session=([^;]+)/)?.[1];if(token){const digest=await hash(token);await db().prepare('DELETE FROM club_sessions WHERE token IN (?,?)').bind(digest,'committee:'+digest).run();}return json({ok:true},200,{'Set-Cookie':'van_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'});}
 if(b.action==='settings'&&role!=='committee')return json({error:'Only the committee can change club settings.'},403);
 if(b.action==='passengerList'&&role!=='committee')return json({error:'Only the committee can manage the passenger list.'},403);
 if(b.action==='deleteUsage'&&role!=='committee')return json({error:'Only the committee can delete usages.'},403);
 if(b.version!==version)return json({error:'The van was updated elsewhere. Refresh and try again.'},409);
 let completed:Usage|undefined;
 if(b.action==='deleteUsage'){
  if(b.confirm!==true)fail('Confirm permanent deletion before continuing.');
  removeUsage(s,str(b.id,'the usage'));
 }else if(b.action==='passengerList'){
  s.passengerNames=passengerNames(b.names);
 }else if(b.action==='settings'){
  const v=b.settings,oldKm=s.settings.km;s.settings={...s.settings,club:str(v.club,'club name',80),key:str(v.key,'key location'),km:int(v.km,'odometer'),lift:int(v.lift,'lift price',100000),minimumPilots:v.minimumPilots===undefined?(s.settings.minimumPilots??1):int(v.minimumPilots,'minimum pilot fares',40),fuel:num(v.fuel,'fuel rate',10000),usage:num(v.usage,'usage rate',10000),email:String(v.email||'').trim(),autoEmail:!!v.autoEmail};
  if((s.settings.minimumPilots??1)<1)fail('The minimum must be between 1 and 40 pilot fares.');
  if(s.settings.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.settings.email))fail('Enter a valid club email.');if(s.usages.some(u=>u.status==='active')&&s.settings.km!==oldKm)fail('Finish the active usage before changing the odometer.');
  if(b.password)validPassword(b.password);if(b.committeePassword)validPassword(b.committeePassword);
  if(b.password&&b.committeePassword?b.password===b.committeePassword:b.password?await verifyPassword(b.password,s.committeePassword):b.committeePassword?await verifyPassword(b.committeePassword,s.password):false)fail('Use different passwords for associates and the committee.');
  if(b.password)s.password=await passwordHash(b.password);if(b.committeePassword)s.committeePassword=await passwordHash(b.committeePassword);
 }else if(b.action==='cashCount'){
 const balance=int(b.balance,'counted cash',1000000),note=str(b.note,'a reason for the cash adjustment',300),delta=balance-cashBalance(s);if(delta)(s.cashMovements??=[]).push({id:crypto.randomUUID(),at:now(),cents:delta,kind:'adjustment',note});
 }else if(b.action==='book'){
  if(!['trip','lifts'].includes(b.type))fail('Choose lifts or trip.');if(!isBookingDay(b.start)||!isBookingDay(b.end))fail('Choose valid booking dates (no times).');if(b.start<bookingDay(now()))fail('Choose today or a future day.');const u:Usage={id:crypto.randomUUID(),type:b.type,title:str(b.title,'a destination or flight area',100),organiser:str(b.organiser,'the organiser',80),start:b.start,end:b.end,status:'booked',entryKm:null,exitKm:null,people:[],driverFee:0,rates:{lift:s.settings.lift,minimumPilots:s.settings.minimumPilots??1,fuel:s.settings.fuel,usage:s.settings.usage},lifts:[],fuels:[],paid:[],note:String(b.note||'').slice(0,1000)};validateSchedule(s,u);s.usages.push(u);
 }else{
  const u=s.usages.find(x=>x.id===b.id);if(!u)fail('Usage not found.');const usage=u!;
  if(b.action==='cancel'){if(usage.status!=='booked')fail('Only a booking can be cancelled.');usage.status='cancelled';}
  else if(b.action==='start'){
   if(usage.status!=='booked')fail('This booking cannot be started.');if(s.usages.some(x=>x.status==='active'))fail('The van is already in use.');const startedAt=now(),today=bookingDay(startedAt),range=bookingRange(usage);if(range.end<today)fail('This booking has ended. Create a new request.');if(today<range.start)fail('This reservation cannot start before its first day.');validateSchedule(s,usage);usage.status='active';usage.startedAt=startedAt;usage.entryKm=int(b.km,'entry odometer');if(usage.entryKm<s.settings.km)fail('Entry odometer cannot be below the last recorded reading.');
   if(usage.type==='trip'){usage.people=people(b.people,'trip');usage.driverFee=int(b.driverFee,'driver fee',1000000);if(usage.driverFee&&!usage.people.some(p=>p.role==='driver'))fail('A driver fee requires a designated driver.');}
   if(b.extraTrip){
    if(usage.type!=='lifts')fail('An extra return trip is only available for local lifts.');
    const x=b.extraTrip,group=people(x.people,'trip'),driverFee=int(x.driverFee,'driver fee',1000000);
    if(driverFee&&!group.some(p=>p.role==='driver'))fail('A driver fee requires a designated driver.');
    usage.extraTrip={origin:str(x.origin,'the starting place',100),people:group,driverFee,arrivalKm:null,returnKm:null,paid:[]};
   }
  }else if(b.action==='addExtraTrip'){
   const group=people(b.people,'trip'),driverFee=int(b.driverFee,'driver fee',1000000);
   if(driverFee&&!group.some(p=>p.role==='driver'))fail('A driver fee requires a designated driver.');
   addExtraTrip(usage,{origin:str(b.origin,'the starting place',100),people:group,driverFee,arrivalKm:b.arrivalKm===null?null:int(b.arrivalKm,'odometer'),returnKm:b.returnKm===null?null:int(b.returnKm,'odometer'),paid:[]});
  }else if(b.action==='editExtraTrip'){
   updateExtraTripPeople(usage,people(b.people,'trip'),int(b.driverFee,'driver fee',1000000));
  }else if(b.action==='extraTripArrival'||b.action==='extraTripReturn'){
   const x=usage.extraTrip;
   if(usage.type!=='lifts'||usage.status!=='active'||!x)fail('Start a lifts day with an extra return trip first.');
   const km=int(b.km,'odometer'),minimum=Math.max(usage.entryKm||0,x!.arrivalKm||0,...usage.fuels.map(f=>f.km));
   if(km<minimum)fail('The odometer cannot be below a previous reading.');
   if(b.action==='extraTripArrival'){if(x!.arrivalKm!==null)fail('Arrival at the flying site is already recorded.');x!.arrivalKm=km;}
   else {if(x!.arrivalKm===null||x!.returnKm!==null)fail('Record arrival before starting the return trip.');x!.returnKm=km;}
  }else if(b.action==='lift'){if(usage.status!=='active'||usage.type!=='lifts')fail('Start a local lifts usage first.');if(usage.extraTrip&&(usage.extraTrip.arrivalKm===null||usage.extraTrip.returnKm!==null))fail('Record lifts after arriving at the flying site and before starting the return trip.');usage.lifts.push({id:crypto.randomUUID(),at:now(),people:people(b.people,'lifts')});}
  else if(b.action==='liftPayment'){setLiftPayment(s,usage,str(b.liftId,'the lift'),str(b.name,'a name',80),b.method,String(b.reference||'').slice(0,200));}
  else if(b.action==='editLift'){updateLiftPeople(usage,str(b.liftId,'the lift'),people(b.people,'lifts'));}
  else if(b.action==='fuel'){
   if(usage.status!=='active')fail('Fuel can only be recorded during active usage.');
   const km=int(b.km,'odometer');if(km<Math.max(usage.entryKm||0,usage.extraTrip?.arrivalKm||0,usage.extraTrip?.returnKm||0)||usage.fuels.some(f=>f.km>km))fail('Fuel odometer is below a previous reading.');
   const cents=int(b.cents,'fuel amount',1000000);if(cents===0)fail('Fuel amount must be greater than zero.');
   const vanCashCents=int(b.vanCashCents??0,'van cash',1000000);
   const fuel:Fuel={id:crypto.randomUUID(),payer:vanCashCents===cents?'Van cash':str(b.payer,'who paid',80),cents,vanCashCents,litres:b.litres===null?null:num(b.litres,'litres',500),km,at:now(),reimbursed:false,note:String(b.note||'').slice(0,500)};
   spendVanCash(s,usage,fuel);usage.fuels.push(fuel);
  }
  else if(b.action==='editFuel'){
   const cents=int(b.cents,'fuel amount',1000000),vanCashCents=int(b.vanCashCents??0,'van cash',1000000);
   updateFuel(s,usage,str(b.fuelId,'fuel filling'),{cents,vanCashCents,payer:vanCashCents===cents?'Van cash':str(b.payer,'who paid',80),litres:b.litres===null?null:num(b.litres,'litres',500),note:String(b.note||'').slice(0,500)});
  }
  else if(b.action==='finish'){if(usage.status!=='active')fail('This usage is not active.');if(usage.extraTrip&&(usage.extraTrip.arrivalKm===null||usage.extraTrip.returnKm===null))fail('Record arrival and departure at the flying site before finishing.');const km=int(b.km,'exit odometer');if(km<Math.max(usage.entryKm||0,usage.extraTrip?.returnKm||0)||usage.fuels.some(f=>f.km>km))fail('Exit odometer cannot be below entry or fuel readings.');if(usage.type==='lifts'&&!usage.extraTrip&&!usage.lifts.length)fail('Record at least one lift before finishing.');usage.exitKm=km;usage.key=str(b.key||s.settings.key,'key location');usage.note=String(b.note||usage.note).slice(0,1000);usage.finishedAt=now();usage.status='completed';s.settings.km=km;s.settings.key=usage.key;completed=usage;}
  else if(b.action==='extraTripPaid'||b.action==='extraTripDriverPaid'){
   const x=usage.extraTrip,e=extraTripCharges(usage);if(usage.type!=='lifts'||usage.status!=='completed'||!x||!e)fail('Finish the extra return trip before recording payments.');
   if(b.action==='extraTripPaid'){if(!e!.people.some(p=>p.name===b.name))fail('Passenger charge not found.');x!.paid=x!.paid.includes(b.name)?x!.paid.filter(n=>n!==b.name):[...x!.paid,b.name];}
   else {if(!x!.driverFee)fail('There is no driver payout to record.');x!.driverPaid=!x!.driverPaid;}
  }
  else if(b.action==='paid'){if(usage.type==='lifts')fail('Record lift payments on each individual lift.');if(usage.status!=='completed'||!charges(usage).people.some(p=>p.name===b.name))fail('Passenger charge not found.');usage.paid=usage.paid.includes(b.name)?usage.paid.filter(n=>n!==b.name):[...usage.paid,b.name];}
  else if(b.action==='driverPaid'){if(usage.status!=='completed'||usage.type!=='trip'||!usage.driverFee)fail('There is no driver payout to record.');usage.driverPaid=!usage.driverPaid;}
  else if(b.action==='reimburse'){const f=usage.fuels.find(f=>f.id===b.fuelId);if(!f)fail('Fuel claim not found.');if(reimbursementDue(f!)===0)fail('Fuel paid entirely with van cash does not need reimbursement.');f!.reimbursed=!f!.reimbursed;}
  else fail('Unknown action.');
 }
 await save(s,version);if(b.action==='settings'){if(b.password)await db().prepare("DELETE FROM club_sessions WHERE token NOT LIKE 'committee:%'").run();if(b.committeePassword)await db().prepare("DELETE FROM club_sessions WHERE token LIKE 'committee:%'").run();}let message='';
 if(completed&&s.settings.autoEmail&&s.settings.email){const secret=(env as any).RESEND_API_KEY,from=(env as any).EMAIL_FROM;if(!secret||!from)message='Usage saved. Automatic email needs a configured sender. Use the email draft.';else try{const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json','Idempotency-Key':completed.id},body:JSON.stringify({from,to:[s.settings.email],subject:translate('Van report: {title}',requestLanguage(req),{title:completed.title}),text:report(completed,s.settings,requestLanguage(req))})});message=r.ok?'Usage saved and email sent.':'Usage saved. Email failed; use the email draft.';}catch{message='Usage saved. Email failed; use the email draft.';}}
 return json({ok:true,message});
 }catch(e){return json({error:e instanceof Error?e.message:'Unable to save changes.'},400);}}
