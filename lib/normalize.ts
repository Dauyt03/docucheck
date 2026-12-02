import Decimal from 'decimal.js';
export function numeric(input:string) {
  let value=input.trim().replace(/\s*(?:KZT|тенге|тг\.?)$/iu,'').replace(/[\s\u00a0₸%]/g,'');
  if (value.includes(',') && value.includes('.')) value=value.lastIndexOf(',')>value.lastIndexOf('.') ? value.replace(/\./g,'').replace(',','.') : value.replace(/,/g,'');
  else if (/^-?\d{1,3}(,\d{3})+$/.test(value)) value=value.replace(/,/g,'');
  else value=value.replace(',','.');
  return /^-?\d+(\.\d+)?$/.test(value) ? new Decimal(value).toFixed() : '';
}
export function dateValue(input:string) {
  const parts=input.trim().match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (!parts) return '';
  const [,a,b,c]=parts;
  const date=(a.length===4 ? [a,b,c] : [c.length===2?'20'+c:c,b,a]).map(x=>x.padStart(2,'0')).join('-');
  const parsed=new Date(date);
  return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===date ? date : '';
}
export function normalize(key:string,value:string){
  if (['subtotal','vat','total','quantity','price','rate'].includes(key)) return numeric(value);
  if (['date','due','delivery'].includes(key)) return dateValue(value);
  if (['bin','buyerBin'].includes(key)) return value.replace(/\s/g,'');
  if (key==='currency') {
    const code=value.trim().toUpperCase().replace(/^(ТЕНГЕ|ТГ\.?|₸)$/,'KZT');
    return /^[A-Z]{3}$/.test(code)&&Intl.supportedValuesOf('currency').includes(code)?code:'';
  }
  return value.trim();
}
