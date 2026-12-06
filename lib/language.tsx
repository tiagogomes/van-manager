'use client';
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { translate, type Language } from './i18n';

type LanguageContext = {language:Language;locale:string;t:(text:string,values?:Record<string,string|number>)=>string;setLanguage:(value:Language)=>void};
const Context=createContext<LanguageContext>({language:'pt-PT',locale:'pt-PT',t:(text,values)=>translate(text,'pt-PT',values),setLanguage:()=>{}});
export function LanguageProvider({children}:{children:ReactNode}) {
 const [language,setValue]=useState<Language>('pt-PT');
 useEffect(()=>{try{if(localStorage.getItem('van-language')==='en')setValue('en');}catch{}},[]);
 useEffect(()=>{document.documentElement.lang=language;document.title=language==='pt-PT'?'Carrinha · Aboua Aboua Parapente':'Club Van · Aboua Aboua Parapente';if('serviceWorker' in navigator)navigator.serviceWorker.ready.then(reg=>reg.active?.postMessage({type:'language',language})).catch(()=>{});},[language]);
 function setLanguage(value:Language) {setValue(value);try{localStorage.setItem('van-language',value);}catch{}document.cookie=`van_language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;}
 return <Context.Provider value={{language,locale:language==='en'?'en-GB':'pt-PT',t:(text,values)=>translate(text,language,values),setLanguage}}>{children}</Context.Provider>;
}
export function useLanguage(){return useContext(Context);}
