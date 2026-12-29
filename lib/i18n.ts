import portuguese from './translations.json' with { type: 'json' };

export type Language = 'pt-PT' | 'en';
const dictionary: Record<string, string> = portuguese;
const validationLabels: Record<string,string> = {
 'the usage':'a utilização', 'fuel filling':'o abastecimento', 'the starting place':'o ponto de partida','minimum pilot fares':'tarifas mínimas de piloto','van cash':'caixa da carrinha','counted cash':'dinheiro contado','a reason for the cash adjustment':'o motivo do acerto de caixa','the lift':'a subida','a name':'o nome', 'the club name':'o nome do clube', 'club name':'o nome do clube',
 'the key location':'a localização da chave', 'key location':'a localização da chave',
 'odometer':'conta-quilómetros', 'lift price':'preço da subida', 'fuel rate':'tarifa de combustível',
 'usage rate':'tarifa de utilização', 'a destination or flight area':'o destino ou a zona de voo',
 'the organiser':'o responsável', 'entry odometer':'quilómetros à saída', 'exit odometer':'quilómetros à chegada',
 'driver fee':'remuneração do condutor', 'fuel amount':'valor do abastecimento', 'who paid':'quem pagou', 'litres':'litros',
};
export function translate(text: string, language: Language = 'pt-PT', values: Record<string,string|number> = {}) {
 const key=text.trim().replace(/\s+/g,' ');
 let result=text;
 if(language==='pt-PT') {
  let translated=dictionary[key];
  if(!translated) {
   let m=key.match(/^Enter (.+) \(up to (\d+) characters\)\.$/);
   if(m) translated=`Preenche ${validationLabels[m[1]]||m[1]} (até ${m[2]} caracteres).`;
   m=key.match(/^Invalid (.+)\.$/);
   if(m) translated=`Valor inválido: ${validationLabels[m[1]]||m[1]}.`;
   m=key.match(/^(.+) must be a whole number\.$/);
   if(m) translated=`O valor de ${validationLabels[m[1]]||m[1]} tem de ser um número inteiro.`;
   if(key==='Invalid time value') translated='Introduz datas e horas válidas.';
  }
  if(translated) result=(text.match(/^\s*/)?.[0]||'')+translated+(text.match(/\s*$/)?.[0]||'');
 }
 return result.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match));
}
export function requestLanguage(req: Request): Language { return req.headers.get('X-Van-Language')==='en'?'en':'pt-PT'; }
