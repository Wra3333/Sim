const { open, realpath } = require('node:fs/promises');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { UPLOADS_ROOT } = require('../utils/fileUtils');

const mimeTypes = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain',
  '.zip': 'application/zip',
  '.rar': 'application/x-rar-compressed'
};

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({ error: 'Файл не найден' }));
}

module.exports = async function serveUpload(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  let file;
  try {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '');
    const segments = name.split('/');
    if (segments.some(segment => !segment || segment === '.' || segment === '..' || /[\\:\0]/.test(segment))) {
      return notFound(res);
    }
    const root = await realpath(UPLOADS_ROOT);
    const filename = await realpath(path.join(root, ...segments));
    const relative = path.relative(root, filename);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      return notFound(res);
    }

    file = await open(filename, 'r');
    const stats = await file.stat();
    if (!stats.isFile()) return notFound(res);
    const extension = path.extname(filename).toLowerCase();
    res.writeHead(200, {
      'Content-Type': mimeTypes[extension] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=31536000',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') res.end();
    else await pipeline(file.createReadStream({ autoClose: false }), res);
  } catch (error) {
    if (!res.headersSent && !res.destroyed) notFound(res);
  } finally {
    await file?.close().catch(() => {});
  }
};
