export type Reservation = {id:string;start:string;end:string;status:string};

/** Bookings use inclusive calendar days in the club's Portuguese time zone. */
export function isBookingDay(value:unknown):value is string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=new Date(`${value}T00:00:00.000Z`);
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
}
export function bookingDay(value:string):string {
 if(isBookingDay(value))return value;
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Choose valid booking dates (no times).');
 const instant=new Date(value);
 if(!Number.isFinite(instant.getTime()))throw new Error('Choose valid booking dates (no times).');
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant);
 const part=(type:string)=>parts.find(p=>p.type===type)!.value;
 return `${part('year')}-${part('month')}-${part('day')}`;
}
export function bookingRange(reservation:Pick<Reservation,'start'|'end'>) {
 const start=bookingDay(reservation.start);
 // Earlier versions stored an exclusive timestamp at the end of a booking.
 const end=isBookingDay(reservation.end)?reservation.end:bookingDay(new Date(Date.parse(reservation.end)-1).toISOString());
 return {start,end};
}
export function rangesOverlap(a:Pick<Reservation,'start'|'end'>,b:Pick<Reservation,'start'|'end'>) {
 const left=bookingRange(a),right=bookingRange(b);
 return left.start<=right.end&&right.start<=left.end;
}
export function validateBooking(reservation:Reservation,existing:Reservation[]) {
 if(!isBookingDay(reservation.start)||!isBookingDay(reservation.end))throw new Error('Choose valid booking dates (no times).');
 if(reservation.end<reservation.start)throw new Error('The last day must be on or after the first day.');
 if(existing.some(other=>other.id!==reservation.id&&['booked','active'].includes(other.status)&&rangesOverlap(reservation,other)))throw new Error('The van is already reserved on one or more of these days.');
}
