const requestInfo = require('../middlewares/request-info');
const multer = require('multer');
const path = require('path');
const fs = require('fs');


// Папка для хранения фото
const uploadDir = path.join(__dirname, '../../uploads/temp');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Настройка хранения
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `photo-${uniqueSuffix}${ext}`);
  }
});

// Фильтр файлов
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Только изображения (JPEG, PNG, GIF, WEBP)'), false);
  }
};

// Multer
const photoUpload = multer({
  storage: storage,
  defParamCharset: 'utf8',
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter
});

// ============================================
// Извлечение meta из JWT (если $ctx пустой)
// ============================================
const { authorizeUpload } = require('./authorize-upload');

module.exports = async (req, res, next) => {
  const match = req.url.match(/^\/equipment\/(\d+)\/photo$/);

  if (req.method === 'POST' && match) {
    const id = match[1];

    const meta = await authorizeUpload(req, res);
    if (!meta) return;
    photoUpload.array('photo', 12)(req, res, (err) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
        return;
      }

      if (!req.files?.length && !req.body.keep) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: 'Файл не получен' }));
        return;
      }


      // ✅ Извлекаем meta — из $ctx или из JWT

      req.$service.broker.call(
        'equipment.uploadPhoto',
        {
          id: Number(id),
          files: req.files, keep: req.body.keep
        },
        { meta: { ...meta, ...requestInfo(req) } }
      )
      .then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(result));
      })
      .catch(err => {
        console.error('❌ Ошибка загрузки фото:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      }).finally(() => req.files.forEach(file => fs.unlink(file.path, () => {})));
    });
  } else {
    next();
  }
};