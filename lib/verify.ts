import Decimal from 'decimal.js';
import {Doc,Issue,Mapping,Report} from './model';
const canonical=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const verified=(field:{value:string;status:string})=>field.value&&field.status!=='Needs Review'?field.value:'';
export function check(documents:Doc[],all:Doc[],mappings:Mapping={},previous?:Report):Report{
  const [order,invoice,delivery]=documents;
  const issues:Issue[]=[];
  let passed=0;
  const successful:NonNullable<Report['successful']>=[];
  const add=(doc:Doc,key:string,type:string,severity:Issue['severity'],expected:string,actual:string,difference:string,explanation:string,action:string)=>{
    const id=[doc.id,key].join(':');
    const dismissed=previous?.issues.some(item=>item.id===id&&item.dismissed&&item.expected===expected&&item.actual===actual);
    issues.push({id,doc:doc.id,type,severity,expected,actual,difference,explanation,action,dismissed});
  };
  const missing=(doc:Doc,key:string,label:string)=>add(doc,'missing-'+key,'Incomplete check','Information',label,'Requires review','—',label+' is missing or uncertain.','Open the document and confirm the value.');
  const compare=(doc:Doc,key:string,type:string,severity:Issue['severity'],expected:string,actual:string,explanation:string,action:string,number=false)=>{
    if(!expected||!actual){missing(doc,key,type);return;}
    if(number?new Decimal(expected).eq(actual):canonical(expected)===canonical(actual)){passed++;successful.push({doc:doc.id,type,expected,actual});return;}
    add(doc,key,type,severity,expected,actual,number?new Decimal(actual).minus(expected).toFixed():'—',explanation,action);
  };
  const f=(doc:Doc,key:keyof Doc['fields'])=>verified(doc.fields[key]);
  for(const doc of documents){
    if(!f(doc,'number')) missing(doc,'number','Document number');
    if(!f(doc,'date')) missing(doc,'date','Document date');
    if(!/^\d{12}$/.test(f(doc,'bin'))) missing(doc,'bin','12-digit supplier BIN / IIN');
    for(const [key,label] of [['buyer','Buyer name'],['buyerBin','Buyer BIN / IIN'],['address','Supplier address']] as const){
      if(!f(doc,key)) add(doc,'optional-'+key,'Optional field','Information',label,'Unavailable','—',label+' was unavailable or uncertain.','Confirm the field if needed.');
    }
  }
  for(const doc of [invoice,delivery]){
    for(const [key,label] of [['supplier','Supplier name'],['bin','Supplier BIN / IIN']] as const){
      compare(doc,key,label+' mismatch','Critical',f(order,key),f(doc,key),label+' differs from the purchase order.','Confirm supplier details before approving payment.');
    }
    for(const [key,label] of [['address','Supplier address'],['buyer','Buyer name'],['buyerBin','Buyer BIN / IIN'],['reference','Purchase order reference']] as const){
      const expected=f(order,key==='reference'?'number':key),actual=f(doc,key);
      if(expected&&actual) compare(doc,key,label+' mismatch',key==='reference'?'Warning':'Critical',expected,actual,label+' differs from the purchase order.','Confirm that these documents belong to the same transaction.');
    }
    const date=f(doc,'date'), orderDate=f(order,'date');
    if(date&&orderDate){
      if(date<orderDate) add(doc,'chronology','Date inconsistency','Warning',orderDate,date,'—','The document predates the purchase order.','Confirm the transaction dates.');
      else passed++;
    }
    for(const key of ['due','delivery'] as const){
      const related=f(doc,key);
      if(related&&date){
        if(related<date) add(doc,key+'-date','Date inconsistency','Warning',date,related,'—','The '+key+' date precedes the document date.','Confirm the transaction dates.');
        else passed++;
      }
    }
  }
  const comparableMoney=f(order,'currency')&&f(invoice,'currency')&&canonical(f(order,'currency'))===canonical(f(invoice,'currency'));
  compare(invoice,'currency','Currency mismatch','Critical',f(order,'currency'),f(invoice,'currency'),'The invoice currency differs from the order.','Confirm the agreed currency.');
  for(const doc of [order,invoice]){
    const subtotal=f(doc,'subtotal'), vat=f(doc,'vat'), total=f(doc,'total');
    if(subtotal&&vat&&total) compare(doc,'arithmetic','Total calculation','Critical',new Decimal(subtotal).plus(vat).toFixed(),total,'Subtotal and VAT do not add up to the total.','Recalculate the document total.',true);
    else missing(doc,'arithmetic','Subtotal, VAT and total');
    if(doc.items.length&&doc.items.every(item=>verified(item.total))&&subtotal) compare(doc,'line-sum','Line totals','Critical',doc.items.reduce((sum,item)=>sum.plus(item.total.value),new Decimal(0)).toFixed(),subtotal,'Line totals do not add up to the subtotal.','Review the line amounts and subtotal.',true);
  }
  if(comparableMoney) {
    compare(invoice,'total','Invoice total mismatch','Critical',f(order,'total'),f(invoice,'total'),'Invoice total does not match purchase order.','Confirm the agreed total before approving payment.',true);
    if(f(order,'total')===f(invoice,'total')&&f(order,'subtotal')!==f(invoice,'subtotal'))compare(invoice,'subtotal','Subtotal mismatch','Warning',f(order,'subtotal'),f(invoice,'subtotal'),'The invoice subtotal differs despite equal totals.','Review the tax and subtotal amounts.',true);
    compare(invoice,'vat','VAT amount mismatch','Warning',f(order,'vat'),f(invoice,'vat'),'Invoice VAT differs from the purchase order.','Confirm the tax calculation.',true);
  }
  if(!order.items.length) missing(order,'lines','Purchase order line items');
  for(const doc of [invoice,delivery]){
    if(!doc.items.length) missing(doc,'lines','Product line items');
    const matched=new Set<number>();
    for(const [index,item] of order.items.entries()){
      const manual=mappings[doc.type+':'+index];
      const candidates=doc.items.map((row,i)=>({row,i})).filter(({row})=>verified(item.sku)&&verified(row.sku)?canonical(item.sku.value)===canonical(row.sku.value):!!verified(item.name)&&!!verified(row.name)&&canonical(item.name.value)===canonical(row.name.value));
      const match=manual!==undefined?manual:candidates.length===1?candidates[0].i:-1;
      const row=doc.items[match];
      if(!row||matched.has(match)){
        add(doc,'product-'+index,'Unmatched product','Warning',item.name.value||item.sku.value||'Order line', 'Unmatched','—','A unique product match could not be established.','Map the order line to a document line manually.');continue;
      }
      matched.add(match);
      const product=item.name.value||item.sku.value;
      compare(doc,'quantity-'+index,'Quantity discrepancy','Warning',verified(item.quantity),verified(row.quantity),doc.type+' quantity differs from the purchase order for '+product+'.','Confirm the quantity with the supplier.',true);
      compare(doc,'unit-'+index,'Unit mismatch','Warning',item.unit.value,row.unit.value,'Units differ for '+product+'.','Confirm that quantities use the same unit.');
      if(doc===invoice&&comparableMoney){
        for(const [source,line] of [[order,item],[invoice,row]] as const){
          const quantity=verified(line.quantity),price=verified(line.price),total=verified(line.total);
          if(quantity&&price&&total)compare(source,'line-total-'+index,'Line total calculation','Critical',new Decimal(quantity).times(price).toDecimalPlaces(2).toFixed(),total,'Quantity multiplied by unit price differs from the line total.','Confirm the line calculation or any applied discount.',true);
          else missing(source,'line-total-'+index,'Quantity, unit price and line total');
        }
        compare(doc,'price-'+index,'Unit price discrepancy','Warning',verified(item.price),verified(row.price),'Invoice unit price differs from the purchase order for '+product+'.','Confirm the agreed unit price with the supplier.',true);
        if(verified(item.rate)&&verified(row.rate)) compare(doc,'rate-'+index,'VAT rate mismatch','Warning',item.rate.value,row.rate.value,'The VAT rate differs for '+product+'.','Confirm the applicable tax rate.',true);
      }
    }
    if(order.items.length) doc.items.forEach((row,index)=>{if(!matched.has(index))add(doc,'extra-'+index,'Unexpected line item','Warning','Matching order line',row.name.value||'Unidentified item','—','This item has no matched purchase order line.','Review the line or map it manually.');});
  }
  const signature=['bin','number','date','total'] as const;
  const duplicate=all.find(doc=>doc.id!==invoice.id&&doc.type==='Invoice'&&!!doc.demo===!!invoice.demo&&(!doc.id.startsWith("demo-")||invoice.id.startsWith("demo-"))&&signature.every(key=>{const one=f(invoice,key),other=f(doc,key);return !!one&&!!other&&(key==='number'?one.toUpperCase()===other.toUpperCase():one===other);}));
  if(duplicate)add(invoice,'duplicate','Possible duplicate invoice','Critical','Unique invoice',duplicate.name,'—','Another invoice has the same supplier BIN, number, date and total.','Confirm whether this invoice was already processed.');
  else if(signature.every(key=>f(invoice,key)))passed++;
  const active=issues.filter(issue=>!issue.dismissed);
  return {id:previous?.id||'VR-'+crypto.randomUUID().slice(0,8).toUpperCase(),date:new Date().toISOString(),documents:documents.map(({id,name,type})=>({id,name,type})),supplier:f(order,'supplier'),supplierBin:f(order,'bin'),status:active.some(i=>i.severity==='Critical'||i.severity==='Warning')?'Discrepancy Found':active.some(i=>i.type==='Incomplete check'||i.type==='Unmatched product')?'Needs Review':'Verified',passed,issues,successful,audit:documents.flatMap(doc=>doc.audit.map(entry=>({...entry,field:doc.name+' · '+entry.field}))),mappings};
}
