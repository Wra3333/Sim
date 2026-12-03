const jwt = require('jsonwebtoken');
const { Errors: { UnAuthorizedError } } = require('moleculer-web');
const { User } = require('../models');

module.exports = async function authenticateUser(req) {
  const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  if (!match) throw new UnAuthorizedError('NO_TOKEN', 'Требуется авторизация');
  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch (error) {
    throw new UnAuthorizedError(error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN');
  }
  if (!Number.isSafeInteger(decoded?.id) || decoded.id < 1) throw new UnAuthorizedError('INVALID_TOKEN');
  const user = await User.findByPk(decoded.id, { attributes: ['id', 'name', 'email', 'role', 'is_active'], raw: true });
  if (!user?.is_active) throw new UnAuthorizedError('INACTIVE_USER');
  return user;
};
