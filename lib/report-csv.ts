import type {Report} from './model';
import {tr,trField} from './ru';
export function reportCsv(report:Report){
  const rows=[['Проверка',report.id],['Дата',report.date],['Поставщик',report.supplier,report.supplierBin],['Статус',tr(report.status)],['Успешные проверки',String(report.passed)],['Демо',report.demo?'Да':'Нет'],[],['Тип документа','Документ'],...report.documents.map(d=>[tr(d.type),d.name]),[],['Важность','Тип','Документ','Ожидалось','Фактически','Разница','Пояснение','Рекомендация','Решение'],...report.issues.map(i=>[tr(i.severity),tr(i.type),report.documents.find(d=>d.id===i.doc)?.name||i.doc,tr(i.expected),tr(i.actual),i.difference,tr(i.explanation),tr(i.action),i.dismissed?'Ложное срабатывание':'Открыто']),[],['Время правки','Поле','Прежнее значение','Подтверждённое значение'],...report.audit.map(a=>[a.at,trField(a.field),a.before,a.after])];
  return '\uFEFF'+rows.map(row=>row.map(value=>'"'+(/^[=+@\t\r]|^-(?!\d+(?:\.\d+)?$)/.test(value)?"'":'')+value.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
