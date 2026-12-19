const { Op, QueryTypes } = require('sequelize');
const { Equipment, Lesson, WorkTime } = require('../models');

const dateKey = value => String(value || '').slice(0, 10);
const uniqueCount = values => new Set(values.map(value => String(value ?? '').trim()).filter(Boolean)).size;
const numeric = value => Number(value) || 0;

function personHours(lesson) {
  const seconds = value => {
    const parts = String(value || '').match(/^([0-9]{1,2}):([0-9]{2})(?::([0-9]{2}))?$/);
    return parts ? Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3] || 0) : NaN;
  };
  const duration = (seconds(lesson.end_time) - seconds(lesson.start_time)) / 3600;
  return Number.isFinite(duration) && duration > 0 ? duration * Math.max(0, numeric(lesson.students_count)) : 0;
}

function lessonWhere(filters) {
  const where = { status: 'Проведено' };
  for (const field of ['group', 'faculty', 'specialty', 'course', 'teacher']) {
    if (filters[field]) where[field] = filters[field];
  }
  if (filters.participantType) where.participant_type = filters.participantType;
  if (filters.dateFrom || filters.dateTo) {
    where.date = {
      ...(filters.dateFrom ? { [Op.gte]: filters.dateFrom } : {}),
      ...(filters.dateTo ? { [Op.lte]: filters.dateTo } : {})
    };
  }
  return where;
}

function equipmentMetrics(equipment, rows, filters) {
  const lessons = [...new Map(rows.map(row => [row.lesson.id, row.lesson])).values()];
  const dates = lessons.map(lesson => dateKey(lesson.date)).filter(Boolean).sort();
  const months = new Map();
  const levels = new Map();
  for (const lesson of lessons) {
    const month = dateKey(lesson.date).slice(0, 7);
    if (month) months.set(month, (months.get(month) || 0) + 1);
    const level = lesson.participant_type || 'Не указано';
    levels.set(level, (levels.get(level) || 0) + 1);
  }

  const start = dateKey(filters.dateFrom || dates[0]).slice(0, 7);
  const end = dateKey(filters.dateTo || dates.at(-1)).slice(0, 7);
  if (start && end && start <= end) {
    const month = new Date(start + '-01T00:00:00Z');
    for (let index = 0; index < 1200 && month.toISOString().slice(0, 7) <= end; index++, month.setUTCMonth(month.getUTCMonth() + 1)) {
      const key = month.toISOString().slice(0, 7);
      if (!months.has(key)) months.set(key, 0);
    }
  }

  return {
    id: equipment.id,
    name: equipment.name || `Оборудование № ${equipment.id}`,
    lessons: lessons.length,
    hours: rows.reduce((sum, row) => sum + numeric(row.total_hours), 0),
    people: lessons.reduce((sum, lesson) => sum + numeric(lesson.students_count), 0),
    personHours: lessons.reduce((sum, lesson) => sum + personHours(lesson), 0),
    last: dates.at(-1) || '',
    groups: uniqueCount(lessons.map(lesson => lesson.group)),
    teachers: uniqueCount(lessons.map(lesson => lesson.teacher)),
    months: [...months].sort(([a], [b]) => a.localeCompare(b)).map(([label, count]) => ({ label, count })),
    levels: [...levels].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }))
  };
}

async function analytics(filters) {
  const { page = 1, limit = 24, equipmentIds = [], equipmentId, summary = true, sortDirection = 'desc' } = filters;
  const where = lessonWhere(filters);
  if (equipmentId) {
    if (equipmentIds.length && !equipmentIds.includes(equipmentId)) return { items: [], total: 0 };
    const { count, rows } = await Lesson.findAndCountAll({
      where,
      include: [{ model: WorkTime, as: 'workTimes', where: { equipment_id: equipmentId }, required: true }],
      distinct: true,
      order: [['date', sortDirection.toUpperCase()], ['id', 'ASC'], [{ model: WorkTime, as: 'workTimes' }, 'id', 'ASC']],
      limit,
      offset: (page - 1) * limit
    });
    return { items: rows.map(row => {
      const { workTimes, ...lesson } = row.toJSON();
      return { ...workTimes[0], lesson };
    }), total: count };
  }

  const sequelize = Equipment.sequelize;
  const bindings = { pageLimit: limit, pageOffset: (page - 1) * limit, equipmentIds };
  const predicates = ["l.status = 'Проведено'"];
  const columns = { group: '"group"', faculty: 'faculty', specialty: 'specialty', course: 'course',
    teacher: 'teacher', participantType: 'participant_type' };
  for (const [field, column] of Object.entries(columns)) {
    if (filters[field]) {
      predicates.push('l.' + column + ' = :' + field);
      bindings[field] = filters[field];
    }
  }
  if (filters.dateFrom) {
    predicates.push('l.date >= :dateFrom');
    bindings.dateFrom = filters.dateFrom;
  }
  if (filters.dateTo) {
    predicates.push('l.date <= :dateTo');
    bindings.dateTo = filters.dateTo;
  }
  const whereLessons = predicates.join(' AND ');
  const whereEquipment = equipmentIds.length ? 'WHERE e.id IN (:equipmentIds)' : '';
  const whereWork = equipmentIds.length ? 'WHERE w.equipment_id IN (:equipmentIds)' : '';
  const ordering = { inventory: 'lower(inventory_number)', status: 'lower(working_status::text)', name: 'lower(name)', hours: 'hours', personHours: '"personHours"', people: 'people', lessonCount: '"lessonCount"' };
  const direction = filters.metricDirection === 'asc' ? 'ASC' : 'DESC';
  const order = ordering[filters.metricSort] ? ordering[filters.metricSort] + ' ' + direction + ', id ASC' : 'id ASC';
  const rows = await sequelize.query(
    'WITH filtered_lessons AS (SELECT l.* FROM lessons l WHERE ' + whereLessons + '), ' +
    'equipment_lessons AS (SELECT w.equipment_id, w.lesson_id, SUM(COALESCE(w.total_hours, 0)) AS hours ' +
    'FROM work_times w JOIN filtered_lessons l ON l.id = w.lesson_id ' + whereWork + ' GROUP BY w.equipment_id, w.lesson_id), ' +
    'ranked AS (SELECT e.id, e.name, e.inventory_number, e.working_status, e.manufacturer, ' +
    'SUM(GREATEST(EXTRACT(EPOCH FROM (l.end_time - l.start_time)), 0) * ' +
    'GREATEST(COALESCE(l.students_count, 0), 0))::float8 / 3600 AS "personHours", ' +
    'SUM(el.hours)::float8 AS hours, SUM(COALESCE(l.students_count, 0))::int AS people, COUNT(*)::int AS "lessonCount" ' +
    'FROM equipment_lessons el JOIN filtered_lessons l ON l.id = el.lesson_id JOIN equipment e ON e.id = el.equipment_id ' +
    'GROUP BY e.id), ' +
    'page AS (SELECT row_number() OVER (ORDER BY ' + order + ') AS ordinal, ranked.* FROM ranked ORDER BY ' + order +
    ' LIMIT :pageLimit OFFSET :pageOffset) ' +
    'SELECT (SELECT COUNT(*)::int FROM ranked) AS total, ' +
    "COALESCE((SELECT jsonb_agg(to_jsonb(page) - 'ordinal' ORDER BY ordinal) FROM page), '[]'::jsonb) AS items" +
    (summary ? ', (SELECT COUNT(*)::int FROM equipment e ' + whereEquipment + ') AS "equipmentScopeCount", ' +
      '(SELECT COUNT(*)::int FROM filtered_lessons l ' + (equipmentIds.length ? 'WHERE EXISTS (SELECT 1 FROM equipment_lessons el WHERE el.lesson_id = l.id)' : '') +
      ') AS "lessonCount", ' +
      '(SELECT COALESCE(SUM(GREATEST(EXTRACT(EPOCH FROM (l.end_time - l.start_time)), 0) * ' +
      'GREATEST(COALESCE(l.students_count, 0), 0)), 0)::float8 / 3600 FROM filtered_lessons l ' +
      (equipmentIds.length ? 'WHERE EXISTS (SELECT 1 FROM equipment_lessons el WHERE el.lesson_id = l.id)' : '') + ') AS "personHours"' : ''),
    { replacements: bindings, type: QueryTypes.SELECT }
  );
  const pageResult = rows[0];
  if (!summary) return pageResult;

  pageResult.comparison = [];
  if (equipmentIds.length) {
    const [equipment, records] = await Promise.all([
      Equipment.findAll({ where: { id: { [Op.in]: equipmentIds } }, attributes: ['id', 'name'], order: [['id', 'ASC']] }),
      WorkTime.findAll({
        where: { equipment_id: { [Op.in]: equipmentIds } }, attributes: ['equipment_id', 'total_hours'],
        include: [{ model: Lesson, as: 'lesson', where,
          attributes: ['id', 'date', 'start_time', 'end_time', 'students_count', 'group', 'teacher', 'participant_type'] }]
      })
    ]);
    const byEquipment = new Map();
    for (const row of records) {
      if (!byEquipment.has(row.equipment_id)) byEquipment.set(row.equipment_id, []);
      byEquipment.get(row.equipment_id).push(row);
    }
    pageResult.comparison = equipment.filter(item => byEquipment.has(item.id))
      .map(item => equipmentMetrics(item, byEquipment.get(item.id), filters));
  }
  return pageResult;
}

module.exports = analytics;
