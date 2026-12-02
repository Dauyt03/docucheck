import * as pdfjs from 'pdfjs-dist';
import {createWorker} from 'tesseract.js';
import {jsPDF} from 'jspdf';
import {Doc,Report,Supplier,demoSupplier,itemLabels,types,Field} from '../lib/model';
import {structure,SourceLine} from '../lib/structure';
import {normalize} from '../lib/normalize';
import {check} from '../lib/verify';
import {reportCsv} from '../lib/report-csv';
import {tr,trField} from '../lib/ru';

const base=new URL('.',document.baseURI).href;
pdfjs.GlobalWorkerOptions.workerSrc=base+'ocr/pdf.worker.min.mjs';
const fixtures=[
  ['demo-po','PO-1042.pdf','Purchase Order','PO-1042','2026-11-24','100','4500','450000'],
  ['demo-inv','INV-2081.pdf','Invoice','INV-2081','2026-11-25','100','4800','480000'],
  ['demo-dn','DN-3005.pdf','Delivery Note','DN-3005','2026-11-26','90','-','']
] as const;
type Workspace={docs:Doc[];reports:Report[];suppliers:Supplier[];files:Record<string,Blob>};
let workspace:Workspace;
const previews=new Map<string,string>();
function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export function fileUrl(id:string){
  const sample=fixtures.find(row=>row[0]===id);
  return sample?base+'samples/'+sample[1]:previews.get(id)||'';
}
export function demoUrl(id:string){return fileUrl(id);}
function database(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('docucheck-workspace',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('state');
    request.onerror=()=>reject(new Error('Browser storage is unavailable.'));
    request.onsuccess=()=>resolve(request.result);
  });
}
async function load(){
  if(workspace)return workspace;
  const db=await database();
  const found=await new Promise<Workspace|undefined>((resolve,reject)=>{
    const request=db.transaction('state').objectStore('state').get('workspace');
    request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result);
  }).finally(()=>db.close());
  if(found){
    workspace=found;
    for(const [id,file] of Object.entries(workspace.files))previews.set(id,URL.createObjectURL(file));
    return workspace;
  }
  const docs=await Promise.all(fixtures.map(async ([id,name,type,number,date,quantity,price,total]):Promise<Doc>=>{
    const lines=[
      'Document number: '+number,'Document date: '+date,'Supplier name: '+demoSupplier.name,'Supplier BIN: '+demoSupplier.bin,'Supplier address: '+demoSupplier.address,
      'Buyer name: Northstar Trading LLP','Buyer BIN: 240840098765','Currency: KZT',
      ...(type!=='Purchase Order'?['Purchase order reference: PO-1042']:[]),
      ...(total?['Subtotal: '+total,'VAT amount: 0','Total amount: '+total]:[]),
      ['Office Paper A4','PAPER-A4',quantity,'boxes',price,total?'0':'-',total||'-'].join(' | ')
    ];
    return {id,name,type,supplierId:'alatau',description:'Fictional demo document',uploaded:date+'T09:00:00Z',mime:'application/pdf',status:type==='Purchase Order'?'Needs Review':'Discrepancy Found',...structure(id,lines.map(text=>({text,confidence:.97}))),audit:[],demo:true};
  }));
  workspace={docs,reports:[{...check(docs,docs),id:'VR-1042',date:'2026-11-26T10:00:00Z',demo:true}],suppliers:[demoSupplier],files:{}};
  await persist();return workspace;
}
async function persist(){
  const db=await database();
  await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('state','readwrite');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    tx.objectStore('state').put(workspace,'workspace');
  }).finally(()=>db.close());
}
async function ocr(image:HTMLCanvasElement|File,withBoxes:boolean){
  const worker=await createWorker(['eng','rus'],1,{workerPath:base+'ocr/worker.min.js',corePath:base+'ocr/core',langPath:base+'ocr',gzip:false});
  try{
    const {data}=await worker.recognize(image,{}, {tsv:true});
    const groups=new Map<string,{text:string;confidence:number;left:number;top:number;right:number;bottom:number}>();
    let pageWidth=1,pageHeight=1;
    for(const row of (data.tsv||'').split('\n').slice(1)){
      const [level,page,block,para,line,,x,y,w,h,confidence,...words]=row.split('\t');
      if(level==='1'){pageWidth=+w;pageHeight=+h;}
      if(level!=='5'||!words.join(' ').trim())continue;
      const key=[page,block,para,line].join('.');
      const group=groups.get(key)||{text:'',confidence:1,left:+x,top:+y,bottom:0,right:0};
      group.text+=(group.text?' ':'')+words.join(' ');group.confidence=Math.min(group.confidence,+confidence/100);
      group.left=Math.min(group.left,+x);group.top=Math.min(group.top,+y);
      group.right=Math.max(group.right,+x+ +w);group.bottom=Math.max(group.bottom,+y+ +h);groups.set(key,group);
    }
    return [...groups.values()].map(row=>({text:row.text,confidence:row.confidence,box:withBoxes?{left:row.left/pageWidth,top:row.top/pageHeight,width:(row.right-row.left)/pageWidth,height:(row.bottom-row.top)/pageHeight}:undefined}));
  }finally{await worker.terminate();}
}
async function extract(file:File,mime:string):Promise<SourceLine[]>{
  if(mime!=='application/pdf')return ocr(file,true);
  const loading=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())});
  const pdf=await loading.promise;
  try{
    const lines:SourceLine[]=[];
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i),content=await page.getTextContent();let text='';
      for(const item of content.items){
        if(!('str' in item))continue;
        text+=item.str+(item.hasEOL?'\n':'');
      }
      if(text.trim().length>=20)lines.push(...text.split('\n').map(text=>({text,confidence:.97})));
      else if(i<=10){
        const canvas=document.createElement('canvas');
        const base=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:Math.min(3,2200/Math.max(base.width,base.height))});
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await page.render({canvas,viewport}).promise;
        lines.push(...await ocr(canvas,false));
      }
    }
    return lines;
  }finally{await loading.destroy();}
}
export async function uploadLocal(form:FormData,progress:(state:string,percent:number)=>void){
  const state=await load(),file=form.get('file'),type=form.get('type') as Doc['type'];
  if(!(file instanceof File)||!file.size||file.size>15*1024*1024||!types.includes(type))throw new Error('Choose a supported document up to 15 MB.');
  const signature=new Uint8Array(await file.slice(0,8).arrayBuffer());
  const extension=file.name.split('.').pop()?.toLowerCase();
  const mime=String.fromCharCode(...signature.slice(0,5))==='%PDF-'&&extension==='pdf'?'application/pdf':
    signature.join(',')==='137,80,78,71,13,10,26,10'&&extension==='png'?'image/png':
    signature[0]===255&&signature[1]===216&&signature[2]===255&&['jpg','jpeg'].includes(extension||'')?'image/jpeg':'';
  if(!mime)throw new Error('Upload a valid PDF, PNG, JPG or JPEG file.');
  progress('Extracting text',100);
  const id=crypto.randomUUID();let lines:SourceLine[]=[];
  try{lines=await extract(file,mime);}catch(error){console.error(error);}
  const doc:Doc={id,name:file.name,type,supplierId:String(form.get('supplier')||''),description:String(form.get('description')||''),uploaded:new Date().toISOString(),mime,status:'Needs Review',...structure(id,lines),audit:[],demo:lines.some(l=>l.text.trim()==='FICTIONAL DEMO DOCUMENT'),error:lines.some(l=>l.text.trim())?undefined:'No readable text was extracted. Enter the required fields manually.'};
  state.files[id]=file;state.docs.unshift(doc);previews.set(id,URL.createObjectURL(file));
  await persist();
}
function setReport(result:Report,docs:Doc[]){
  workspace.reports=[result,...workspace.reports.filter(report=>report.id!==result.id)];
  for(const doc of docs)doc.status=result.issues.some(i=>i.doc===doc.id&&!i.dismissed&&i.severity!=='Information')?'Discrepancy Found':result.status==='Verified'?'Verified':'Needs Review';
}
export async function api(path:string,input?:unknown){
  const state=await load();
  const [action,id]=path.split('/');
  const body=(input||{}) as Record<string,unknown>;
  if(action==='state')return {docs:state.docs,reports:state.reports,suppliers:state.suppliers};
  if(action==='supplier'){
    const name=String(body.name||'').trim(),bin=String(body.bin||'').trim();
    if(!name||!/^\d{12}$/.test(bin))throw new Error('Enter a company name and 12-digit BIN.');
    if(state.suppliers.some(s=>s.bin===bin))throw new Error('A supplier with this BIN already exists.');
    const supplier={id:crypto.randomUUID(),name,bin,contact:String(body.contact||'').trim(),address:String(body.address||'').trim()};
    state.suppliers.unshift(supplier);await persist();return supplier;
  }
  if(action==='field'){
    const doc=state.docs.find(d=>d.id===id);
    if(!doc)throw new Error('Document is unavailable.');
    const index=body.index as number|undefined,key=String(body.key),raw=String(body.value??'');
    if(index!==undefined&&(!Number.isInteger(index)||index<0||index>doc.items.length))throw new Error('Line item not found.');
    const newRow=index===doc.items.length?Object.fromEntries(Object.keys(itemLabels).map(field=>[field,{value:'',original:'',confidence:0,source:id,status:'Needs Review'}])) as Doc['items'][number]:undefined;
    const fields=(index===undefined?doc.fields:newRow||doc.items[index]) as Record<string,Field>;
    if(!Object.hasOwn(fields,key))throw new Error('Invalid field.');
    const value=normalize(key,raw);
    if(raw.trim()&&!value)throw new Error('Enter a valid value for this field.');
    if((key==='bin'||key==='buyerBin')&&value&&!/^\d{12}$/.test(value))throw new Error('BIN / IIN must contain 12 digits.');
    const before=fields[key].value;
    fields[key]={...fields[key],value,status:value?'Confirmed':'Needs Review'};
    if(newRow)doc.items.push(newRow);
    doc.audit.push({at:new Date().toISOString(),field:index===undefined?key:'Line '+(index+1)+' · '+key,before,after:value});doc.status='Needs Review';
    for(const r of state.reports)if(r.documents.some(d=>d.id===id))r.status='Needs Review';
    await persist();return doc;
  }
  const previous=state.reports.find(r=>r.id===id);
  if(action==='verify'||action==='dismiss'){
    if(action==='dismiss'){
      const issue=previous?.issues.find(i=>i.id===body.issue);
      if(!issue||issue.type==='Incomplete check')throw new Error('Complete the required field to resolve this check.');
      issue.dismissed=!issue.dismissed;
    }
    const ids=previous?.documents.map(d=>d.id)||body.ids;
    if(!Array.isArray(ids)||ids.length!==3)throw new Error('Choose three documents to compare.');
    const docs=ids.map(id=>state.docs.find(d=>d.id===id));
    if(!docs.every((d,i)=>d?.type===['Purchase Order','Invoice','Delivery Note'][i]))throw new Error('Select documents in the correct order.');
    const result={...check(docs as Doc[],state.docs,(body.mappings||previous?.mappings||{}) as Report['mappings'],previous),demo:docs.every(d=>d?.demo)};
    setReport(result,docs as Doc[]);await persist();return result;
  }
  throw new Error('Unknown action.');
}
export async function exportReport(id:string,format:string){
  const report=(await load()).reports.find(r=>r.id===id);
  if(!report)return;
  if(format==='csv'){download(new Blob([reportCsv(report)],{type:'text/csv;charset=utf-8'}),id+'.csv');return;}
  const pdf=new jsPDF();
  const bytes=new Uint8Array(await (await fetch(base+'assets/DejaVuSans.ttf')).arrayBuffer());
  let font='';for(const byte of bytes)font+=String.fromCharCode(byte);
  pdf.addFileToVFS('DejaVuSans.ttf',btoa(font));pdf.addFont('DejaVuSans.ttf','DejaVu','normal');pdf.setFont('DejaVu');
  let y=19;
  const write=(line:string,size=10)=>{
    pdf.setFontSize(size);
    for(const text of pdf.splitTextToSize(line,177) as string[]){
      if(y>278){pdf.addPage();y=19;}
      pdf.text(text,17,y);y+=size*.46;
    }
  };
  write('DocuCheck | Отчёт о проверке',19);write(report.id+' · '+report.date.slice(0,10));write(report.supplier+' '+report.supplierBin);write(tr(report.status)+' · успешных проверок: '+report.passed);
  if(report.demo)write('Вымышленные демо-данные');
  for(const doc of report.documents)write(tr(doc.type)+' · '+doc.name);
  for(const issue of report.issues){
    y+=4;write(tr(issue.severity)+' | '+tr(issue.type)+(issue.dismissed?' (ложное срабатывание)':''),12);
    write(report.documents.find(d=>d.id===issue.doc)?.name||'');write(tr(issue.explanation));
    write('Ожидалось: '+tr(issue.expected)+' · Фактически: '+tr(issue.actual)+' · Разница: '+issue.difference);write(tr(issue.action));
  }
  if(report.audit.length){y+=5;write('Ручные решения',13);for(const row of report.audit)write(row.at+' | '+trField(row.field)+' | '+row.before+' → '+row.after);}
  download(pdf.output('blob'),id+'.pdf');
}
