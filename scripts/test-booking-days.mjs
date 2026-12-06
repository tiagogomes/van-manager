import assert from 'node:assert/strict';
import {bookingDay} from '../lib/bookings.ts';
const base=process.env.TEST_BASE_URL||'http://localhost:5173';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Local QA only.');
let cookie='',version;
async function read(){const r=await fetch(base+'/api/club',{headers:{Cookie:cookie,'X-Van-Language':'en'}});assert.equal(r.status,200);const d=await r.json();version=d.version;return d;}
async function request(body){const r=await fetch(base+'/api/club',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','X-Van-Language':'en'},body:JSON.stringify({version,...body})});const d=await r.json();const session=r.headers.get('set-cookie');if(session)cookie=session.split(';')[0];return {status:r.status,...d};}
async function post(body,status=200){const d=await request(body);assert.equal(d.status,status,JSON.stringify(d));if(status===200)await read();return d;}
await post({action:'login',password:'Temporary-QA-password-2026'});
let state=await read();assert.equal(state.settings.club,'QA Flight Club','Requires the existing disposable QA fixtures.');
const today=bookingDay(new Date().toISOString()),day=n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const book=(start,end,title='QA Reserva na serra')=>({action:'book',type:'lifts',title,organiser:'Ana',start,end});
await post(book(day(1),day(3)));state=await read();const first=state.usages.at(-1);
for(const [start,end]of [[day(1),day(1)],[day(2),day(2)],[day(3),day(3)],[day(0),day(1)],[day(3),day(5)]]){const r=await post(book(start,end),400);assert.match(r.error,/already reserved/);}
await post(book(day(4),day(4),'QA Subida de um dia'));
await post(book(day(6),day(5)),400);
await post(book('2027-02-29','2027-02-29'),400);
await post(book(day(5)+'T09:00:00Z',day(5)+'T18:00:00Z'),400);
await post(book(day(-1),day(0)),400);
await post({action:'start',id:first.id,km:1110},400);
const raceVersion=version;
const race=await Promise.all([request({...book(day(7),day(7),'QA Pedido simultâneo A'),version:raceVersion}),request({...book(day(7),day(7),'QA Pedido simultâneo B'),version:raceVersion})]);
assert.equal(race.filter(r=>r.status===200).length,1,JSON.stringify(race));assert.equal(race.filter(r=>r.status>=400).length,1,JSON.stringify(race));
await read();assert.match((await post(book(day(7),day(7)),400)).error,/already reserved/);
await post({action:'cancel',id:first.id});await post(book(day(1),day(3),'QA Viagem reservada'));
await post({...book(day(0),day(0),'QA Saída de hoje'),type:'trip'});state=await read();const current=state.usages.at(-1);
await post({action:'start',id:current.id,km:1110,people:[{name:'Ana',role:'pilot'}],driverFee:0});state=await read();const started=state.usages.at(-1);assert.equal(started.start,day(0));assert.equal(started.end,day(0));assert.ok(started.startedAt.includes('T'));
await post({action:'finish',id:current.id,km:1110,key:'QA cabinet'});
console.log('PASS: inclusive dates, full/partial/boundary overlap rejection, next-day booking, invalid dates, timestamp rejection, past dates, early start, cancellation release, simultaneous requests and preservation of booked days at start.');
