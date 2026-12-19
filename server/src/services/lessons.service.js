const { captureChanges } = require('../middlewares/logger.middleware');
const { Lesson, Template, WorkTime, Equipment } = require('../models');
const { Op, fn, col, literal, where: sqlWhere } = require('sequelize');
const AuthorizeMixin = require('../mixins/authorize.mixin');

const VALID_LESSON_STATUSES = ['Запланировано', 'Проведено', 'Отменено'];

const VALID_PARTICIPANT_TYPES = [
  'vo_specialist',
  'vo_residency',
  'aspirantura',
  'pa',
  'psa',
  'dpo_pp',
  'dpo_pk_vo',
  'dpo_pk_spo',
  'do',
  'master_class',
  ''
];

// ============================================
// ОБЩАЯ ПРОВЕРКА ОБОРУДОВАНИЯ
// ============================================
// «Исправен» и «Частично неисправен» — можно.
// «Требует ремонта», «В ремонте», «Списан» и write_off «На списание»/«Списан» — нельзя.
const isEquipmentInvalid = (eq) => {
  return (
    eq.working_status === 'Требует ремонта' ||
    eq.working_status === 'В ремонте' ||
    eq.working_status === 'Списан' ||
    eq.write_off_status === 'На списание' ||
    eq.write_off_status === 'Списан'
  );
};

// ============================================
// УНИКАЛЬНЫЕ ID ОБОРУДОВАНИЯ (без дублей)
// ============================================
const getUniqueEquipmentIds = (equipmentList) => {
  if (!Array.isArray(equipmentList)) return [];
  return [...new Set(
    equipmentList
      .map(item => item?.equipment_id)
      .filter(id => id !== null && id !== undefined)
  )];
};

module.exports = {
  name: 'lessons',
  mixins: [AuthorizeMixin],

  hooks: {
    before: {
      '*': ['checkIsAuthenticated', 'checkUserRole']
    }
  },

  actions: {
    // ============================================
    // CREATE — админ, методист, лаборант
    // ============================================
    create: {
      roles: ['admin', 'methodist', 'lab_assistant'],
      params: {
        title: { type: 'string', required: true, min: 1, max: 255 },
        group: { type: 'string', optional: true, max: 100 },
        teacher: { type: 'string', optional: true, max: 100 },
        students_count: { type: 'number', integer: true, min: 0, convert: true },
        date: { type: 'string', required: true, pattern: /^\d{4}-\d{2}-\d{2}$/ },
        start_time: { type: 'string', required: true, pattern: /^\d{2}:\d{2}(:\d{2})?$/ },
        end_time: { type: 'string', required: true, pattern: /^\d{2}:\d{2}(:\d{2})?$/ },
        template_id: { type: 'number', integer: true, positive: true, optional: true, convert: true },
        status: { type: 'enum', values: VALID_LESSON_STATUSES, default: 'Запланировано' },
        notes: { type: 'string', optional: true, max: 1000 },
        equipment_list: {
          type: 'array',
          items: {
            type: 'object',
            props: {
              equipment_id: { type: 'number', integer: true, positive: true },
              quantity: { type: 'number', integer: true, min: 1 }
            }
          },
          optional: true
        },
        participant_type: {
          type: 'string',
          optional: true,
          default: '',
          enum: VALID_PARTICIPANT_TYPES
        },
        faculty: { type: 'string', optional: true, max: 255 },
        specialty: { type: 'string', optional: true, max: 255 },
        course: { type: 'number', optional: true, integer: true, convert: true }
      },
      handler: async function(ctx) {
        const data = ctx.params;

        if (data.template_id) {
          const template = await Template.findByPk(data.template_id);
          if (!template) throw new Error('Шаблон не найден');
          if (!template.is_active) throw new Error('Шаблон неактивен и не может быть использован');
        }

        const startTime = data.start_time.substring(0, 5);
        const endTime = data.end_time.substring(0, 5);
        if (startTime >= endTime) {
          throw new Error('Время начала не может быть позже времени окончания');
        }

        if (data.equipment_list && data.equipment_list.length > 0) {
          const ids = data.equipment_list.map(item => item.equipment_id);
          const equipment = await Equipment.findAll({ where: { id: ids } });

          const invalid = equipment.filter(isEquipmentInvalid);

          if (invalid.length > 0) {
            const names = invalid
              .map(e => `${e.name} (статус: ${e.working_status}, списание: ${e.write_off_status})`)
              .join(', ');
            throw new Error(`Оборудование не может быть использовано в занятии: ${names}`);
          }
        }

        data.start_time = startTime;
        data.end_time = endTime;
        data.created_by = ctx.meta.user?.id;
        data.updated_by = ctx.meta.user?.id;

        data.participant_type = data.participant_type || null;
        data.group = data.group || null;
        data.teacher = data.teacher || null;
        data.faculty = data.faculty || null;
        data.specialty = data.specialty || null;
        data.course = data.course || null;

        const lesson = await Lesson.create(data);

        if (data.status === 'Проведено' && data.equipment_list && data.equipment_list.length > 0) {
          // ✅ Уникальные ID — без дублей
          const uniqueEquipmentIds = getUniqueEquipmentIds(data.equipment_list);

          for (const equipmentId of uniqueEquipmentIds) {
            await WorkTime.create({
              equipment_id: equipmentId,
              lesson_id: lesson.id,
              start_time: `${data.date} ${data.start_time}`,
              end_time: `${data.date} ${data.end_time}`,
              students_count: data.students_count || 0,
              created_by: ctx.meta.user?.id
            });
          }
        }

        return lesson;
      }
    },

    // ============================================
    // LIST — все роли
    // ============================================
    options: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      async handler() {
        const [groups, dimensions] = await Promise.all([
          Lesson.findAll({ attributes: ['group'], group: ['group'], raw: true }),
          Lesson.findAll({ attributes: ['faculty', 'specialty', 'course', 'participant_type', 'teacher'],
            group: ['faculty', 'specialty', 'course', 'participant_type', 'teacher'], raw: true })
        ]);
        return { groups: groups.map(row => row.group).filter(Boolean).sort(), dimensions };
      }
    },

    attention: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        countOnly: { type:'boolean', optional:true, convert:true },
        kind: { type: 'enum', values: ['missing', 'problem'], required: true },
        page: { type: 'number', integer: true, min: 1, max: 10000000, optional: true, convert: true }
      },
      async handler({ params }) {
        const list = "jsonb_array_elements(CASE WHEN jsonb_typeof(equipment_list) = 'array' THEN equipment_list ELSE '[]'::jsonb END)";
        const hasEquipment = 'EXISTS (SELECT FROM ' + list + " e WHERE e->>'equipment_id' ~ '^[1-9][0-9]*$')";
        const hasProblem = 'EXISTS (SELECT FROM ' + list + " e JOIN equipment device ON device.id::text = e->>'equipment_id' " +
          "WHERE device.working_status IN ('В ремонте','Требует ремонта','Списан') OR device.write_off_status IN ('На списание','Списан'))";
        const missing = params.kind === 'missing';
        const where = {
          ...(missing ? {} : { status: 'Запланировано' }),
          [Op.and]: literal(missing ? 'NOT ' + hasEquipment : hasProblem)
        };
        if (params.countOnly) return { total: await Lesson.count({ where }) };
        const { count, rows } = await Lesson.findAndCountAll({
          where, attributes: ['id', 'title', 'date', 'start_time', 'end_time', 'teacher', 'group', 'status', 'equipment_list'],
          order: [['date', 'DESC'], ['id', 'DESC']], limit: 24, offset: ((params.page || 1) - 1) * 24
        });
        return { total: count, items: rows };
      }
    },

    list: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        id: { type: 'number', integer: true, min: 1, optional: true, convert: true },
        page: { type: 'number', integer: true, min: 1, max: 10000000, optional: true, convert: true },
        limit: { type: 'number', integer: true, min: 1, max: 100, optional: true, convert: true },
        sortDirection: { type: 'enum', values: ['asc', 'desc'], optional: true },
        dateFrom: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/, optional: true },
        dateTo: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/, optional: true },
        timing: { type: 'enum', values: ['upcoming', 'overdue'], optional: true },
        cutoff: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, optional: true },
        filterOptions: { type: 'boolean', optional: true, convert: true },
        catalog: { type: 'boolean', optional: true, convert: true },
        search: { type: 'string', optional: true },
        sortField: { type: 'enum', values: ['date', 'created_at', 'title', 'status', 'group', 'teacher', 'students_count'], optional: true },
        status: { type: 'enum', values: VALID_LESSON_STATUSES, optional: true },
        group: { type: 'string', optional: true, max: 100 },
        teacher: { type: 'string', optional: true, max: 100 },
        participant_type: { type: 'string', optional: true },
        faculty: { type: 'string', optional: true, max: 255 },
        specialty: { type: 'string', optional: true, max: 255 },
        course: { type: 'number', optional: true, integer: true, convert: true }
      },
      handler: async function(ctx) {
        const where = {};
        if (ctx.params.id) where.id = ctx.params.id;
        if (ctx.params.status) where.status = ctx.params.status;
        if (ctx.params.group) where.group = ctx.params.group;
        if (ctx.params.teacher) where.teacher = ctx.params.teacher;
        if (ctx.params.participant_type) where.participant_type = ctx.params.participant_type;
        if (ctx.params.faculty) where.faculty = ctx.params.faculty;
        if (ctx.params.specialty) where.specialty = ctx.params.specialty;
        if (ctx.params.course) where.course = ctx.params.course;

        if (ctx.params.filterOptions) {
          const attributes = ['group', 'faculty', 'specialty', 'course', 'teacher'];
          return Lesson.findAll({ attributes, group: attributes, raw: true });
        }
        if (ctx.params.catalog) {
          return Lesson.findAll({ attributes: ['id', 'title', 'date', 'group', 'faculty', 'specialty', 'course',
            'participant_type', 'teacher', 'status', 'equipment_list', 'template_id'], raw: true });
        }
        if (ctx.params.page || ctx.params.limit) {
          const { page = 1, limit = 24, search, dateFrom, dateTo, sortField = 'date', sortDirection = 'desc', teacher } = ctx.params;
          if (dateFrom || dateTo) where.date = {
            ...(dateFrom ? { [Op.gte]: dateFrom } : {}), ...(dateTo ? { [Op.lte]: dateTo } : {})
          };
          if (search) where[Op.or] = ['title', 'teacher', 'group'].map(field => ({
            [field]: { [Op.iLike]: '%' + search.replace(/[\\%_]/g, '\\$&') + '%' }
          }));
          if (teacher) {
            delete where.teacher;
            const key = teacher.toLowerCase().replace(/[\s.]+/g, '');
            where[Op.and] = sqlWhere(fn('regexp_split_to_array',
              fn('regexp_replace', fn('lower', col('teacher')), '[[:blank:].]+', '', 'g'), '[,;\n]+'),
              { [Op.contains]: [key] });
          }
          if (ctx.params.timing && ctx.params.cutoff) {
            const [date, time] = ctx.params.cutoff.split('T');
            const overdue = ctx.params.timing === 'overdue';
            const compare = overdue ? Op.lt : Op.gte;
            const existing = where[Op.and];
            where[Op.and] = [
              ...(existing ? [existing] : []),
              { [Op.or]: [
                { date: { [overdue ? Op.lt : Op.gt]: date } },
                { date, end_time: { [compare]: time } }
              ] }
            ];
          }
          const field = ['title', 'group', 'teacher'].includes(sortField) ? fn('lower', col(sortField)) : sortField === 'status'
            ? literal('CASE status WHEN \'Запланировано\' THEN 0 WHEN \'Проведено\' THEN 1 WHEN \'Отменено\' THEN 2 ELSE 99 END') : sortField;
          const { count, rows } = await Lesson.findAndCountAll({
            where, order: [[field, sortDirection.toUpperCase()], ['id', 'ASC']], limit, offset: (page - 1) * limit
          });
          return { total: count, items: rows };
        }

        return await Lesson.findAll({
          where,
          include: [
            { model: Template, as: 'template' },
            { model: WorkTime, as: 'workTimes' }
          ],
          order: [['created_at', 'DESC']]
        });
      }
    },

    // ============================================
    // GET — все роли
    // ============================================
    get: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        id: { type: 'number', required: true, integer: true, positive: true, convert: true }
      },
      handler: async function(ctx) {
        const lesson = await Lesson.findByPk(ctx.params.id, {
          include: [
            { model: Template, as: 'template' },
            { model: WorkTime, as: 'workTimes', include: [{ model: Equipment, as: 'equipment' }] }
          ]
        });
        if (!lesson) throw new Error('Занятие не найдено');
        return lesson;
      }
    },

    // ============================================
    // UPDATE — админ, методист, лаборант
    // ============================================
    update: {
      roles: ['admin', 'methodist', 'lab_assistant'],
      params: {
        id: { type: 'number', required: true, integer: true, positive: true, convert: true },
        title: { type: 'string', optional: true, min: 1, max: 255 },
        group: { type: 'string', optional: true, max: 100 },
        teacher: { type: 'string', optional: true, max: 100 },
        students_count: { type: 'number', optional: true, integer: true, min: 0, convert: true },
        date: { type: 'string', optional: true, pattern: /^\d{4}-\d{2}-\d{2}$/ },
        start_time: { type: 'string', optional: true, pattern: /^\d{2}:\d{2}(:\d{2})?$/ },
        end_time: { type: 'string', optional: true, pattern: /^\d{2}:\d{2}(:\d{2})?$/ },
        template_id: { type: 'number', optional: true, integer: true, positive: true, convert: true },
        status: { type: 'enum', values: VALID_LESSON_STATUSES, optional: true },
        notes: { type: 'string', optional: true, max: 1000 },
        equipment_list: {
          type: 'array',
          items: {
            type: 'object',
            props: {
              equipment_id: { type: 'number', integer: true, positive: true },
              quantity: { type: 'number', integer: true, min: 1 }
            }
          },
          optional: true
        },
        participant_type: { type: 'string', optional: true, enum: VALID_PARTICIPANT_TYPES },
        faculty: { type: 'string', optional: true, max: 255 },
        specialty: { type: 'string', optional: true, max: 255 },
        course: { type: 'number', optional: true, integer: true, convert: true }
      },
      handler: async function(ctx) {
        const { id, ...data } = ctx.params;
        const lesson = await Lesson.findByPk(id, {
          include: [{ model: WorkTime, as: 'workTimes' }]
        });

        if (!lesson) throw new Error('Занятие не найдено');

        const oldStatus = lesson.status;

        if (data.template_id) {
          const template = await Template.findByPk(data.template_id);
          if (!template) throw new Error('Шаблон не найден');
          if (!template.is_active) throw new Error('Шаблон неактивен и не может быть использован');
        }

        const oldData = {
          date: lesson.date,
          start_time: lesson.start_time,
          end_time: lesson.end_time,
          students_count: lesson.students_count,
          equipment_list: lesson.equipment_list ? JSON.parse(JSON.stringify(lesson.equipment_list)) : [],
          template_id: lesson.template_id,
          status: lesson.status,
          participant_type: lesson.participant_type || ''
        };

        if (data.start_time) {
          data.start_time = data.start_time.substring(0, 5);
        }
        if (data.end_time) {
          data.end_time = data.end_time.substring(0, 5);
        }

        const startTime = data.start_time || lesson.start_time;
        const endTime = data.end_time || lesson.end_time;
        if (startTime && endTime && startTime >= endTime) {
          throw new Error('Время начала не может быть позже времени окончания');
        }

        const equipmentList = data.equipment_list;
        if (equipmentList !== undefined && Array.isArray(equipmentList) && equipmentList.length > 0) {
          const ids = equipmentList.map(item => item.equipment_id);
          const equipment = await Equipment.findAll({ where: { id: ids } });

          const invalid = equipment.filter(isEquipmentInvalid);

          if (invalid.length > 0) {
            const names = invalid
              .map(e => `${e.name} (статус: ${e.working_status}, списание: ${e.write_off_status})`)
              .join(', ');
            throw new Error(`Оборудование не может быть использовано в занятии: ${names}`);
          }
        }

        if (data.participant_type !== undefined) data.participant_type = data.participant_type || null;
        if (data.group !== undefined) data.group = data.group || null;
        if (data.teacher !== undefined) data.teacher = data.teacher || null;
        if (data.faculty !== undefined) data.faculty = data.faculty || null;
        if (data.specialty !== undefined) data.specialty = data.specialty || null;
        if (data.course !== undefined) data.course = data.course || null;

        data.updated_by = ctx.meta.user?.id;
        captureChanges(ctx, lesson, data);
        await lesson.update(data);

        const newStatus = data.status || lesson.status;

        if (newStatus === 'Отменено') {
          await WorkTime.destroy({ where: { lesson_id: lesson.id } });
          return await Lesson.findByPk(id, {
            include: [{ model: WorkTime, as: 'workTimes' }]
          });
        }

        if (newStatus === 'Проведено' && oldStatus !== 'Проведено') {
          const finalEquipmentList = equipmentList !== undefined ? equipmentList : (lesson.equipment_list || []);
          await WorkTime.destroy({ where: { lesson_id: lesson.id } });

          if (finalEquipmentList.length > 0) {
            const finalDate = data.date || lesson.date;
            const finalStart = data.start_time || lesson.start_time;
            const finalEnd = data.end_time || lesson.end_time;
            const finalStudents = data.students_count !== undefined ? data.students_count : lesson.students_count;

            // ✅ Уникальные ID — без дублей
            const uniqueEquipmentIds = getUniqueEquipmentIds(finalEquipmentList);

            for (const equipmentId of uniqueEquipmentIds) {
              await WorkTime.create({
                equipment_id: equipmentId,
                lesson_id: lesson.id,
                start_time: `${finalDate} ${finalStart}`,
                end_time: `${finalDate} ${finalEnd}`,
                students_count: finalStudents || 0,
                created_by: ctx.meta.user?.id
              });
            }
          }
          return await Lesson.findByPk(id, {
            include: [{ model: WorkTime, as: 'workTimes' }]
          });
        }

        if (newStatus === 'Запланировано' && oldStatus === 'Проведено') {
          await WorkTime.destroy({ where: { lesson_id: lesson.id } });
          return await Lesson.findByPk(id, {
            include: [{ model: WorkTime, as: 'workTimes' }]
          });
        }

        if (newStatus === 'Проведено') {
          const finalEquipmentList = equipmentList !== undefined ? equipmentList : (lesson.equipment_list || []);
          const finalDate = data.date || lesson.date;
          const finalStart = data.start_time || lesson.start_time;
          const finalEnd = data.end_time || lesson.end_time;
          const finalStudents = data.students_count !== undefined ? data.students_count : lesson.students_count;

          const timeChanged =
            (data.date && data.date !== oldData.date) ||
            (data.start_time && data.start_time !== oldData.start_time) ||
            (data.end_time && data.end_time !== oldData.end_time) ||
            (data.students_count !== undefined && data.students_count !== oldData.students_count);

          const equipmentChanged = data.equipment_list !== undefined &&
            JSON.stringify(data.equipment_list) !== JSON.stringify(oldData.equipment_list);

          const templateChanged = data.template_id !== undefined && data.template_id !== oldData.template_id;

          if (timeChanged || equipmentChanged || templateChanged) {
            await WorkTime.destroy({ where: { lesson_id: lesson.id } });

            if (finalEquipmentList.length > 0) {
              // ✅ Уникальные ID — без дублей
              const uniqueEquipmentIds = getUniqueEquipmentIds(finalEquipmentList);

              for (const equipmentId of uniqueEquipmentIds) {
                await WorkTime.create({
                  equipment_id: equipmentId,
                  lesson_id: lesson.id,
                  start_time: `${finalDate} ${finalStart}`,
                  end_time: `${finalDate} ${finalEnd}`,
                  students_count: finalStudents || 0,
                  created_by: ctx.meta.user?.id
                });
              }
            }
          }
        }

        return await Lesson.findByPk(id, {
          include: [{ model: WorkTime, as: 'workTimes' }]
        });
      }
    },

    // ============================================
    // COMPLETE — админ, методист, лаборант
    // ============================================
    complete: {
      roles: ['admin', 'methodist', 'lab_assistant'],
      params: {
        id: { type: 'number', required: true, integer: true, positive: true, convert: true }
      },
      handler: async function(ctx) {
        return Lesson.sequelize.transaction(async transaction => {
          const lesson = await Lesson.findByPk(ctx.params.id, { transaction, lock: transaction.LOCK.UPDATE });
          if (!lesson) throw new Error('Занятие не найдено');
          if (lesson.status === 'Проведено') throw new Error('Занятие уже проведено');

          const equipments = lesson.equipment_list
            ? (typeof lesson.equipment_list === 'string' ? JSON.parse(lesson.equipment_list) : lesson.equipment_list)
            : [];

          if (equipments && equipments.length > 0) {
            const ids = equipments.map(eq => eq.equipment_id);
            const equipment = await Equipment.findAll({ where: { id: ids }, transaction });

            if (equipment.length !== new Set(ids).size) throw new Error('Оборудование для занятия не найдено');
            const invalid = equipment.filter(isEquipmentInvalid);

            if (invalid.length > 0) {
              const names = invalid
                .map(e => `${e.name} (статус: ${e.working_status}, списание: ${e.write_off_status})`)
                .join(', ');
              throw new Error(`Оборудование не может быть использовано в занятии: ${names}`);
            }

            const startTime = lesson.start_time ? lesson.start_time.substring(0, 5) : lesson.start_time;
            const endTime = lesson.end_time ? lesson.end_time.substring(0, 5) : lesson.end_time;

            // ✅ Уникальные ID — без дублей
            const uniqueEquipmentIds = getUniqueEquipmentIds(equipments);

            const recordedItems = await WorkTime.findAll({
              where: { lesson_id: lesson.id, equipment_id: uniqueEquipmentIds },
              attributes: ['equipment_id'],
              transaction
            });
            const recordedIds = new Set(recordedItems.map(item => item.equipment_id));
            for (const equipmentId of uniqueEquipmentIds) {
              if (recordedIds.has(equipmentId)) continue;
              await WorkTime.create({
                equipment_id: equipmentId,
                lesson_id: lesson.id,
                start_time: `${lesson.date} ${startTime}`,
                end_time: `${lesson.date} ${endTime}`,
                students_count: lesson.students_count || 0,
                created_by: ctx.meta.user?.id
              }, { transaction });
            }
          }

          await lesson.update({
            status: 'Проведено',
            updated_by: ctx.meta.user?.id
          }, { transaction });
          return lesson;
        });
      }
    },

    // ============================================
    // DELETE — админ, методист, лаборант
    // ============================================
    delete: {
      roles: ['admin', 'methodist', 'lab_assistant'],
      params: {
        id: { type: 'number', required: true, integer: true, positive: true, convert: true }
      },
      handler: async function(ctx) {
        const lesson = await Lesson.findByPk(ctx.params.id);
        if (!lesson) throw new Error('Занятие не найдено');
        await lesson.destroy();
        return { success: true };
      }
    },

    // ============================================
    // GET PARTICIPANT STATS — админ, методист, лаборант
    // ============================================
    getParticipantStats: {
      roles: ['admin', 'methodist', 'lab_assistant'],
      params: {
        dateFrom: { type: 'string', optional: true, pattern: /^\d{4}-\d{2}-\d{2}$/ },
        dateTo: { type: 'string', optional: true, pattern: /^\d{4}-\d{2}-\d{2}$/ },
        group: { type: 'string', optional: true },
        faculty: { type: 'string', optional: true },
        specialty: { type: 'string', optional: true },
        course: { type: 'number', optional: true, integer: true, convert: true }
      },
      handler: async function(ctx) {
        const where = { status: 'Проведено' };

        if (ctx.params.dateFrom) where.date = { [Op.gte]: ctx.params.dateFrom };
        if (ctx.params.dateTo) where.date = { ...where.date, [Op.lte]: ctx.params.dateTo };
        if (ctx.params.group) where.group = ctx.params.group;
        if (ctx.params.faculty) where.faculty = ctx.params.faculty;
        if (ctx.params.specialty) where.specialty = ctx.params.specialty;
        if (ctx.params.course) where.course = ctx.params.course;

        const lessons = await Lesson.findAll({
          where,
          attributes: ['participant_type', 'students_count', 'group', 'date', 'faculty', 'specialty', 'course']
        });

        const stats = {
          vo_specialist: { count: 0, total_students: 0 },
          vo_residency: { count: 0, total_students: 0 },
          aspirantura: { count: 0, total_students: 0 },
          pa: { count: 0, total_students: 0 },
          psa: { count: 0, total_students: 0 },
          dpo_pp: { count: 0, total_students: 0 },
          dpo_pk_vo: { count: 0, total_students: 0 },
          dpo_pk_spo: { count: 0, total_students: 0 },
          do: { count: 0, total_students: 0 },
          master_class: { count: 0, total_students: 0 },
          unspecified: { count: 0, total_students: 0 }
        };

        const groupStats = {};
        const dateStats = {};

        let totalLessons = lessons.length;
        let totalStudents = 0;

        for (const lesson of lessons) {
          const type = lesson.participant_type || 'unspecified';
          const students = lesson.students_count || 0;

          if (stats[type]) {
            stats[type].count += 1;
            stats[type].total_students += students;
          }
          totalStudents += students;

          if (lesson.group) {
            if (!groupStats[lesson.group]) groupStats[lesson.group] = { total: 0, by_type: {} };
            groupStats[lesson.group].total += students;
            if (!groupStats[lesson.group].by_type[type]) groupStats[lesson.group].by_type[type] = 0;
            groupStats[lesson.group].by_type[type] += students;
          }

          if (lesson.date) {
            if (!dateStats[lesson.date]) dateStats[lesson.date] = { total: 0, by_type: {} };
            dateStats[lesson.date].total += students;
            if (!dateStats[lesson.date].by_type[type]) dateStats[lesson.date].by_type[type] = 0;
            dateStats[lesson.date].by_type[type] += students;
          }
        }

        const total = totalStudents || 1;
        for (const type in stats) {
          stats[type].percentage = ((stats[type].total_students / total) * 100).toFixed(1);
        }

        return {
          success: true,
          period: { from: ctx.params.dateFrom || null, to: ctx.params.dateTo || null },
          total: { lessons: totalLessons, students: totalStudents },
          stats,
          by_group: groupStats,
          by_date: dateStats
        };
      }
    }
  }
};