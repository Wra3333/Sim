const { randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const archiver = require('archiver');
const { UPLOADS_ROOT } = require('../utils/fileUtils');
const { Errors: { MoleculerClientError } } = require('moleculer');
const AuthorizeMixin = require('../mixins/authorize.mixin');
const restoreState = require('../middlewares/database-restore-state');
const sequelize = require('../config/database');

const run = promisify(execFile);
function postgresExecutable(name) {
  const configuredPath = name === 'pg_dump' ? process.env.PG_DUMP_PATH : process.env.PG_RESTORE_PATH;
  if (configuredPath) return configuredPath;
  if (process.platform === 'win32' && process.env.ProgramFiles) {
    const root = path.join(process.env.ProgramFiles, 'PostgreSQL');
    if (fs.existsSync(root)) {
      const versions = fs.readdirSync(root).filter(v => /^\d+$/.test(v)).sort((a, b) => Number(b) - Number(a));
      for (const version of versions) {
        const executable = path.join(root, version, 'bin', name + '.exe');
        if (fs.existsSync(executable)) return executable;
      }
    }
  }
  return name;
}

const directory = path.resolve(process.env.BACKUP_DIR || path.join(__dirname, '../../backups'));
const dailyMarker = path.join(directory, 'last-scheduled-backup');
const scheduleFile = path.join(directory, 'schedule.json');
const defaultSchedule = { enabled: true, time: '03:00', intervalDays: 1 };
const millisecondsPerDay = 24 * 60 * 60 * 1000;
const timeZone = process.env.BACKUP_TIME_ZONE || 'Asia/Chita';
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const archivePattern = /^(manual|before-restore|daily-\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z)\.dump$/;

async function schedule() {
  try {
    const saved = JSON.parse(await fs.promises.readFile(scheduleFile, 'utf8'));
    return { ...defaultSchedule, ...saved };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return defaultSchedule;
  }
}

const archiveParam = { name: { type: 'string', pattern: archivePattern } };
const downloadParams = {
  includeUploads: { type: 'boolean', optional: true },
  includePhotos: { type: 'boolean', optional: true }
};
const photoExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.avif', '.bmp']);

function archivePath(name) {
  if (!archivePattern.test(name)) throw new MoleculerClientError('Неверное имя копии', 422, 'INVALID_ARCHIVE');
  return path.join(directory, name);
}

async function archiveInfo(name) {
  try {
    const stats = await fs.promises.lstat(archivePath(name));
    if (stats.isFile()) return stats;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  throw new MoleculerClientError('Резервная копия не найдена', 404, 'ARCHIVE_NOT_FOUND');
}

function postgresConnection() {
  const { host, port, database, username, password } = sequelize.config;
  return {
    args: ['--no-password', '--host', host, '--port', String(port || 5432), '--username', username, '--dbname', database],
    options: { env: { ...process.env, PGPASSWORD: password }, windowsHide: true, timeout: 15 * 60 * 1000 }
  };
}

async function archives() {
  await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 });
  const files = await fs.promises.readdir(directory, { withFileTypes: true });
  const result = [];
  for (const file of files) {
    if (!file.isFile() || !archivePattern.test(file.name)) continue;
    const stats = await archiveInfo(file.name).catch(error => {
      if (error.code !== 404) throw error;
    });
    if (!stats) continue;
    const [, kind, timestamp] = archivePattern.exec(file.name);
    const createdAt = timestamp.slice(0, 11) + timestamp.slice(11).replace(/-/g, ':');
    result.push({ name: file.name, kind, createdAt, sizeBytes: stats.size });
  }
  return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function download(ctx, archive) {
  const stats = await archiveInfo(archive.name);
  if (ctx.params?.includeUploads || ctx.params?.includePhotos) return downloadBundle(ctx, archive);
  const file = await fs.promises.open(archivePath(archive.name), 'r');
  ctx.meta.$responseType = 'application/octet-stream';
  ctx.meta.$responseHeaders = {
    'Cache-Control': 'no-store',
    'Content-Length': stats.size,
    'Content-Disposition': 'attachment; filename="' + archive.name + '"'
  };
  return file.createReadStream();
}

async function* uploadedFiles(folders, photosOnly) {
  const directory = path.join(UPLOADS_ROOT, ...folders);
  const entries = await fs.promises.readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  for (const entry of entries) {
    if (/[\\:]/.test(entry.name)) continue;
    if (folders.length === 0 && entry.name.toLowerCase() === 'temp') continue;
    const segments = [...folders, entry.name];
    if (entry.isDirectory() && !photosOnly) {
      yield* uploadedFiles(segments, photosOnly);
    } else if (entry.isFile() && (!photosOnly || photoExtensions.has(path.extname(entry.name).toLowerCase()))) {
      yield segments;
    }
  }
}

async function downloadBundle(ctx, archive) {
  const photosOnly = !ctx.params.includeUploads;
  const files = [];
  for await (const segments of uploadedFiles([], photosOnly)) files.push(segments);

  const zip = archiver('zip', { store: true });
  const abort = error => {
    zip.abort();
    zip.destroy(error);
  };

  const suffix = photosOnly ? '-with-photos.zip' : '-with-files.zip';
  ctx.meta.$responseType = 'application/zip';
  ctx.meta.$responseHeaders = {
    'Cache-Control': 'no-store',
    'Content-Disposition': 'attachment; filename="' + archive.name.replace(/\.dump$/, suffix) + '"'
  };
  zip.on('warning', abort);
  zip.file(archivePath(archive.name), { name: archive.name });
  for (const segments of files) {
    zip.file(path.join(UPLOADS_ROOT, ...segments), { name: ['uploads', ...segments].join('/') });
  }

  setImmediate(() => zip.finalize().catch(abort));
  return zip;
}

module.exports = {
  name: 'backups',
  mixins: [AuthorizeMixin],
  hooks: { before: { '*': ['checkIsAuthenticated', 'checkUserRole'] } },
  actions: {
    status: {
      roles: ['admin'],
      async handler(ctx) {
        ctx.meta.$responseHeaders = { 'Cache-Control': 'no-store' };
        const [config, list] = await Promise.all([schedule(), archives()]);
        return { ...config, timeZone, lastBackupAt: list[0]?.createdAt || null, archives: list };
      }
    },
    configure: {
      roles: ['admin'],
      params: {
        enabled: { type: 'boolean' },
        time: { type: 'string', pattern: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
        intervalDays: { type: 'number', integer: true, min: 1, max: 365, optional: true }
      },
      async handler(ctx) {
        const { enabled, time } = ctx.params;
        const before = await schedule();
        const intervalDays = ctx.params.intervalDays ?? before.intervalDays;
        const config = { enabled, time, intervalDays };
        await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 });
        const temporary = scheduleFile + '.' + randomUUID();
        try {
          await fs.promises.writeFile(temporary, JSON.stringify(config), { mode: 0o600 });
          await fs.promises.rename(temporary, scheduleFile);
        } finally {
          await fs.promises.rm(temporary, { force: true });
        }
        ctx.auditChanges = {
          enabled: { before: before.enabled, after: enabled },
          time: { before: before.time, after: time },
          intervalDays: { before: before.intervalDays, after: intervalDays }
        };
        return config;
      }
    },
    create: {
      roles: ['admin'],
      params: { serverOnly: { type: 'boolean', optional: true } },
      async handler(ctx) {
        if (restoreState.restoring) throw new MoleculerClientError('Выполняется восстановление', 409, 'RESTORE_RUNNING');
        const archive = await this.createArchive('manual');
        ctx.auditChanges = { archive: { after: archive.name } };
        if (ctx.params.serverOnly) {
          ctx.meta.$statusCode = 201;
          ctx.meta.$responseHeaders = { 'Cache-Control': 'no-store' };
          return archive;
        }
        return download(ctx, archive);
      }
    },
    download: {
      roles: ['admin'],
      params: { ...archiveParam, ...downloadParams },
      handler(ctx) {
        ctx.auditChanges = { archive: { after: ctx.params.name } };
        return download(ctx, { name: ctx.params.name });
      }
    },
    remove: {
      roles: ['admin'],
      params: archiveParam,
      async handler(ctx) {
        if (restoreState.restoring) throw new MoleculerClientError('Выполняется восстановление', 409, 'RESTORE_RUNNING');
        const { name } = ctx.params;
        await archiveInfo(name);
        if (restoreState.restoring) throw new MoleculerClientError('Выполняется восстановление', 409, 'RESTORE_RUNNING');
        await fs.promises.unlink(archivePath(name));
        ctx.auditChanges = { archive: { before: name } };
        return { success: true };
      }
    },
    restore: {
      roles: ['admin'],
      params: archiveParam,
      async handler(ctx) {
        if (restoreState.restoring || this.backupJob || restoreState.activeWrites) {
          throw new MoleculerClientError('Дождитесь окончания текущих операций и повторите восстановление', 409, 'BACKUP_BUSY');
        }
        restoreState.restoring = true;
        try {
          const { name } = ctx.params;
          await archiveInfo(name);
          const { args, options } = postgresConnection();
          const executable = postgresExecutable('pg_restore');
          await run(executable, ['--list', archivePath(name)], options);
          const safetyCopy = await this.createArchive('before-restore');
          await run(executable, [...args, '--clean', '--if-exists', '--single-transaction',
            '--exit-on-error', archivePath(name)], options);
          ctx.auditChanges = { archive: { after: name }, safetyCopy: { after: safetyCopy.name } };
          return { success: true, safetyCopy: safetyCopy.name };
        } catch (error) {
          if (error instanceof MoleculerClientError) throw error;
          this.logger.error('Ошибка восстановления PostgreSQL', error.code);
          throw new Error('Не удалось восстановить базу данных из выбранной копии');
        } finally {
          restoreState.restoring = false;
        }
      }
    },
    latest: {
      roles: ['admin'],
      params: downloadParams,
      async handler(ctx) {
        const [archive] = await archives();
        if (!archive) throw new Error('На сервере пока нет резервных копий');
        return download(ctx, archive);
      }
    }
  },
  methods: {
    async createArchive(kind) {
      if (this.backupJob) throw new Error('Резервная копия уже создаётся');
      const job = this.writeArchive(kind);
      this.backupJob = job;
      try { return await job; } finally { this.backupJob = null; }
    },
    async writeArchive(kind) {
      await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 });
      const temporary = await fs.promises.mkdtemp(path.join(directory, '.pending-'));
      const archive = path.join(temporary, 'database.dump');
      try {
        const { args, options } = postgresConnection();
        await run(postgresExecutable('pg_dump'), [...args, '--format=custom', '--file', archive], options);
        await fs.promises.chmod(archive, 0o600);
        const name = kind + '_' + new Date().toISOString().replace(/:/g, '-') + '.dump';
        await fs.promises.rename(archive, path.join(directory, name));
        return { name };
      } catch (error) {
        this.logger.error('Ошибка создания копии PostgreSQL', error.code);
        throw new Error(error.code === 'ENOENT'
          ? 'На сервере не найден pg_dump. Установите клиент PostgreSQL или задайте PG_DUMP_PATH.'
          : 'Не удалось создать резервную копию PostgreSQL');
      } finally {
        await fs.promises.rm(temporary, { recursive: true, force: true });
      }
    },
    async checkSchedule() {
      if (this.backupJob || restoreState.restoring || this.checkingSchedule) return;
      this.checkingSchedule = true;
      try {
        const config = await schedule();
        if (!config.enabled) return;
        const [day, time] = clock.format(new Date()).split(' ');
        const kind = 'daily-' + day;
        if (time < config.time) return;
        const last = await fs.promises.readFile(dailyMarker, 'utf8').catch(error => {
          if (error.code !== 'ENOENT') throw error;
        });
        const today = Date.parse(day);
        const intervalElapsed = previousDay => {
          const previous = Date.parse(previousDay);
          return !Number.isFinite(previous) ||
            today - previous >= config.intervalDays * millisecondsPerDay;
        };
        const markerDay = last?.trim();
        if (restoreState.restoring || !intervalElapsed(markerDay)) return;

        const lastArchiveDay = (await archives()).find(archive => archive.kind.startsWith('daily-'))?.kind.slice(6);
        if (lastArchiveDay === day) {
          await fs.promises.writeFile(dailyMarker, day, { mode: 0o600 });
          return;
        }
        if (restoreState.restoring || !intervalElapsed(lastArchiveDay)) return;
        await this.createArchive(kind);
        await fs.promises.writeFile(dailyMarker, day, { mode: 0o600 });
      } catch (error) {
        this.logger.error('Ошибка резервного копирования по расписанию', error.message);
      } finally {
        this.checkingSchedule = false;
      }
    }
  },
  started() {
    this.scheduleTimer = setInterval(() => void this.checkSchedule(), 60000);
    this.scheduleTimer.unref();
    void this.checkSchedule();
  },
  async stopped() {
    clearInterval(this.scheduleTimer);
    await this.backupJob?.catch(() => {});
  }
};
