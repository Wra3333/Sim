const requestInfo = require('../middlewares/request-info');
const multer = require('multer');
const path = require('path');
const fs = require('fs');


// Создаём папку если её нет
const tempDir = path.join(__dirname, '../../uploads/temp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

// Настройка хранения
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, tempDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'excel-' + uniqueSuffix + ext);
  }
});

const excelUpload = multer({
  storage: storage,
  defParamCharset: 'utf8',
  limits: { fileSize: 160 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Допустимы только Excel-файлы (.xlsx, .xls)'), false);
    }
  }
});

// ============================================
// Извлечение meta из JWT (если $ctx пустой)
// ============================================
const { authorizeUpload } = require('./authorize-upload');

module.exports = async (req, res, next) => {
  const match = req.url.match(/^\/equipment\/import-excel$/);

  if (req.method === 'POST' && match) {
    const meta = await authorizeUpload(req, res);
    if (!meta) return;
    excelUpload.single('file')(req, res, (err) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
        return;
      }

      if (!req.file) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: 'Файл не получен' }));
        return;
      }

      console.log('📊 [uploadExcel] Файл сохранен:', req.file.filename);

      // ✅ Извлекаем meta — из $ctx или из JWT

      req.$service.broker.call(
        'equipment.importExcel',
        {
          file: req.file
        },
        { meta: { ...meta, ...requestInfo(req) } }
      )
      .then(result => {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(result));
      })
      .catch(err => {
        console.error('❌ Ошибка импорта Excel:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: err.message }));
      });
    });
  } else {
    next();
  }
};