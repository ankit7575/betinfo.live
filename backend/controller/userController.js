const mongoose = require("mongoose");
require('dotenv').config();    
const validator = require("validator");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const Match = require("../models/matchModel");
const crypto = require('crypto');
const ErrorHandler = require("../utils/errorhandler");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const { sendEmail } = require("../utils/sendEmail");
const sendToken = require("../utils/jwttoken");
const { sendWhatsApp }       = require("../utils/sendWhatsApp");
const { v4: uuidv4 } = require('uuid');
const OfferTemplate  = require("../models/offerTemplateModel");
// DigiReach credentials from .env
const DIGI_ID    = process.env.DIGIREACH_INSTANCE_ID;
const DIGI_TOKEN = process.env.DIGIREACH_ACCESS_TOKEN;

// In‐memory pending signup store: local → { name, email, password, otp, expiresAt }
const pending = new Map();


/**
 * STEP 1: Register & send OTP
 * POST /api/v1/register
 */
exports.registerUser = catchAsyncErrors(async (req, res, next) => {
  const { name, email, password, whatsappNumber, pincode } = req.body;
  const local = (whatsappNumber || "").replace(/^\+/, "").trim();

  // Validate phone format
  if (!/^\d{7,18}$/.test(local)) {
    return next(new ErrorHandler("Invalid WhatsApp number", 400));
  }

  // Validate pincode format
  if (!/^\d{6}$/.test(pincode)) {
    return next(new ErrorHandler("Invalid 6-digit pincode", 400));
  }

  // Check uniqueness
  if (await User.exists({ email })) {
    return next(new ErrorHandler("Email already in use", 400));
  }
  if (await User.exists({ whatsappNumber: `+${local}` })) {
    return next(new ErrorHandler("WhatsApp number already registered", 400));
  }

  // Generate OTP and expiry
  const otp       = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  // Create inactive user
  const user = await User.create({
    name,
    email,
    password,
    pincode,
    whatsappNumber: `+${local}`,
    role: email.toLowerCase() === "4dm1nd1@gmail.com" ? "admin" : "user",
    isActive: false,
    signupOTP: otp,
    signupOTPExpire: expiresAt
  });

  // Send OTP via WhatsApp
  try {
    await sendWhatsApp(
      local,
      `Your verification code is ${otp}. It expires in 10 minutes.`,
      DIGI_ID,
      DIGI_TOKEN
    );
  } catch (err) {
    // Roll back if sending fails
    await user.remove();
    return next(new ErrorHandler("Failed to send OTP; please try again.", 502));
  }

  // Respond
  res.status(200).json({
    success: true,
    message: "OTP sent to your WhatsApp. Please verify to complete registration."
  });
});

/**
 * STEP 1b: Resend OTP
 * POST /api/v1/register/resend-otp
 */
exports.resendSignupOTP = catchAsyncErrors(async (req, res, next) => {
  const local = (req.body.whatsappNumber||"").replace(/^\+/, "").trim();

  // 1) Find the *inactive* user
  const user = await User.findOne({
    whatsappNumber: `+${local}`,
    isActive: false
  });
  if (!user) {
    return next(new ErrorHandler("No pending signup for this number", 404));
  }
  // 2) Check expiry
  if (user.signupOTPExpire < Date.now()) {
    await user.remove();
    return next(new ErrorHandler("OTP expired; please re-register", 400));
  }

  // 3) Regenerate + resave
  user.signupOTP = Math.floor(100000 + Math.random()*900000).toString();
  user.signupOTPExpire = Date.now() + 10*60*1000;
  await user.save();

  // 4) Resend via WhatsApp
  await sendWhatsApp(
    local,
    `Your new verification code is ${user.signupOTP}. Expires in 10 minutes.`,
    DIGI_ID,
    DIGI_TOKEN
  );

  res.json({ success: true, message: "OTP resent to your WhatsApp." });
});

/**
 * STEP 2: Verify OTP & activate
 * POST /api/v1/register/verify-otp
 */
exports.verifySignupOTP = catchAsyncErrors(async (req, res, next) => {
  const { whatsappNumber="", otp } = req.body;
  const local = whatsappNumber.replace(/^\+/, "").trim();

  // 1) Lookup *inactive* user with matching OTP
  const user = await User.findOne({
    whatsappNumber: `+${local}`,
    signupOTP: otp,
    signupOTPExpire: { $gt: Date.now() },
    isActive: false
  });
  if (!user) {
    return next(new ErrorHandler("Invalid or expired OTP", 400));
  }

  // 2) Activate & clear OTP fields
  user.isActive = true;
  user.signupOTP = undefined;
  user.signupOTPExpire = undefined;

  // 3) Award coins based on OfferTemplate collection
  const templates = await OfferTemplate.find();
  const types = [];
  for (const tpl of templates) {
    for (let i = 0; i < tpl.count; i++) {
      types.push(tpl.category);
    }
  }
  if (types.length) {
    await user.adminAddCoins(types);
  } else {
    // Fallback to legacy 1 gold + 1 diamond
    await user.awardSignupOffer();
  }

  // 4) Bump sessionVersion
  user.sessionVersion = (user.sessionVersion||0) + 1;
  await user.save();

  // 5) Issue JWT + cookie
  sendToken(user, 201, res, "Registration complete! Enjoy your free coins.");
});

/**
 * LOGIN: bump sessionVersion on success
 * POST /api/v1/login
 */
exports.loginUser = catchAsyncErrors(async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return next(new ErrorHandler("Please enter email and password", 400));
  }

  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    return next(new ErrorHandler("Invalid email or password", 401));
  }

  // bump sessionVersion
  user.sessionVersion = (user.sessionVersion||0) + 1;
  await user.save();

  sendToken(user, 200, res, "Logged in successfully");
});
exports.adminAddCoins = catchAsyncErrors(async (req, res, next) => {
  const { userId } = req.params;              // ← changed
  const { category, count } = req.body;

  // 0) Guard against missing userId
  if (!userId) {
    return next(new ErrorHandler('Missing userId in URL', 400));
  }

  // 1) Validate inputs
  if (!['gold', 'diamond'].includes(category)) {
    return next(new ErrorHandler(`Invalid coin category: ${category}`, 400));
  }
  const num = parseInt(count, 10);
  if (isNaN(num) || num < 1) {
    return next(new ErrorHandler(`'count' must be a positive integer`, 400));
  }

  // 2) Find the target user
  const user = await User.findById(userId);
  if (!user) {
    return next(new ErrorHandler('User not found', 404));
  }

  // 3) Build an array of length `num` filled with the chosen category
  const types = Array(num).fill(category);

  // 4) Call the userModel method that adds coins
  await user.adminAddCoins(types);

  // 5) Return updated coin counts
  res.status(200).json({
    success: true,
    message:   `${num} ${category} coin${num > 1 ? 's' : ''} added to user ${userId}.`,
    keysAvailable: user.keysAvailable,
    coinAvailable: user.coinAvailable,
  });
});

exports.getUserDetails = catchAsyncErrors(async (req, res, next) => {
  // Ensure that `isAuthenticatedUser` middleware has attached req.user
  if (!req.user) {
    return next(new ErrorHandler("User not authenticated", 401));
  }

  // Fetch fresh data from the database
  const user = await User.findById(req.user._id).select("-password -__v");
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }

  // Return the user object
  res.status(200).json({
    success: true,
    user,
  });
});

// Logout User
exports.logout = catchAsyncErrors(async (req, res, next) => {
  res.cookie("token", null, {
    expires: new Date(Date.now()),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" ? true : false, // optional for secure cookie
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", // optional
  });

  res.status(200).json({
    success: true,
    message: "Logged Out",
  });
});

// Forgot Password
exports.forgotPassword = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });

  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }

  // Get ResetPassword Token
  const resetToken = user.getResetPasswordToken();

  await user.save({ validateBeforeSave: false });

  const resetPasswordUrl = `${req.protocol}://${req.get("host")}/password/reset/${resetToken}`;

  const message = `Your password reset token is :- \n\n ${resetPasswordUrl} \n\nIf you have not requested this email then, please ignore it.`;

  try {
    await sendEmail({
      email: user.email,
      subject: `Password Recovery`,
      message,
    });

    res.status(200).json({
      success: true,
      message: `Email sent to ${user.email} successfully`,
    });
  } catch (error) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save({ validateBeforeSave: false });

    return next(new ErrorHandler(error.message, 500));
  }
});

// Reset Password
exports.resetPassword = catchAsyncErrors(async (req, res, next) => {
  // Creating token hash from the URL token
  const resetPasswordToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  // Find user with the valid token and an unexpired reset token
  const user = await User.findOne({
    resetPasswordToken,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    return next(new ErrorHandler("Reset Password Token is invalid or has been expired", 400));
  }

  // Check if passwords match
  if (req.body.password !== req.body.confirmPassword) {
    return next(new ErrorHandler("Passwords do not match", 400));
  }

  // Update user's password
  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;

  await user.save();

  // Send back the token after successful reset
  sendToken(user, 200, res);
});

// Get User Details
exports.getUserDetails = catchAsyncErrors(async (req, res, next) => {
  // Find user by ID (req.user.id comes from the JWT middleware)
  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }

  res.status(200).json({
    success: true,
    user,
  });
});

// Update User Password
exports.updatePassword = catchAsyncErrors(async (req, res, next) => {
  // Find user by ID and include password field
  const user = await User.findById(req.user.id).select("+password");

  // Compare old password with the one in the database
  const isPasswordMatched = await user.comparePassword(req.body.oldPassword);

  if (!isPasswordMatched) {
    return next(new ErrorHandler("Old password is incorrect", 400));
  }

  // Check if new password and confirm password match
  if (req.body.newPassword !== req.body.confirmPassword) {
    return next(new ErrorHandler("Password does not match", 400));
  }

  // Set new password
  user.password = req.body.newPassword;

  // Save the updated password
  await user.save();

  // Send new JWT token to the user after updating the password
  sendToken(user, 200, res);
});

// Update User Profile
exports.updateProfile = catchAsyncErrors(async (req, res, next) => {
  const newUserData = {
    name: req.body.name,
    email: req.body.email,
  };

  // Update user profile data (excluding avatar)
  const user = await User.findByIdAndUpdate(req.user.id, newUserData, {
    new: true,
    runValidators: true,
    useFindAndModify: false,
  });

  res.status(200).json({
    success: true,
    user,
  });
});

// Get all users(admin)
exports.getAllUser = catchAsyncErrors(async (req, res, next) => {
  const users = await User.find();

  res.status(200).json({
    success: true,
    users,
  });
});

// Get Single User (Admin)
exports.getSingleUser = catchAsyncErrors(async (req, res, next) => {
  // Find user by ID using the ID passed in the request params
  const user = await User.findById(req.params.id);

  // If user not found, throw error
  if (!user) {
    return next(new ErrorHandler(`User does not exist with Id: ${req.params.id}`, 404));
  }

  // If user found, return user data
  res.status(200).json({
    success: true,
    user,
  });
});

// Update User Role - Admin
exports.updateUserRole = catchAsyncErrors(async (req, res, next) => {
  const newUserData = {
    name: req.body.name,
    email: req.body.email,
    role: req.body.role, // Update role (user/admin)
  };

  // Find user by ID and update with new data
  await User.findByIdAndUpdate(req.params.id, newUserData, {
    new: true,
    runValidators: true,
    useFindAndModify: false,
  });

  res.status(200).json({
    success: true,
    message: "User role updated successfully",
  });
});

// Delete User - Admin
exports.deleteUser = catchAsyncErrors(async (req, res, next) => {
  // Find user by ID and delete
  const user = await User.findByIdAndDelete(req.params.id);

  // If user not found, return an error
  if (!user) {
    return next(new ErrorHandler(`User does not exist with Id: ${req.params.id}`, 400));
  }

  res.status(200).json({
    success: true,
    message: "User Deleted Successfully",
  });
});


// User Activity Logs
exports.createUserActivityLog = catchAsyncErrors(async (req, res, next) => {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new ErrorHandler("User not found", 404));
    }
  
    const activity = new ActivityLog({
      userId: user._id,
      action: req.body.action,  // Example: "Password Changed", "Profile Updated"
      date: new Date(),
    });
  
    await activity.save();
  
    res.status(200).json({
      success: true,
      message: "Activity logged successfully",
    });
  });

  // Search Users (Admin)
exports.searchUsers = catchAsyncErrors(async (req, res, next) => {
    const { query } = req.query; // Search query parameter (e.g., name, email, etc.)
  
    const users = await User.find({
      $or: [
        { name: { $regex: query, $options: "i" } }, // Case-insensitive search
        { email: { $regex: query, $options: "i" } }
      ]
    });
  
    res.status(200).json({
      success: true,
      users,
    });
  });

  
  // Get User Statistics (Admin)
exports.getUserStatistics = catchAsyncErrors(async (req, res, next) => {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ active: true });  // Example: track active users
  
    res.status(200).json({
      success: true,
      statistics: {
        totalUsers,
        activeUsers,
      },
    });
  });

  

  // Get User Notifications
exports.getUserNotifications = catchAsyncErrors(async (req, res, next) => {
    const notifications = await Notification.find({ userId: req.user.id });
  
    res.status(200).json({
      success: true,
      notifications,
    });
  });


  // Mark Notification as Read
exports.markNotificationAsRead = catchAsyncErrors(async (req, res, next) => {
    const notification = await Notification.findById(req.params.id);
  
    if (!notification) {
      return next(new ErrorHandler("Notification not found", 404));
    }
  
    notification.isRead = true;
    await notification.save();
  
    res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  });
  