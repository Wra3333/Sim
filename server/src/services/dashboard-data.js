const { fn, col, literal } = require('sequelize');
const { Equipment, Lesson, Repair, Template } = require('../models');

async function dashboardData({ day, time }) {
  const now = day + ' ' + time;
  const overdue = literal('(("Lesson"."date" + "Lesson"."end_time") < ' + Lesson.sequelize.escape(now) + '::timestamp)');
  const duration = 'GREATEST(EXTRACT(EPOCH FROM ("end_time" - "start_time")), 0)';
  const [equipment, repairs, lessons, templates, activeRepairs, upcoming] = await Promise.all([
    Equipment.findAll({
      attributes: ['working_status', 'write_off_status', [fn('COUNT', col('id')), 'count']],
      group: ['working_status', 'write_off_status'], raw: true
    }),
    Repair.findAll({ attributes: ['is_resolved', [fn('COUNT', col('id')), 'count']], group: ['is_resolved'], raw: true }),
    Lesson.findOne({ raw: true, attributes: [
      [literal(`COUNT(*) FILTER (WHERE status = 'Проведено')`), 'completed'],
      [literal(`COUNT(*) FILTER (WHERE status = 'Запланировано')`), 'planned'],
      [literal(`COALESCE(SUM(${duration}) FILTER (WHERE status = 'Проведено'), 0) / 3600`), 'hours'],
      [literal(`COALESCE(SUM(GREATEST(students_count,0)) FILTER (WHERE status = 'Проведено'), 0)`), 'participants'],
      [literal(`COALESCE(SUM(${duration} * GREATEST(COALESCE(students_count, 0), 0)) FILTER (WHERE status = 'Проведено'), 0) / 3600`), 'personHours']
    ] }),
    Template.count({ where: { is_active: true } }),
    Repair.findAll({
      where: { is_resolved: false }, order: [['created_at', 'DESC'], ['id', 'DESC']], limit: 5,
      attributes: ['id', 'created_at', 'detection_date', 'nature_of_malfunction', 'detected_by'],
      include: [{ association: 'equipment', attributes: ['id', 'name'] }]
    }),
    Lesson.findAll({
      where: { status: 'Запланировано' },
      attributes: ['id', 'title', 'date', 'start_time', 'end_time', 'teacher', 'group', 'status',
        [literal(`CASE WHEN jsonb_typeof(equipment_list) = 'array' THEN jsonb_array_length(equipment_list) ELSE 0 END`), 'equipmentCount']],
      order: [[overdue, 'DESC NULLS LAST'],
        [literal(`CASE WHEN ${overdue.val} THEN "Lesson"."date" + "Lesson"."start_time" END`), 'DESC NULLS LAST'],
        ['date', 'ASC'], ['start_time', 'ASC'], ['id', 'ASC']],
      limit: 6, raw: true
    })
  ]);
  const other = new Map();
  let equipmentOk = 0;
  for (const row of equipment) {
    const count = Number(row.count);
    if (row.working_status === 'Исправен' && row.write_off_status !== 'Списан') {
      equipmentOk += count;
    } else {
      const label = row.write_off_status === 'Списан' ? 'Списано' : row.working_status || 'Статус не указан';
      other.set(label, (other.get(label) || 0) + count);
    }
  }
  const equipmentWarn = [...other.values()].reduce((sum, count) => sum + count, 0);
  const total = equipmentOk + equipmentWarn;
  return {
    stats: {
      equipment: total, equipmentOk, equipmentWarn,
      equipmentHealth: total ? Math.round(equipmentOk / total * 1000) / 10 : 0,
      repairsActive: Number(repairs.find(row => row.is_resolved === false)?.count || 0),
      lessonsCompleted: Number(lessons.completed), lessonsPlanned: Number(lessons.planned),
      hours: Number(lessons.hours), participants: Number(lessons.participants),
      templatesActive: templates
    },
    personHours: Number(lessons.personHours),
    otherStates: [...other],
    activeRepairs,
    upcoming
  };
}

module.exports = dashboardData;
