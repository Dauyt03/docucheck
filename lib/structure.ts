import {labels,itemLabels,Field,Doc} from './model';
import {normalize} from './normalize';
const aliases:Record<keyof typeof labels,string>={
number:'document number|invoice (?:number|no\\.?)|purchase order (?:number|no\\.?)|delivery note (?:number|no\\.?)|номер документа|сч[её]т-фактура №|номер|№',
date:'document date|invoice date|дата документа|дата',
due:'due date|срок оплаты',delivery:'delivery date|дата поставки',
supplier:'supplier name|supplier|vendor|поставщик|продавец',bin:'supplier (?:bin|iin|bin / iin)|бин поставщика|иин поставщика|бин / иин',
buyer:'buyer name|buyer|customer|покупатель|заказчик',buyerBin:'buyer (?:bin|iin|bin / iin)|бин покупателя|иин покупателя',
address:'supplier address|адрес поставщика',reference:'purchase order reference|po reference|номер заказа|заказ покупателя',
currency:'currency|валюта',subtotal:'subtotal|итого без ндс|сумма без ндс',vat:'vat amount|vat|сумма ндс|ндс',total:'total amount|grand total|total|всего к оплате|всего с ндс|итого'};
export type SourceLine={text:string;confidence:number;box?:Field['box']};
export function structure(id:string,lines:SourceLine[]):Pick<Doc,'fields'|'items'|'text'>{
  function field(key:string,raw='',line?:SourceLine):Field{
    const value=normalize(key,raw);
    const confidence=value&&line?line.confidence:0;
    return {value,original:raw.trim(),confidence,source:id,status:confidence>=.85?'Extracted':'Needs Review',box:line?.box};
  }
  const fields=Object.fromEntries(Object.keys(labels).map(key=>{
    const pattern=new RegExp('^\\s*(?:'+aliases[key as keyof typeof labels]+')\\s*[:：]\\s*(.+)$','iu');
    let line=lines.find(entry=>pattern.test(entry.text));
    let raw=line?.text.match(pattern)?.[1];
    if(key==='number'&&!raw){
      const fallback=/^(?:invoice|purchase order|delivery note|сч[её]т-фактура|накладная|заказ)\s*(?:#|№)\s*([\p{L}\d/-]+)/iu;
      line=lines.find(entry=>fallback.test(entry.text.trim()));raw=line?.text.trim().match(fallback)?.[1];
    }
    return [key,field(key,raw,line)];
  })) as Doc['fields'];
  const items:Doc['items']=[];
  for(const line of lines){
    const cells=line.text.trim().split(/\s*[|;]\s*|\s{2,}|\t+/);
    if(cells.length<4||!/[\p{L}]/u.test(cells[0])||!normalize('quantity',cells[2])) continue;
    if(cells.slice(4).some(value=>value&&value!=='-'&&!normalize('price',value)))continue;
    const keys=Object.keys(itemLabels);
    items.push(Object.fromEntries(keys.map((key,index)=>[key,field(key,cells[index]==='-'?'':cells[index],line)])) as Doc['items'][number]);
  }
  return {fields,items,text:lines.map(line=>line.text).join('\n')};
}
