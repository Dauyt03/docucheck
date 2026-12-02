import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {NextRequest} from 'next/server';
import {Doc,DocType,Field,Report,Supplier,types,itemLabels} from '@/lib/model';
import {fixtures,demoPdf,reportCsv,reportPdf} from '@/lib/demo';
import {get,list,root,save,state,transaction} from '@/lib/store';
import {readDocument,structure} from '@/lib/extract';
import {normalize} from '@/lib/normalize';
import {check} from '@/lib/verify';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{action:string[]}>};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(message:string,status=400)=>json({error:message},status);
function binary(data:Buffer|string,mime:string,name:string,download=false){
  const safe=name.replace(/[^a-zA-Z0-9_.-]/g,'_');
  return new Response(typeof data==='string'?data:new Uint8Array(data),{headers:{'Content-Type':mime,'Content-Disposition':(download?'attachment':'inline')+'; filename="'+safe+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
const filePath=(id:string)=>join(root,'files',id);
export async function GET(req:NextRequest,{params}:Context){
  const [action,id,format]= (await params).action;
  try{
    if(action==='state')return json(state());
    if(action==='demo'){
      const fixture=fixtures.find(entry=>entry.id===id);
      return fixture?binary(await demoPdf(fixture),'application/pdf',fixture.name,req.nextUrl.searchParams.has('download')):fail('Sample not found',404);
    }
    if(action==='file'){
      const doc=get<Doc>('docs',id);
      if(!doc)return fail('Document not found',404);
      if(doc.demo){
        const fixture=fixtures.find(entry=>entry.id===id);
        if(fixture)return binary(await demoPdf(fixture),doc.mime,doc.name);
      }
      if(format==='preview'&&doc.hasPreview)return binary(await readFile(filePath(id)+'.png'),'image/png','preview.png');
      return binary(await readFile(filePath(id)),doc.mime,doc.name);
    }
    if(action==='export'){
      const report=get<Report>('reports',id);
      if(!report)return fail('Report not found',404);
      if(format==='csv')return binary(reportCsv(report),'text/csv; charset=utf-8',id+'.csv',true);
      if(format==='pdf')return binary(await reportPdf(report),'application/pdf',id+'.pdf',true);
    }
    return fail('Route not found',404);
  }catch{return fail('The requested data could not be read.',500);}
}
const empty=(id:string)=>structure(id,[]);
function detect(data:Buffer){
  if(data.subarray(0,5).toString()==='%PDF-')return 'application/pdf';
  if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
  if(data[0]===255&&data[1]===216&&data[2]===255)return 'image/jpeg';
  return '';
}
function status(report:Report,doc:Doc){
  const issues=report.issues.filter(issue=>!issue.dismissed&&issue.doc===doc.id);
  return issues.some(issue=>issue.severity!=='Information')?'Discrepancy Found':report.status==='Verified'?'Verified':'Needs Review';
}
function updateReport(report:Report,docs:Doc[]){
  transaction(()=>{
    save('reports',report);
    docs.forEach(doc=>save('docs',{...doc,status:status(report,doc)}));
  });
}
export async function POST(req:NextRequest,{params}:Context){
  const [action,id]= (await params).action;
  const origin=req.headers.get('origin');
  if(origin){
    const hosts=[req.headers.get('host'),req.headers.get('x-forwarded-host'),req.nextUrl.host];
    if(!hosts.includes(new URL(origin).host))return fail('Request origin is invalid.',403);
  }
  try{
    if(action==='upload'){
      if(Number(req.headers.get('content-length'))>16*1024*1024)return fail('Each file must be 15 MB or smaller.',413);
      const form=await req.formData();
      const file=form.get('file'),type=form.get('type'),supplierId=String(form.get('supplier')||'');
      if(!(file instanceof File)||!types.includes(type as DocType))return fail('Choose a file and document type.');
      if(!file.size||file.size>15*1024*1024)return fail('Each file must be between 1 byte and 15 MB.');
      if(supplierId&&!get<Supplier>('suppliers',supplierId))return fail('Choose an existing supplier.');
      const data=Buffer.from(await file.arrayBuffer()),mime=detect(data);
      const expected:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};
      if(!mime||mime!==expected[file.name.split('.').pop()?.toLowerCase()||''])return fail('Upload a valid PDF, PNG, JPG or JPEG file.');
      const docId=crypto.randomUUID();
      await mkdir(join(root,'files'),{recursive:true,mode:0o700});
      await writeFile(filePath(docId),data,{mode:0o600,flag:'wx'});
      let doc:Doc={id:docId,name:file.name.slice(0,220),type:type as DocType,supplierId,description:String(form.get('description')||'').slice(0,2000),uploaded:new Date().toISOString(),mime,status:'Processing',...empty(docId),audit:[]};
      save('docs',doc);
      try{
        const {lines,preview}=await readDocument(filePath(docId),mime,filePath(docId)+'-work');
        if(preview){
          await writeFile(filePath(docId)+'.tmp',preview,{mode:0o600});
          await rename(filePath(docId)+'.tmp',filePath(docId)+'.png');
        }
        doc={...doc,...structure(docId,lines),hasPreview:!!preview,demo:lines.some(line=>line.text.trim()==='FICTIONAL DEMO DOCUMENT'),status:'Needs Review',error:lines.some(line=>line.text.trim())?undefined:'No readable text was found. Enter the fields manually.'};
      }catch{doc={...doc,status:'Needs Review',error:'Text extraction failed. Open the original and enter the required fields manually.'};}
      save('docs',doc);
      return json(doc,201);
    }
    const body=await req.json();
    if(action==='supplier'){
      const name=String(body.name||'').trim(),bin=String(body.bin||'').trim();
      if(!name||!/^\d{12}$/.test(bin))return fail('Enter a company name and 12-digit BIN.');
      if(list<Supplier>('suppliers').some(s=>s.bin===bin))return fail('A supplier with this BIN already exists.');
      const supplier={id:crypto.randomUUID(),name,bin,contact:String(body.contact||'').trim(),address:String(body.address||'').trim()};
      save('suppliers',supplier);return json(supplier,201);
    }
    if(action==='field'){
      const doc=get<Doc>('docs',id);
      if(!doc||doc.status==='Processing')return fail('Document is unavailable.',404);
      const {key,index}=body;
      if(index!==undefined&&(!Number.isInteger(index)||index<0||index>doc.items.length))return fail('Line item not found.');
      const rows=doc.items;
      if(index===rows.length)rows.push(Object.fromEntries(Object.keys(itemLabels).map(field=>[field,{value:'',original:'',confidence:0,source:doc.id,status:'Needs Review'}])) as Doc['items'][number]);
      const container=(index===undefined?doc.fields:rows[index]) as Record<string,Field>|undefined;
      if(!container||typeof key!=='string'||!Object.hasOwn(container,key)||typeof body.value!=='string')return fail('Field is invalid.');
      const value=normalize(key,body.value);
      if(body.value.trim()&&!value)return fail('Enter a valid value for this field.');
      if((key==='bin'||key==='buyerBin')&&value&&!/^\d{12}$/.test(value))return fail('BIN / IIN must contain 12 digits.');
      const field=container[key];
      container[key]={...field,value,status:value?'Confirmed':'Needs Review'};
      doc.audit.push({at:new Date().toISOString(),field:index===undefined?key:'Line '+(index+1)+' · '+key,before:field.value,after:value});
      doc.status='Needs Review';
      transaction(()=>{
        save('docs',doc);
        for(const report of list<Report>('reports').filter(r=>r.documents.some(d=>d.id===id))){
          report.status='Needs Review';
          save('reports',report);
        }
      });
      return json(doc);
    }
    if(action==='verify'){
      const previous=id?get<Report>('reports',id):undefined;
      const ids=previous?.documents.map(doc=>doc.id)||body.ids;
      if(!Array.isArray(ids)||ids.length!==3)return fail('Select one purchase order, one invoice, and one delivery note.');
      const docs=ids.map(id=>typeof id==='string'?get<Doc>('docs',id):undefined);
      if(!docs.every((doc,i)=>doc&&doc.status!=='Processing'&&doc.type===['Purchase Order','Invoice','Delivery Note'][i]))return fail('Select three processed documents in the correct order.');
      const mappings=body.mappings||previous?.mappings||{};
      if(typeof mappings!=='object'||Object.values(mappings).some(value=>!Number.isInteger(value)||Number(value)<0))return fail('Product mapping is invalid.');
      const report={...check(docs as Doc[],list<Doc>('docs'),mappings,previous),demo:docs.every(doc=>doc?.demo)};
      updateReport(report,docs as Doc[]);return json(report,201);
    }
    if(action==='dismiss'){
      const report=get<Report>('reports',id);
      const issue=report?.issues.find(item=>item.id===body.issue);
      if(!report||!issue)return fail('Discrepancy not found.',404);
      if(issue.type==='Incomplete check')return fail('Complete the required field to resolve this check.');
      issue.dismissed=!issue.dismissed;
      const docs=report.documents.map(doc=>get<Doc>('docs',doc.id)!) as Doc[];
      const next={...check(docs,list<Doc>('docs'),report.mappings,report),demo:report.demo};
      updateReport(next,docs);return json(next);
    }
    return fail('Route not found',404);
  }catch(error){console.error(error);return fail('The operation could not be saved.',500);}
}
