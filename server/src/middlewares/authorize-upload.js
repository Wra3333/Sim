const authenticateUser = require('./authenticate-user');
const uploadRoles = ['admin', 'methodist', 'technician'];

async function authorizeUpload(req, res) {
  try {
    const user = await authenticateUser(req);
    if (uploadRoles.includes(user.role)) return { user };
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Недостаточно прав для загрузки' }));
  } catch (error) {
    res.writeHead(error.code === 401 ? 401 : 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: error.code === 401 ? 'Требуется авторизация' : 'Ошибка проверки доступа' }));
  }
}

module.exports = { authorizeUpload, uploadRoles };
