import test from 'node:test';
import assert from 'node:assert/strict';
import {passengerNames} from '../lib/passengers.ts';
test('directory normalizes accents and spaces, sorts names and supports an empty list',()=>{
 assert.deepEqual(passengerNames(['  Zé  Silva  ','Ana','Joa\u0303o']),['Ana','João','Zé Silva']);
 assert.deepEqual(passengerNames([]),[]);
});
test('duplicate names are rejected despite case, whitespace or Unicode differences',()=>{
 for(const names of [['Ana','ana'],['Ana Silva',' Ana  Silva '],['João','Joa\u0303o']])assert.throws(()=>passengerNames(names),/only appear once/);
});
test('directory size and name bounds prevent malformed or excessive entries',()=>{
 for(const names of [null,{},[''],['a'.repeat(81)],[123],['A\u0000B'],Array.from({length:501},(_,i)=>'Pilot '+i)])assert.throws(()=>passengerNames(names));
 assert.equal(passengerNames(Array.from({length:500},(_,i)=>'Pilot '+i)).length,500);
});
