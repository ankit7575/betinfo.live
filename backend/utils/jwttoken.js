// utils/jwttoken.js
const jwt = require("jsonwebtoken");

/**
 * Issue a JWT (including sessionVersion) as both a cookie and in the JSON response.
 *
 * @param {Object} user       - Mongoose User document (must have _id, name, email, role, sessionVersion)
 * @param {Number} statusCode - HTTP status code for the response
 * @param {Object} res        - Express response object
 * @param {String} [message]  - Optional message to include in the response
 */
const sendToken = (user, statusCode, res, message = "Success") => {
  // 1) Build payload including the sessionVersion & role
  const payload = {
    id:  user._id.toString(),
    sv:  user.sessionVersion || 0,
    rl:  user.role || "user"
  };

  // 2) Sign JWT
  const accessToken = jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || "1d" }
  );

  // 3) Compute cookie expiration
  const expireDays = parseInt(process.env.COOKIE_EXPIRE, 10) || 1;
  const expires     = new Date(Date.now() + expireDays * 24 * 60 * 60 * 1000);

  // 4) Cookie options
  const cookieOptions = {
    expires,
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "Lax",
  };

  // 5) Send cookie + JSON
  res
    .status(statusCode)
    .cookie("token", accessToken, cookieOptions)
    .json({
      success:     true,
      message,
      user: {
        id:    user._id.toString(),
        name:  user.name,
        email: user.email,
        role:  user.role || "user",
      },
      accessToken,
    });
};

module.exports = sendToken;
