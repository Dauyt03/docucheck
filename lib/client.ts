// Client adapter for the Next.js server build. The static build (scripts/build-static.mjs)
// swaps this module for browser/client.ts, which keeps everything in the browser.
import type {MouseEvent} from 'react';
export type LinkProps={href:string;download?:string;onClick?:(event:MouseEvent)=>void};
export async function api(path:string,data?:unknown){
  const response=await fetch('/api/'+path,data===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'The request failed.');return result;
}
export const fileUrl=(id:string,preview=false)=>'/api/file/'+id+(preview?'/preview':'');
export const exportLink=(id:string,format:'csv'|'pdf'):LinkProps=>({href:'/api/export/'+id+'/'+format});
export const demoLink=(id:string,_name:string):LinkProps=>({href:'/api/demo/'+id+'?download=1'});
export function upload(form:FormData,progress:(status:string,percent:number)=>void){
  return new Promise<void>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST','/api/upload');
    xhr.upload.onprogress=event=>{if(event.lengthComputable)progress('Uploading',Math.min(99,Math.round(event.loaded/event.total*100)));};
    xhr.upload.onload=()=>progress('Extracting text',100);
    xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300){resolve();return;}let message='Upload failed.';try{message=JSON.parse(xhr.responseText).error||message;}catch{}reject(new Error(message));};
    xhr.onerror=()=>reject(new Error('The upload connection was interrupted.'));
    xhr.send(form);
  });
}
