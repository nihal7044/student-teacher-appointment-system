const User = require("../models/User");
const Appointment = require("../models/Appointment");
const Message = require("../models/Message");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { connect } = require("../utils/sendEmail");

const transporter = connect();
// Get all pending students
exports.getPendingStudents = catchAsync(async (req, res, next) => {
  const students = await User.find({
    roles: "student",
    admissionStatus: false,
  });

  res.status(200).json({
    status: "SUCCESS",
    students,
  });
});

// Middleware to set role
exports.setRole = (role) => (req, res, next) => {
  req.body.roles = role;
  next();
};

// Middleware to allow only certain roles
exports.allow = (...roles) => (req, res, next) => {
  if (roles.includes(req.user.roles)) {
    return next();
  }
  next(new AppError("Admin-only access", 401));
};

// Helper to generate one-time password
const oneTimePasswordCreator = () => {
  return crypto.randomBytes(32).toString("hex");
};

// Helper to filter fields for update
const filterObj = (obj) => {
  const newObj = {};
  const notAllowed = ["email", "roles"];
  Object.keys(obj).forEach((key) => {
    if (!notAllowed.includes(key)) newObj[key] = obj[key];
  });
  return newObj;
};

// Create a teacher
exports.createTeacher = catchAsync(async (req, res, next) => {
  const userData = {
    email: req.body.email,
    name: req.body.name,
    age: req.body.age,
    department: req.body.department,   // ✅ ADD THIS
    subject: [req.body.subject],       // ✅ ADD THIS (array)
    roles: req.body.roles,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
  };

  // Check if user already exists
  const existing = await User.findOne({ email: userData.email });
  if (existing) {
    return res.status(400).json({ status: "FAIL", message: "Email already in use" });
  }

  const newUser = await User.create(userData);

  // Optionally send password email
  // await transporter.sendMail({
  //   from: '"tutor-time@brevo.com"',
  //   to: newUser.email,
  //   subject: "Password created",
  //   html: `<p>Your password: ${userData.password}</p>`,
  // });

  res.status(200).json({ status: "SUCCESS", data: { newUser } });
});

// Get all teachers
exports.getAllTeachers = catchAsync(async (req, res, next) => {
  const users = await User.find({ roles: "teacher" }).populate("appointments");
  res.status(200).json({ status: "SUCCESS", data: { users } });
});

// Get single teacher by ID
exports.getTeacher = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError("Teacher not found", 404));
  res.status(200).json({ status: "SUCCESS", data: { user } });
});

// Update teacher
exports.updateTeacher = catchAsync(async (req, res, next) => {
  const updateObj = filterObj(req.body);
  const user = await User.findByIdAndUpdate(req.params.id, updateObj, { new: true });
  if (!user) return next(new AppError("Teacher not found", 404));
  res.status(200).json({ status: "SUCCESS", data: { user } });
});

// Delete teacher and related data
exports.deleteTeacher = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError("User not found", 404));

  await User.findByIdAndDelete(req.params.id);
  await Appointment.deleteMany({ sendBy: user.email });
  await Message.deleteMany({ $or: [{ from: user.email }, { to: user.email }] });

  res.status(200).json({ status: "SUCCESS", message: "User, related appointments, and messages deleted" });
});

// Approve a student
exports.approveStudent = catchAsync(async (req, res, next) => {
  const student = await User.findById(req.params.id);
  if (!student || student.roles !== "student") return next(new AppError("Student not found", 404));

  student.admissionStatus = true;
  await student.save();

  await transporter.sendMail({
    from: '"tutor-time@brevo.com"',
    to: student.email,
    subject: "Admission Approved",
    html: `<p>Your admission has been approved. You can now log in.</p>`,
  });

  res.status(200).json({ status: "SUCCESS", message: "Student Approved" });
});

// Delete student
exports.deleteStudent = catchAsync(async (req, res, next) => {
  const student = await User.findById(req.params.id);
  if (!student || student.roles !== "student") return next(new AppError("Student not found", 404));

  await User.findByIdAndDelete(req.params.id);
  res.status(200).json({ status: "SUCCESS", message: "Student deleted" });
});