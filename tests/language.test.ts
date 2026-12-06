import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate,requestLanguage} from '../lib/i18n.ts';
import {report,initialState,type Usage} from '../lib/model.ts';

const usage:Usage={id:'locale-test',type:'trip',title:'Voo em Montalegre',organiser:'João',start:'2026-12-06T09:00:00Z',end:'2026-12-06T18:00:00Z',status:'completed',entryKm:1000,exitKm:1100,people:[{name:'João',role:'pilot'},{name:'Ana',role:'driver'}],driverFee:1000,rates:{lift:500,fuel:18,usage:12},lifts:[],fuels:[{id:'f',payer:'João',cents:5000,litres:30,km:1050,at:'2026-12-06T12:00:00Z',reimbursed:false,note:''}],paid:[],note:'Chave entregue à Rita',key:'Sede'};
test('Portuguese is the default and English remains available',()=>{
 assert.equal(translate('Bookings'),'Reservas');
 assert.equal(translate('Bookings','en'),'Bookings');
 assert.equal(requestLanguage(new Request('https://example.test')),'pt-PT');
 assert.equal(requestLanguage(new Request('https://example.test',{headers:{'X-Van-Language':'en'}})),'en');
});
test('dynamic messages preserve associate names and translate validation details',()=>{
 assert.equal(translate('Driver: {name}, receives {amount}.','pt-PT',{name:'João',amount:'10,00 €'}),'Condutor: João, a receber 10,00 €.');
 assert.equal(translate('Enter a name (up to 80 characters).'),'Preenche o nome (até 80 caracteres).');
 assert.equal(translate('Invalid fuel amount.'),'Valor inválido: valor do abastecimento.');
 assert.equal(translate('entry odometer must be a whole number.'),'O valor de quilómetros à saída tem de ser um número inteiro.');
 assert.equal(translate('Incorrect club password.'),'A palavra-passe do clube está incorreta.');
});
test('Portuguese report is the default, with Portuguese amounts and unchanged club content',()=>{
 const text=report(usage,initialState().settings);
 assert.match(text,/Relatório de utilização da carrinha/);assert.match(text,/Responsável: João/);
 assert.match(text,/40,00\s*€/);assert.match(text,/Chave entregue em: Sede/);
 assert.match(text,/Notas: Chave entregue à Rita/);assert.match(text,/reembolso de combustível/);
 assert.doesNotMatch(text,/Passenger charges|Driver payout/);
});
test('English report localizes headings and amounts while keeping original names and notes',()=>{
 const text=report(usage,initialState().settings,'en');
 assert.match(text,/Van usage report/);assert.match(text,/Organiser: João/);assert.match(text,/€40\.00/);
 assert.match(text,/Key returned to: Sede/);assert.match(text,/Notes: Chave entregue à Rita/);
});
