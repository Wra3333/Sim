module.exports = function requestInfo(req) {
  return {
    ip: req.socket?.remoteAddress?.slice(0, 45),
    userAgent: req.headers['user-agent']?.slice(0, 255)
  };
};
