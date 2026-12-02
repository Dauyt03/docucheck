// Static-site replacement for lib/client.ts: no server, data lives in IndexedDB.
import type {LinkProps} from '../lib/client';
import {api,fileUrl as localUrl,uploadLocal,exportReport} from './runtime';
export type {LinkProps};
export {api};
export const fileUrl=(id:string,_preview=false)=>localUrl(id);
export const exportLink=(id:string,format:'csv'|'pdf'):LinkProps=>({
  href:'#reports/'+id,
  onClick:event=>{event.preventDefault();exportReport(id,format).catch(error=>console.error(error));}
});
export const demoLink=(id:string,name:string):LinkProps=>({href:localUrl(id),download:name});
export const upload=uploadLocal;
