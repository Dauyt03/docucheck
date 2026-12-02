import PDF from 'pdfkit';
import {join} from 'node:path';
import {DocType,demoSupplier,Report} from './model';
export const fixtures:{id:string;name:string;type:DocType;number:string;date:string;price:string;total:string;quantity:string}[]=[
  {id:'demo-po',name:'PO-1042.pdf',type:'Purchase Order',number:'PO-1042',date:'2026-11-24',price:'4500',total:'450000',quantity:'100'},
  {id:'demo-inv',name:'INV-2081.pdf',type:'Invoice',number:'INV-2081',date:'2026-11-25',price:'4800',total:'480000',quantity:'100'},
  {id:'demo-dn',name:'DN-3005.pdf',type:'Delivery Note',number:'DN-3005',date:'2026-11-26',price:'-',total:'',quantity:'90'},
];
export function demoLines(entry:typeof fixtures[number]){
  return [
    'Document number: '+entry.number,'Document date: '+entry.date,'Supplier name: '+demoSupplier.name,'Supplier BIN: '+demoSupplier.bin,'Supplier address: '+demoSupplier.address,'Buyer name: Northstar Trading LLP','Buyer BIN: 240840098765','Currency: KZT',
    ...(entry.id==='demo-po'?[]:['Purchase order reference: PO-1042']),
    ...(entry.total?['Subtotal: '+entry.total,'VAT amount: 0','Total amount: '+entry.total]:[]),
    'Product | SKU | Quantity | Unit | Unit price | VAT rate | Line total',
    ['Office Paper A4','PAPER-A4',entry.quantity,'boxes',entry.price,entry.total?'0':'-',entry.total||'-'].join(' | '),
  ];
}
function pdf(write:(pdf:PDFKit.PDFDocument)=>void){
  return new Promise<Buffer>((resolve,reject)=>{
    const doc=new PDF({margin:48,size:'A4',font:join(process.cwd(),'assets','DejaVuSans.ttf')});const chunks:Buffer[]=[];
    doc.on('data',chunk=>chunks.push(chunk));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);write(doc);doc.end();
  });
}
export const demoPdf=(entry:typeof fixtures[number])=>pdf(doc=>{
  doc.fontSize(23).fillColor('#172c51').text(entry.type);
  doc.fontSize(10).fillColor('#53647d').text('FICTIONAL DEMO DOCUMENT').moveDown(2);
  for(const line of demoLines(entry))doc.fontSize(10).fillColor('#132340').text(line).moveDown(.5);
});
export const reportPdf=(report:Report)=>pdf(doc=>{
  doc.fontSize(23).fillColor('#172c51').text('DocuCheck | Verification report');
  doc.moveDown().fontSize(11).text(report.id+'   |   '+report.date.slice(0,10));
  if(report.demo)doc.text('Fictional demo data');
  doc.text(report.supplier+'   '+report.supplierBin).text(report.status+'   |   '+report.passed+' checks passed').moveDown();
  report.documents.forEach(d=>doc.text(d.type+'   '+d.name));
  doc.moveDown();
  for(const issue of report.issues){
    doc.fontSize(12).fillColor('#172c51').text(issue.severity+' | '+issue.type+(issue.dismissed?' (false positive)':''));
    doc.fontSize(10).text(report.documents.find(d=>d.id===issue.doc)?.name||issue.doc).text(issue.explanation).text('Expected: '+issue.expected+'   Actual: '+issue.actual+'   Difference: '+issue.difference).text(issue.action).moveDown();
  }
  if(report.audit.length)doc.moveDown().fontSize(13).text('Manual review decisions');
  report.audit.forEach(entry=>doc.fontSize(10).text(entry.at+' | '+entry.field+' | '+entry.before+' → '+entry.after).moveDown(.4));
});
export {reportCsv} from './report-csv';
