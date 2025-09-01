// middleware/auth.js

const jwt = require("jsonwebtoken");
const catchAsyncErrors = require("./catchAsyncErrors");
const ErrorHandler = require("../utils/errorhandler");
const User = require("../models/userModel");

// Check if the user is authenticated & session is valid
exports.isAuthenticatedUser = catchAsyncErrors(async (req, res, next) => {
  // 1) Extract token from cookie or Authorization header
  let token = req.cookies.token;
  if (!token) {
    const header = req.header("Authorization");
    if (header?.startsWith("Bearer ")) {
      token = header.replace("Bearer ", "");
    }
  }
  if (!token) {
    return next(new ErrorHandler("Not logged in", 401));
  }

  // 2) Verify token
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(new ErrorHandler("Invalid or expired token", 401));
  }

  // 3) Look up user
  const user = await User.findById(payload.id);
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }

  // 4) Enforce single-session for non-admin roles only
  const skipSingleSession = ["admin", "superuser"].includes(user.role);
  if (!skipSingleSession) {
    if (payload.sv !== user.sessionVersion) {
      return next(new ErrorHandler(
        "Your session has expired because you logged in from another device.",
        401
      ));
    }
  }

  // 5) All set
  req.user = user;
  next();
});

// Grant access to specific roles
exports.authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ErrorHandler("Not authenticated", 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ErrorHandler(
        `Role '${req.user.role}' is not allowed to access this resource`,
        403
      ));
    }
    next();
  };
};
