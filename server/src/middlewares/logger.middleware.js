const restoreState = require('./database-restore-state');
const { Errors: { MoleculerClientError } } = require('moleculer');
const { User } = require('../models');
const { actions } = require('../services/audit-actions');
const fields = ['name', 'title', 'inventory_number', 'inventory_name', 'role', 'is_active',
  'working_status', 'write_off_status', 'status', 'date', 'start_time', 'end_time',
  'students_count', 'discipline', 'category', 'module', 'quantity', 'price', 'is_archived', 'year_of_release', 'resolution_status', 'resolution_date', 'template_id'];

function captureChanges(ctx, record, data) {
  ctx.auditChanges = {};
  if (Array.isArray(data.tags)) {
    const summarize = tags => (Array.isArray(tags) ? tags : [])
      .filter(tag => typeof tag === 'string').map(tag => tag.slice(0, 50)).join(', ').slice(0, 400);
    const before = summarize(record.tags);
    const after = summarize(data.tags);
    if (before !== after) ctx.auditChanges.tags = { before, after };
  }
  for (const key of fields) {
    const value = data[key];
    if ((value === null || ['string', 'number', 'boolean'].includes(typeof value)) && record[key] !== value) {
      const short = v => typeof v === 'string' ? v.slice(0, 150) : v;
      ctx.auditChanges[key] = { before: short(record[key]), after: short(value) };
    }
  }
}

module.exports = {
  name: 'LoggerMiddleware',
  localAction(next, action) {
    if (!Object.hasOwn(actions, action.name)) return next;
    return async ctx => {
      const writesDatabase = !action.name.startsWith('backups.') &&
        !['equipment.downloadAdditionalFile', 'equipment.exportExcel'].includes(action.name);
      if (writesDatabase && restoreState.restoring) {
        throw new MoleculerClientError('Идёт восстановление базы данных', 503, 'DATABASE_RESTORING');
      }
      if (writesDatabase) restoreState.activeWrites++;
      const started = Date.now();
      let result;
      let success = false;
      try {
        result = await next(ctx);
        success = true;
        return result;
      } finally {
        try {
          let user = ctx.meta.user || (action.name === 'auth.login' && result?.user);
          if (ctx.auditUserId) user = await User.findByPk(ctx.auditUserId, { attributes: ['id', 'name'] });
          const id = ctx.params?.id || result?.id || result?.user?.id || result?.repairs?.[0]?.id;
          let operation = action.name;
          if (operation === 'lessons.update' && ctx.params.status === 'Отменено') operation = 'lessons.cancel';
          if (operation === 'lessons.update' && ctx.params.status === 'Проведено') operation = 'lessons.complete';
          const details = { success, duration: (Date.now() - started) + ' мс' };
          if (operation === 'worktime.exportReport' && success) Object.assign(details, ctx.reportInfo);
          if (Number.isSafeInteger(Number(ctx.params?.file_id))) details.file_id = Number(ctx.params.file_id);
          if (success && ctx.auditChanges) details.changes = ctx.auditChanges;
          for (const key of ['archivedCount', 'updated', 'skipped', 'count']) {
            if (Number.isInteger(result?.[key])) details[key] = result[key];
          }
          if (Number.isInteger(result?.deletedCount)) details.deletedCount = result.deletedCount;
          if (operation === 'repairs.create' && result?.repairs) details.records = result.repairs.length;
          if (operation === 'equipment.importExcel' && success) {
            details.created = result.createdCount;
            details.errors = result.errors?.length;
          }
          const actorId = operation === 'backups.restore' && success
            ? (await User.findOne({ where: { id: user.id, email: user.email }, attributes: ['id'] }))?.id
            : user?.id;
          await ctx.call('logs.create', {
            user_id: actorId, user_name: user?.name?.slice(0, 100) || 'Гость',
            entity: operation.split('.')[0], entity_id: Number.isSafeInteger(Number(id)) && Number(id) > 0 ? Number(id) : undefined, action: operation,
            details: JSON.stringify(details), ip: ctx.meta.ip, user_agent: ctx.meta.userAgent
          });
        } catch (err) {
          ctx.broker.logger.error('Ошибка записи журнала', action.name, ctx.requestID, err.name, err.code);
        } finally {
          if (writesDatabase) restoreState.activeWrites--;
        }
      }
    };
  }
};
module.exports.captureChanges = captureChanges;
