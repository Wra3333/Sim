const { Equipment, Template } = require('../models');
const { MoleculerClientError } = require('moleculer').Errors;

const education = {
  "vo_specialist": "ВО (специалитет)",
  "vo_residency": "ВО (ординатура)",
  "aspirantura": "Аспирантура",
  "pa": "ПА",
  "psa": "ПСА",
  "dpo_pp": "ДПО — ПП",
  "dpo_pk_vo": "ДПО — ПК (ВО)",
  "dpo_pk_spo": "ДПО — ПК (СПО)",
  "do": "ДО",
  "master_class": "Мастер-класс"
};

const types = {
  lessons: ['Занятия', 'lessons.list', {
    title:'Занятие', date:'Дата', start_time:'Начало', end_time:'Окончание', status:'Статус',
    teacher:'Преподаватель', group:'Группа', students_count:'Студенты', participant_type:'Уровень образования',
    faculty:'Факультет', specialty:'Специальность', course:'Курс', template:'Шаблон', devices:'Оборудование', notes:'Примечания'
  }],
  templates: ['Шаблоны', 'templates.list', {
    title:'Название', category:'Категория', discipline:'Дисциплина', is_active:'Активен',
    description:'Описание', tags:'Метатеги', devices:'Оборудование', created_at:'Создан', updated_at:'Изменён'
  }],
  repairs: ['Неисправности', 'repairs.list', {
    name:'Оборудование', inventory_number:'Инвентарный номер', detection_date:'Дата обнаружения',
    nature_of_malfunction:'Неисправность', detected_by:'Кто выявил', repair_possibility:'Возможность ремонта',
    is_resolved:'Устранена', resolution_date:'Дата закрытия', resolved_by:'Кто устранил',
    resolution_status:'Результат', write_off_reason:'Причина списания'
  }],
  analytics: ['Аналитика оборудования', 'worktime.analytics', {
    name:'Оборудование', inventory_number:'Инвентарный номер', working_status:'Состояние', hours:'Наработка, ч',
    personHours:'Человеко-часы', people:'Учтённые участия', lessonCount:'Занятия'
  }]
};

function value(v) {
  if (v == null || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Да' : 'Нет';
  if (typeof v === 'number') return +v.toFixed(2);
  if (Array.isArray(v)) return v.join(', ') || '—';
  if (v instanceof Date || /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleString('ru-RU');
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split('-').reverse().join('.');
  return String(v);
}

async function enrich(items) {
  const ids = items.flatMap(r => (r.equipment_list || []).map(d => d.equipment_id)).filter(Boolean);
  const templates = items.map(r => r.template_id).filter(Boolean);
  const devices = new Map((ids.length ? await Equipment.findAll({where:{id:[...new Set(ids)]},
    attributes:['id','name','inventory_number'],raw:true}) : []).map(d => [d.id,d]));
  const titles = new Map((templates.length ? await Template.findAll({where:{id:templates},
    attributes:['id','title'],raw:true}) : []).map(t => [t.id,t.title]));
  return items.map(item => {
    const row = item.toJSON ? item.toJSON() : item;
    const list = (row.equipment_list || []).map(entry => {
      const d = devices.get(Number(entry.equipment_id));
      return (d ? d.name + ' (' + value(d.inventory_number) + ')' : '№' + entry.equipment_id) + ' × ' + (entry.quantity || 1);
    });
    return {...row, participant_type:education[row.participant_type] || row.participant_type, name:row.equipment?.name || row.name, inventory_number:row.equipment?.inventory_number || row.inventory_number,
      devices:list.join('\n'), template:titles.get(row.template_id) || (row.template_id && '№' + row.template_id)};
  });
}

module.exports = async ctx => {
  const {kind, format, filters, id} = ctx.params;
  const [title, action, columns] = types[kind];
  const fields = {id:'ID', ...columns};
  const params = {...filters, limit:100, summary:false};
  for (const key of ['catalog','filterOptions','equipmentId','id']) delete params[key];
  if (id && kind === 'analytics') {
    if (params.equipmentIds?.length && !params.equipmentIds.includes(id)) throw new MoleculerClientError('Измените фильтры',422);
    params.equipmentIds = [id];
  } else if (id) params.id = id;
  const rows = [];
  for (let page = 1; ; page++) {
    const result = await ctx.call(action, {...params,page});
    const data = await enrich(result.items);
    for (const row of data) {
      if (!id || row.id === id) rows.push(Object.keys(fields).map(key => value(row[key])));
    }
    if (!data.length || page * params.limit >= result.total) break;
  }
  if (!rows.length) throw new MoleculerClientError('Нет данных для отчёта', 422);
  const caption = title + ' · ' + new Date().toLocaleDateString('ru-RU') + ' · Записей: ' + rows.length;
  const excel = format === 'xlsx';
  let buffer;
  if (excel) {
    const ExcelJS = require('exceljs');
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet(title, {views:[{state:'frozen',ySplit:2}]});
    sheet.addRow([caption]);
    sheet.mergeCells(1,1,1,Object.keys(fields).length);
    sheet.addRow(Object.values(fields));
    sheet.addRows(rows);
    sheet.columns.forEach((col,i) => {
      col.width = i === 0 ? 9 : Math.min(65,Math.max(20,...rows.slice(0,100).map(row=>String(row[i]).length+3)));
      col.alignment = {vertical:'top',wrapText:true};
    });
    for (const n of [1,2]) {
      const row = sheet.getRow(n);
      row.height = 27;
      row.font = {bold:true,color:{argb:'FFFFFFFF'}};
      row.fill = {type:'pattern',pattern:'solid',fgColor:{argb:n===1?'FF912320':'FF263342'}};
    }
    sheet.autoFilter = {from:{row:2,column:1},to:{row:2,column:sheet.columnCount}};
    buffer = await book.xlsx.writeBuffer();
  } else {
    buffer = await require('./word-report')({kind,title,fields,rows});
  }
  ctx.reportInfo = { report: title, format: excel ? 'Excel' : 'Word', records: rows.length };
  ctx.meta.$responseType = 'application/vnd.openxmlformats-officedocument.' + (excel?'spreadsheetml.sheet':'wordprocessingml.document');
  ctx.meta.$responseHeaders = {'Content-Disposition':'attachment; filename="'+kind+'.'+format+'"','Cache-Control':'no-store'};
  return buffer;
};
