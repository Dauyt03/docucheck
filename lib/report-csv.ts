import type {Report} from './model';
export function reportCsv(report:Report){
  const rows=[['Verification',report.id],['Date',report.date],['Supplier',report.supplier,report.supplierBin],['Status',report.status],['Successful checks',String(report.passed)],['Demo',report.demo?'Yes':'No'],[],['Document type','Document'],...report.documents.map(d=>[d.type,d.name]),[],['Severity','Type','Document','Expected','Actual','Difference','Explanation','Recommended action','Decision'],...report.issues.map(i=>[i.severity,i.type,report.documents.find(d=>d.id===i.doc)?.name||i.doc,i.expected,i.actual,i.difference,i.explanation,i.action,i.dismissed?'False positive':'Open']),[],['Reviewed at','Field','Previous value','Confirmed value'],...report.audit.map(a=>[a.at,a.field,a.before,a.after])];
  return '\uFEFF'+rows.map(row=>row.map(value=>'"'+(/^[=+@\t\r]|^-(?!\d+(?:\.\d+)?$)/.test(value)?"'":'')+value.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
