// models/userModel.js (or a utils/jwt.js)
const jwt = require("jsonwebtoken");

/**
 * Build a JWT payload with sessionVersion and clientId.
 * @param {ObjectId} userId
 * @param {Number} sessionVersion
 * @param {String} clientId
 */
function signToken(userId, sessionVersion = 0, clientId) {
  const payload = { id: userId, sv: sessionVersion };
  if (clientId) payload.cid = clientId;
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
}

module.exports = { signToken };
