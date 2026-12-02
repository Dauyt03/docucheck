// Russian display text. Internal values (statuses, document types, issue types) stay in English
// because the verification logic and stored data compare them; they are translated when shown.
const dict:Record<string,string>={
  // navigation
  'Dashboard':'Обзор','Documents':'Документы','Verification':'Проверка','Discrepancies':'Расхождения','Suppliers':'Поставщики','Reports':'Отчёты','Settings':'Настройки',
  // statuses and severities
  'Verified':'Проверено','Needs Review':'Требует проверки','Discrepancy Found':'Найдены расхождения','Processing':'Обработка',
  'Critical':'Критично','Warning':'Предупреждение','Information':'Информация','Extracted':'Извлечено','Confirmed':'Подтверждено',
  'Queued':'В очереди','Uploading':'Загрузка','Extracting text':'Извлечение текста','Complete':'Готово','Failed':'Ошибка',
  // document types
  'Invoice':'Счёт','Purchase Order':'Заказ на покупку','Delivery Note':'Накладная','Acceptance Certificate':'Акт приёмки','Contract':'Договор',
  // fields
  'Document number':'Номер документа','Document date':'Дата документа','Due date':'Срок оплаты','Delivery date':'Дата поставки',
  'Supplier name':'Название поставщика','Supplier BIN / IIN':'БИН / ИИН поставщика','Buyer name':'Название покупателя','Buyer BIN / IIN':'БИН / ИИН покупателя',
  'Supplier address':'Адрес поставщика','Purchase order reference':'Ссылка на заказ','Currency':'Валюта','Subtotal':'Сумма без НДС','VAT amount':'Сумма НДС','Total amount':'Итоговая сумма',
  'Product name':'Наименование товара','SKU':'Артикул','Quantity':'Количество','Unit':'Единица','Unit price':'Цена за единицу','VAT rate':'Ставка НДС','Line total':'Сумма строки',
  'Invoice total':'Сумма счёта',
  // issue types
  'Incomplete check':'Неполная проверка','Optional field':'Необязательное поле','Date inconsistency':'Несоответствие дат','Total calculation':'Расчёт итога',
  'Line totals':'Суммы по строкам','Unmatched product':'Товар не сопоставлен','Quantity discrepancy':'Расхождение количества','Line total calculation':'Расчёт суммы строки',
  'Unit price discrepancy':'Расхождение цены за единицу','Unexpected line item':'Лишняя позиция','Possible duplicate invoice':'Возможный дубликат счёта',
  'Currency mismatch':'Несовпадение валюты','Invoice total mismatch':'Несовпадение суммы счёта','Subtotal mismatch':'Несовпадение суммы без НДС',
  'VAT amount mismatch':'Несовпадение суммы НДС','Unit mismatch':'Несовпадение единиц измерения','VAT rate mismatch':'Несовпадение ставки НДС',
  // expected / actual placeholders
  'Requires review':'Требует проверки','Unavailable':'Недоступно','Unmatched':'Не сопоставлено','Order line':'Строка заказа','Matching order line':'Соответствующая строка заказа',
  'Unidentified item':'Неопознанная позиция','Unique invoice':'Уникальный счёт','12-digit supplier BIN / IIN':'12-значный БИН / ИИН поставщика',
  'Subtotal, VAT and total':'Сумма без НДС, НДС и итог','Purchase order line items':'Позиции заказа на покупку','Product line items':'Товарные позиции',
  'Quantity, unit price and line total':'Количество, цена за единицу и сумма строки',
  // explanations
  'The document predates the purchase order.':'Документ датирован раньше заказа на покупку.',
  'The due date precedes the document date.':'Срок оплаты раньше даты документа.',
  'The delivery date precedes the document date.':'Дата поставки раньше даты документа.',
  'The invoice currency differs from the order.':'Валюта счёта отличается от валюты заказа.',
  'Subtotal and VAT do not add up to the total.':'Сумма без НДС и НДС не дают итоговую сумму.',
  'Line totals do not add up to the subtotal.':'Суммы строк не сходятся с суммой без НДС.',
  'Invoice total does not match purchase order.':'Сумма счёта не совпадает с заказом на покупку.',
  'The invoice subtotal differs despite equal totals.':'Сумма без НДС в счёте отличается при одинаковых итогах.',
  'Invoice VAT differs from the purchase order.':'НДС в счёте отличается от заказа на покупку.',
  'A unique product match could not be established.':'Не удалось однозначно сопоставить товар.',
  'Quantity multiplied by unit price differs from the line total.':'Количество, умноженное на цену, не равно сумме строки.',
  'This item has no matched purchase order line.':'Для этой позиции нет строки в заказе на покупку.',
  'Another invoice has the same supplier BIN, number, date and total.':'Другой счёт имеет тот же БИН поставщика, номер, дату и сумму.',
  // recommended actions
  'Open the document and confirm the value.':'Откройте документ и подтвердите значение.',
  'Confirm the field if needed.':'При необходимости подтвердите поле.',
  'Confirm supplier details before approving payment.':'Проверьте данные поставщика перед оплатой.',
  'Confirm that these documents belong to the same transaction.':'Убедитесь, что документы относятся к одной сделке.',
  'Confirm the transaction dates.':'Проверьте даты сделки.',
  'Confirm the agreed currency.':'Уточните согласованную валюту.',
  'Recalculate the document total.':'Пересчитайте итог документа.',
  'Review the line amounts and subtotal.':'Проверьте суммы строк и сумму без НДС.',
  'Confirm the agreed total before approving payment.':'Уточните согласованную сумму перед оплатой.',
  'Review the tax and subtotal amounts.':'Проверьте налог и сумму без НДС.',
  'Confirm the tax calculation.':'Проверьте расчёт налога.',
  'Map the order line to a document line manually.':'Сопоставьте строку заказа со строкой документа вручную.',
  'Confirm the quantity with the supplier.':'Уточните количество у поставщика.',
  'Confirm that quantities use the same unit.':'Убедитесь, что количества указаны в одних единицах.',
  'Confirm the line calculation or any applied discount.':'Проверьте расчёт строки или применённую скидку.',
  'Confirm the agreed unit price with the supplier.':'Уточните согласованную цену у поставщика.',
  'Confirm the applicable tax rate.':'Уточните применимую ставку налога.',
  'Review the line or map it manually.':'Проверьте строку или сопоставьте её вручную.',
  'Confirm whether this invoice was already processed.':'Проверьте, не был ли этот счёт уже обработан.',
  // errors and notes
  'Fictional demo document':'Вымышленный демо-документ',
  'No readable text was extracted. Enter the required fields manually.':'Не удалось извлечь читаемый текст. Введите обязательные поля вручную.',
  'Choose a supported document up to 15 MB.':'Выберите поддерживаемый документ размером до 15 МБ.',
  'Upload a valid PDF, PNG, JPG or JPEG file.':'Загрузите корректный файл PDF, PNG, JPG или JPEG.',
  'Enter a company name and 12-digit BIN.':'Введите название компании и 12-значный БИН.',
  'A supplier with this BIN already exists.':'Поставщик с таким БИН уже существует.',
  'Document is unavailable.':'Документ недоступен.','Document not found':'Документ не найден.','Line item not found.':'Строка не найдена.','Invalid field.':'Недопустимое поле.',
  'Enter a valid value for this field.':'Введите корректное значение для этого поля.',
  'BIN / IIN must contain 12 digits.':'БИН / ИИН должен содержать 12 цифр.',
  'Complete the required field to resolve this check.':'Заполните обязательное поле, чтобы закрыть эту проверку.',
  'Choose three documents to compare.':'Выберите три документа для сверки.',
  'Select documents in the correct order.':'Выберите документы в правильном порядке.',
  'Unknown action.':'Неизвестное действие.','Browser storage is unavailable.':'Хранилище браузера недоступно.',
  'The request failed.':'Запрос не выполнен.','Upload failed.':'Не удалось загрузить файл.','The upload connection was interrupted.':'Соединение при загрузке прервалось.',
  'False positive':'Ложное срабатывание','Open':'Открыто','Yes':'Да','No':'Нет'
};
const rules:[RegExp,(m:RegExpMatchArray)=>string][]=[
  [/^(.+) quantity differs from the purchase order for (.+)\.$/,m=>'Количество в документе «'+tr(m[1])+'» отличается от заказа для позиции «'+m[2]+'».'],
  [/^Invoice unit price differs from the purchase order for (.+)\.$/,m=>'Цена за единицу в счёте отличается от заказа для позиции «'+m[1]+'».'],
  [/^Units differ for (.+)\.$/,m=>'Единицы измерения различаются для позиции «'+m[1]+'».'],
  [/^The VAT rate differs for (.+)\.$/,m=>'Ставка НДС различается для позиции «'+m[1]+'».'],
  [/^(.+) differs from the purchase order\.$/,m=>tr(m[1])+': значение отличается от заказа на покупку.'],
  [/^(.+) is missing or uncertain\.$/,m=>tr(m[1])+': значение отсутствует или требует проверки.'],
  [/^(.+) was unavailable or uncertain\.$/,m=>tr(m[1])+': значение недоступно или требует проверки.'],
  [/^(.+) mismatch$/,m=>'Несовпадение: '+tr(m[1])],
  [/^Line (\d+)$/,m=>'Строка '+m[1]]
];
export function tr(text:string):string{
  if(!text)return text;
  if(Object.hasOwn(dict,text))return dict[text];
  for(const [pattern,render] of rules){const match=text.match(pattern);if(match)return render(match);}
  return text;
}
const keys:Record<string,string>={number:'Document number',date:'Document date',due:'Due date',delivery:'Delivery date',supplier:'Supplier name',bin:'Supplier BIN / IIN',buyer:'Buyer name',buyerBin:'Buyer BIN / IIN',address:'Supplier address',reference:'Purchase order reference',currency:'Currency',subtotal:'Subtotal',vat:'VAT amount',total:'Total amount',name:'Product name',sku:'SKU',quantity:'Quantity',unit:'Unit',price:'Unit price',rate:'VAT rate'};
// Audit entries look like "INV-1.pdf · Line 2 · quantity" or "total".
export function trField(field:string):string{
  const parts=field.split(' · ');
  const line=parts.some(part=>/^Line \d+$/.test(part));
  return parts.map(part=>part==='total'&&line?tr('Line total'):Object.hasOwn(keys,part)?tr(keys[part]):tr(part)).join(' · ');
}
