const { captureChanges } = require('../middlewares/logger.middleware');
const { Repair, Equipment, Lesson } = require('../models');
const { Op, fn, col } = require('sequelize');
const AuthorizeMixin = require('../mixins/authorize.mixin');

const VALID_REPAIR_POSSIBILITIES = ['Самостоятельно', 'Требуется сервисный инженер', 'Не подлежит ремонту'];
const FAULT_STATUSES = ['Частично неисправен', 'Требует ремонта', 'В ремонте'];
const WORKING_STATUSES = ['Исправен', ...FAULT_STATUSES];
const blocked = status => ['Требует ремонта', 'В ремонте'].includes(status);
async function setEquipmentStatus(equipment, status, transaction, writeOff) {
  const balance = writeOff || equipment.write_off_status;
  const data = { working_status: status };
  if (writeOff) data.write_off_status = writeOff;
  if (blocked(status) || balance !== 'На балансе') {
    if (!equipment.is_archived) Object.assign(data, { is_archived: true, archived_at: new Date() });
  } else if (equipment.is_archived && blocked(equipment.working_status) && equipment.write_off_status === 'На балансе') {
    Object.assign(data, { is_archived: false, archived_at: null });
  }
  await equipment.update(data, { transaction });
}

const VALID_RESOLUTION_STATUSES = ['resolved', 'needs_repair', 'impossible'];

module.exports = {
  name: 'repairs',
  mixins: [AuthorizeMixin],

  // ============================================
  // ХУКИ: проверка авторизации + роли
  // ============================================
  hooks: {
    before: {
      '*': ['checkIsAuthenticated', 'checkUserRole']
    }
  },

  actions: {
    // ============================================
    // CREATE — админ, методист, техник
    // ============================================
    create: {
      roles: ['admin', 'methodist', 'technician'],
      params: {
        equipment_ids: { type: 'array', items: 'number', min: 1 },
        working_status: { type: 'enum', values: FAULT_STATUSES },
        detection_date: {
          type: 'string',
          required: true,
          pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,
          min: 10,
          max: 20
        },
        nature_of_malfunction: { type: 'string', required: true, min: 1, max: 500 },
        detected_by: { type: 'string', required: true, min: 1, max: 100 },
        repair_possibility: {
          type: 'enum',
          values: VALID_REPAIR_POSSIBILITIES,
          default: 'Самостоятельно'
        }
      },
      handler: async ctx => {
        const { equipment_ids, working_status, ...data } = ctx.params;
        return Equipment.sequelize.transaction(async transaction => {

        // ✅ Уникальные ID — без дублей
        const uniqueIds = [...new Set(equipment_ids)];

        const equipmentList = await Equipment.findAll({
          where: { id: uniqueIds }, transaction, lock: transaction.LOCK.UPDATE, order: [['id', 'ASC']]
        });

        if (equipmentList.length !== uniqueIds.length) {
          const foundIds = equipmentList.map(e => e.id);
          const notFound = uniqueIds.filter(id => !foundIds.includes(id));
          throw new Error(`Оборудование не найдено: ${notFound.join(', ')}`);
        }

        const invalidEquipment = equipmentList.filter(eq =>
          eq.write_off_status === 'Списан' ||
          eq.write_off_status === 'На списание'
        );

        if (invalidEquipment.length > 0) {
          const names = invalidEquipment.map(e => e.name).join(', ');
          throw new Error(`Оборудование списано и не может быть отремонтировано: ${names}`);
        }

        for (const equipment of equipmentList) {
          if (!blocked(working_status) && blocked(equipment.working_status) && await Repair.count({ where: { equipment_id: equipment.id, is_resolved: false }, transaction })) {
            throw new Error(`Нельзя ослабить ограничение: у ${equipment.name} есть активные заявки`);
          }
        }
        const repairs = [];
        for (const equipmentId of uniqueIds) {
          const repair = await Repair.create({
            ...data,
            equipment_id: equipmentId,
            created_by: ctx.meta.user?.id
          }, { transaction });
          repairs.push(repair);

          await setEquipmentStatus(equipmentList.find(e => e.id === equipmentId), working_status, transaction);
        }

        return {
          success: true,
          message: `Создано ${repairs.length} заявок`,
          repairs: repairs
        };
        });
      }
    },

    // ============================================
    // LIST — все роли
    // ============================================
    list: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        page: { type: 'number', integer: true, min: 1, max: 10000000, optional: true, convert: true },
        limit: { type: 'number', integer: true, min: 1, max: 100, optional: true, convert: true },
        sortDirection: { type: 'enum', values: ['asc', 'desc'], optional: true },
        dateFrom: { type: 'date', convert: true, optional: true },
        dateTo: { type: 'date', convert: true, optional: true },
        id: { type: 'number', optional: true, integer: true, min: 1, convert: true },
        equipmentIds: { type: 'array', items: { type: 'number', integer: true, min: 1, convert: true }, optional: true },
        sortField: { type: 'enum', values: ['detection_date', 'equipment', 'status', 'nature_of_malfunction', 'detected_by', 'repair_possibility', 'resolved_by'], optional: true },
        equipment_id: { type: 'number', integer: true, positive: true, optional: true, convert: true },
        is_resolved: { type: 'boolean', optional: true, convert: true }
      },
      handler: async ctx => {
        const where = {};
        if (ctx.params.equipment_id) {
          where.equipment_id = ctx.params.equipment_id;
        }
        if (ctx.params.is_resolved !== undefined) {
          where.is_resolved = ctx.params.is_resolved;
        }

        if (ctx.params.page || ctx.params.limit) {
          const { page = 1, limit = 24, id, equipmentIds, dateFrom, dateTo, sortField = 'detection_date', sortDirection = 'desc' } = ctx.params;
          if (id) where.id = id;
          if (equipmentIds?.length) where.equipment_id = { [Op.in]: equipmentIds };
          if (dateFrom || dateTo) where.detection_date = {
            ...(dateFrom ? { [Op.gte]: dateFrom } : {}),
            ...(dateTo ? { [Op.lt]: dateTo } : {})
          };
          const field = sortField === 'equipment' ? fn('lower', col('equipment.name'))
            : sortField === 'status' ? 'is_resolved' : sortField === 'detection_date' ? sortField : fn('lower', col(sortField));
          const [{ rows, count }, active, resolved] = await Promise.all([
            Repair.findAndCountAll({ where, include: [{ model: Equipment, as: 'equipment' }],
              order: [[field, sortDirection.toUpperCase()], ['id', 'ASC']], limit, offset: (page - 1) * limit }),
            Repair.count({ where: { is_resolved: false } }),
            Repair.count({ where: { is_resolved: true } })
          ]);
          return { items: rows, total: count, stats: { active, resolved } };
        }

        return await Repair.findAll({
          where,
          include: [{ model: Equipment, as: 'equipment' }],
          order: [['created_at', 'DESC']]
        });
      }
    },

    // ============================================
    // GET BY EQUIPMENT — все роли
    // ============================================
    getByEquipment: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        equipmentId: { type: 'number', integer: true, positive: true, convert: true }
      },
      handler: async ctx => {
        const equipmentId = ctx.params.equipmentId;
        const equipment = await Equipment.findByPk(equipmentId);
        if (!equipment) {
          throw new Error('Оборудование не найдено');
        }

        return await Repair.findAll({
          where: { equipment_id: equipmentId },
          include: [{ model: Equipment, as: 'equipment' }],
          order: [['created_at', 'DESC']]
        });
      }
    },

    // ============================================
    // RESOLVE — только админ, техник
    // ============================================
    resolve: {
      roles: ['admin', 'technician'],
      params: {
        id: { type: 'number', integer: true, positive: true, convert: true },
        resolved_by: { type: 'string', min: 1, max: 100 },
        working_status: { type: 'enum', values: WORKING_STATUSES },
        resolution_date: { type: 'string', optional: true },
        resolution_status: {
          type: 'enum',
          values: VALID_RESOLUTION_STATUSES,
          default: 'resolved'
        },
        write_off_reason: { type: 'string', optional: true, max: 500 },
        repair_notes: { type: 'string', optional: true, max: 500 }
      },
      handler: async ctx => {
        const {
          id,
          resolved_by,
          resolution_date,
          resolution_status,
          working_status,
          write_off_reason,
          repair_notes
        } = ctx.params;

        return Equipment.sequelize.transaction(async transaction => {
          const initial = await Repair.findByPk(id, { transaction });
          if (!initial) throw new Error('Заявка не найдена');
          const equipment = await Equipment.findByPk(initial.equipment_id, { transaction, lock: transaction.LOCK.UPDATE });
          const repair = await Repair.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
          if (!repair || !equipment) throw new Error('Заявка или оборудование не найдены');
          if (repair.is_resolved) throw new Error('Заявка уже закрыта');
          const activeRepairs = await Repair.count({ where: { equipment_id: repair.equipment_id, is_resolved: false, id: { [Op.ne]: id } }, transaction });
          const status = resolution_status === 'impossible' ? 'Требует ремонта' : working_status;
          if (resolution_status === 'needs_repair' && status === 'Исправен') throw new Error('Выберите неисправное состояние');
          if (status === 'Исправен' && activeRepairs) throw new Error('Есть другие активные заявки. Статус «Исправен» недоступен');
          if (!blocked(status) && blocked(equipment.working_status) && activeRepairs) throw new Error('Есть другие активные заявки. Нельзя ослабить ограничение');
          await repair.update({ is_resolved: true, resolution_date: resolution_date || new Date(), resolved_by, resolution_status,
            write_off_reason: resolution_status === 'impossible' ? (write_off_reason || 'Не указана') : null }, { transaction });
          await setEquipmentStatus(equipment, status, transaction, resolution_status === 'impossible' && equipment.write_off_status !== 'Списан' ? 'На списание' : undefined);
          return repair;
        });
      }
    },

    // ============================================
    // UPDATE — админ, методист, техник
    // ============================================
    update: {
      roles: ['admin', 'methodist', 'technician'],
      params: {
        id: { type: 'number', integer: true, positive: true, convert: true },
        working_status: { type: 'enum', values: FAULT_STATUSES, optional: true },
        detection_date: {
          type: 'string',
          pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,
          optional: true
        },
        nature_of_malfunction: { type: 'string', optional: true, min: 1, max: 500 },
        detected_by: { type: 'string', optional: true, min: 1, max: 100 },
        repair_possibility: {
          type: 'enum',
          values: VALID_REPAIR_POSSIBILITIES,
          optional: true
        }
      },
      handler: async ctx => {
        const { id, working_status, ...data } = ctx.params;
        return Equipment.sequelize.transaction(async transaction => {
          const initial = await Repair.findByPk(id, { transaction });
          if (!initial) throw new Error('Заявка не найдена');
          const equipment = await Equipment.findByPk(initial.equipment_id, { transaction, lock: transaction.LOCK.UPDATE });
          const repair = await Repair.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
          if (!repair || !equipment || repair.is_resolved) throw new Error('Заявка недоступна для редактирования');
          if (working_status) {
            const other = await Repair.count({ where: { equipment_id: repair.equipment_id, is_resolved: false, id: { [Op.ne]: id } }, transaction });
            if (other && blocked(equipment.working_status) && !blocked(working_status)) throw new Error('Есть другие активные заявки. Нельзя ослабить ограничение');
            await setEquipmentStatus(equipment, working_status, transaction);
          }
          captureChanges(ctx, repair, data);
          await repair.update(data, { transaction });
          return repair;
        });
      }
    },

    // ============================================
    // UPDATE RESOLVED BY — только админ, техник
    // ============================================
    updateResolvedBy: {
      roles: ['admin', 'technician'],
      params: {
        id: { type: 'number', integer: true, positive: true, convert: true },
        resolved_by: { type: 'string', min: 1, max: 100 }
      },
      handler: async ctx => {
        const { id, resolved_by } = ctx.params;

        const repair = await Repair.findByPk(id);
        if (!repair) throw new Error('Заявка не найдена');


        await repair.update({ resolved_by });
        return repair;
      }
    },

    // ============================================
    // DELETE — разделение по статусу заявки
    // ============================================
    // Общая проверка: админ, техник.
    // Если заявка ЗАКРЫТА — только админ, техник.
    // Если заявка НЕЗАКРЫТА — админ, техник.
    delete: {
      roles: ['admin', 'technician'],
      params: {
        id: { type: 'number', integer: true, positive: true, convert: true }
      },
      handler: async ctx => {
        const repair = await Repair.findByPk(ctx.params.id);
        if (!repair) throw new Error('Заявка не найдена');

        const userRole = ctx.meta.user?.role;

        // Дополнительная проверка по статусу заявки
        if (repair.is_resolved) {
          if (!['admin', 'technician'].includes(userRole)) {
            throw new Error('Закрытую заявку может удалить только администратор или техник');
          }
        } else {
          if (!['admin', 'technician'].includes(userRole)) {
            throw new Error('Недостаточно прав для удаления незакрытой заявки');
          }
        }

        // Удаление записи не означает устранение неисправности.
        await repair.destroy();

        return { success: true, message: 'Заявка удалена' };
      }
    },

    // ============================================
    // GET ACTIVE FOR EQUIPMENT — все роли
    // ============================================
    getActiveForEquipment: {
      roles: ['admin', 'methodist', 'lab_assistant', 'technician'],
      params: {
        equipment_id: { type: 'number', integer: true, positive: true, convert: true }
      },
      handler: async ctx => {
        return await Repair.findAll({
          where: {
            equipment_id: ctx.params.equipment_id,
            is_resolved: false
          },
          include: [{ model: Equipment, as: 'equipment' }],
          order: [['created_at', 'DESC']]
        });
      }
    }
  }
};