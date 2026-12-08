/** The directory only supplies suggestions. Usage records keep their own names. */
export function passengerNames(raw:unknown):string[] {
 if(!Array.isArray(raw)||raw.length>500)throw new Error('Use up to 500 passenger names.');
 const names=raw.map(value=>{
  if(typeof value!=='string')throw new Error('Each passenger name must contain 1–80 characters.');
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  if(!name||name.length>80||/[\u0000-\u001f\u007f]/u.test(name))throw new Error('Each passenger name must contain 1–80 characters.');
  return name;
 });
 if(new Set(names.map(name=>name.toLocaleLowerCase('pt-PT'))).size!==names.length)throw new Error('Each passenger name can only appear once in the list.');
 return names.sort((a,b)=>a.localeCompare(b,'pt-PT'));
}
