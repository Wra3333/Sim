const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const unzipper = require('unzipper');
const { Errors: { MoleculerClientError } } = require('moleculer');

const uploadLimit = 1024 ** 3;
const extractedLimit = 4 * uploadLimit;
const formatError = message => new MoleculerClientError(message, 422, 'INVALID_BACKUP');

function counter(limit, budget = { size: 0 }) {
  return new Transform({ transform(data, encoding, callback) {
    budget.size += data.length;
    callback(budget.size > limit
      ? new MoleculerClientError('Превышен допустимый размер резервной копии', 413, 'BACKUP_TOO_LARGE')
      : null, data);
  } });
}

function safeSegments(name) {
  const segments = name.split('/');
  if (segments.some(segment => !segment || /[\\:\x00-\x1f<>"|?*]/.test(segment) ||
    /[ .]$/.test(segment) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment))) {
    throw formatError('В ZIP найден недопустимый путь');
  }
  return segments;
}

async function unpackBackup(input, temporary, validateDump) {
  const incoming = path.join(temporary, 'incoming');
  const dump = path.join(temporary, 'database.dump');
  const attachments = path.join(temporary, 'files');
  await pipeline(input, counter(uploadLimit), fs.createWriteStream(incoming, { flags: 'wx', mode: 0o600 }));
  const signature = Buffer.alloc(5);
  const file = await fs.promises.open(incoming, 'r');
  try { await file.read(signature, 0, 5, 0); } finally { await file.close(); }
  let count = 0;
  if (signature.toString() === 'PGDMP') {
    await fs.promises.rename(incoming, dump);
  } else if (signature.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]))) {
    let entries;
    try { entries = (await unzipper.Open.file(incoming)).files; }
    catch { throw formatError('Не удалось прочитать ZIP'); }
    if (entries.length > 50000) throw formatError('В ZIP слишком много файлов');
    const paths = new Set();
    const budget = { size: 0 };
    let foundDump = false;
    for (const entry of entries) {
      const segments = safeSegments(entry.type === 'Directory' ? entry.path.replace(/\/$/, '') : entry.path);
      if (entry.type === 'Directory') continue;
      let destination;
      if (segments.length === 1 && segments[0].toLowerCase().endsWith('.dump') && !foundDump) {
        destination = dump;
        foundDump = true;
      } else if (segments[0] === 'uploads' && segments.length > 1 && segments[1].toLowerCase() !== 'temp') {
        const relative = segments.slice(1);
        const normalized = relative.join('/').normalize('NFC').toLowerCase();
        if (paths.has(normalized)) throw formatError('В ZIP повторяется путь вложения');
        paths.add(normalized);
        destination = path.join(attachments, ...relative);
        count++;
      } else {
        throw formatError('ZIP должен содержать один .dump и файлы в папке uploads');
      }
      await fs.promises.mkdir(path.dirname(destination), { recursive: true });
      try {
        await pipeline(entry.stream(), counter(extractedLimit, budget),
          fs.createWriteStream(destination, { flags: 'wx', mode: 0o600 }));
      } catch (error) {
        if (error instanceof MoleculerClientError) throw error;
        throw formatError('Не удалось прочитать файл из ZIP');
      }
    }
    if (!foundDump) throw formatError('В ZIP отсутствует файл .dump');
  } else {
    throw formatError('Выберите файл PostgreSQL .dump или ZIP с резервной копией');
  }
  await validateDump(dump);
  return { dump, attachments, count };
}

async function statIfExists(file) {
  try { return await fs.promises.lstat(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

async function replaceFile(input, target) {
  const temporary = path.join(path.dirname(target), '.restore-' + randomUUID());
  try {
    await fs.promises.copyFile(input, temporary, fs.constants.COPYFILE_EXCL);
    await fs.promises.rename(temporary, target);
  } finally {
    await fs.promises.rm(temporary, { force: true });
  }
}

async function restoreUploads({ input, output, previous, files, runRestore }) {
  await fs.promises.mkdir(output, { recursive: true });
  const root = await fs.promises.realpath(output);
  const written = [];
  try {
    for (const relative of files) {
      let folder = root;
      for (const segment of relative.slice(0, -1)) {
        folder = path.join(folder, segment);
        const stats = await statIfExists(folder);
        if (stats && !stats.isDirectory()) throw formatError('Папка назначения для вложения недоступна');
        if (!stats) await fs.promises.mkdir(folder);
      }
      const target = path.join(root, ...relative);
      const old = await statIfExists(target);
      if (old && !old.isFile()) throw formatError('Путь назначения для вложения недоступен');
      const saved = old ? path.join(previous, ...relative) : null;
      if (saved) {
        await fs.promises.mkdir(path.dirname(saved), { recursive: true });
        await fs.promises.copyFile(target, saved, fs.constants.COPYFILE_EXCL);
      }
      await replaceFile(path.join(input, ...relative), target);
      written.push({ target, saved });
    }
    await runRestore();
  } catch (error) {
    const failures = [];
    for (const { target, saved } of written.reverse()) {
      try {
        if (saved) await replaceFile(saved, target);
        else await fs.promises.rm(target, { force: true });
      } catch (rollbackError) { failures.push(rollbackError); }
    }
    if (failures.length) throw new AggregateError([error, ...failures], 'Не удалось полностью откатить файлы');
    throw error;
  }
}

module.exports = { unpackBackup, restoreUploads, statIfExists };
