import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookingDay,bookingRange,isBookingDay,rangesOverlap,validateBooking,type Reservation} from '../lib/bookings.ts';
const reservation=(start='2026-12-12',end='2026-12-14',status='booked',id='existing'):Reservation=>({id,start,end,status});
test('a same-day reservation is valid; calendar dates and ordering are validated strictly',()=>{
 assert.doesNotThrow(()=>validateBooking(reservation('2026-12-12','2026-12-12'),[]));
 assert.throws(()=>validateBooking(reservation('2026-12-14','2026-12-12'),[]),/last day/);
 for(const day of ['2026-02-29','2026-04-31','2026-13-01','2026-12-00','12/12/2026','2026-12-12T09:00:00Z',''])assert.equal(isBookingDay(day),false,day);
 assert.equal(isBookingDay('2028-02-29'),true);assert.throws(()=>bookingDay('2026-02-29'));
});
test('inclusive boundaries reject every kind of overlapping reservation',()=>{
 const existing=reservation();
 for(const [start,end]of [['2026-12-12','2026-12-12'],['2026-12-14','2026-12-14'],['2026-12-10','2026-12-12'],['2026-12-14','2026-12-16'],['2026-12-13','2026-12-13'],['2026-12-11','2026-12-15']]){
  const candidate=reservation(start,end,'booked','new');
  assert.equal(rangesOverlap(candidate,existing),true);assert.equal(rangesOverlap(existing,candidate),true);
  assert.throws(()=>validateBooking(candidate,[existing]),/already reserved/);
 }
});
test('reservations on the preceding or following day do not overlap',()=>{
 for(const [start,end]of [['2026-12-10','2026-12-11'],['2026-12-15','2026-12-17']])assert.doesNotThrow(()=>validateBooking(reservation(start,end,'booked','new'),[reservation()]));
});
test('active reservations block days, cancelled and finished usages release them',()=>{
 const candidate=reservation('2026-12-12','2026-12-12','booked','new');
 assert.throws(()=>validateBooking(candidate,[reservation('2026-12-12','2026-12-14','active')]),/already reserved/);
 for(const status of ['completed','cancelled'])assert.doesNotThrow(()=>validateBooking(candidate,[reservation('2026-12-12','2026-12-14',status)]));
 assert.doesNotThrow(()=>validateBooking(reservation(),[reservation()]));
});
test('legacy timed reservations reserve their occupied Lisbon days, including daylight-saving transitions',()=>{
 const legacy=reservation('2026-07-12T23:00:00Z','2026-07-14T23:00:00Z');
 assert.deepEqual(bookingRange(legacy),{start:'2026-07-13',end:'2026-07-14'});
 assert.throws(()=>validateBooking(reservation('2026-07-14','2026-07-14','booked','new'),[legacy]),/already reserved/);
 assert.doesNotThrow(()=>validateBooking(reservation('2026-07-15','2026-07-15','booked','new'),[legacy]));
 assert.equal(bookingDay('2026-03-29T23:30:00Z'),'2026-03-30');
 assert.equal(bookingDay('2026-10-25T00:30:00Z'),'2026-10-25');
 assert.equal(bookingDay('2026-07-12'),'2026-07-12');
});
