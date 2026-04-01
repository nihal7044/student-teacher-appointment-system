const User = require("../models/User");
const Appointment = require("../models/Appointment");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { connect } = require('../utils/sendEmail');

const transporter = connect();

// Helper: check if two times clash (2 hours window)
const checkTimeClash = (time1, time2) => {
    const timeDiff = Math.abs(new Date(time1) - new Date(time2));
    return timeDiff < 7200000; // 2 hours in ms
};

// ==================== GET ALL PENDING STUDENTS ====================
exports.getAllPendingStudents = catchAsync(async (req, res, next) => {
    const students = await Appointment.find({
        sendBy: req.user.email,
        "students.approved": false
    }).populate({
        path: "students.studentId",
        select: "_id name department email"
    }).select("-students._id -students.approved -sendBy");

    res.status(200).json({
        status: "SUCCESS",
        students
    });
});

// ==================== GET ALL APPOINTMENTS ====================
exports.getAllAppointments = catchAsync(async (req, res, next) => {
    const appointments = await Appointment.find({ sendBy: req.user.email });
    res.status(200).json({ status: "SUCCESS", appointments });
});

// ==================== CREATE NEW APPOINTMENT ====================
// ==================== CREATE NEW APPOINTMENT ====================
exports.createAppointment = catchAsync(async (req, res, next) => {
    const { scheduleAt } = req.body;

    if (!scheduleAt) {
        return next(new AppError("scheduleAt field is required", 400));
    }

    const existing = await Appointment.findOne({
        sendBy: req.user.email,
        scheduleAt: new Date(scheduleAt),
    });

    if (existing) {
        return next(new AppError("This time slot is already booked", 400));
    }

    const newAppointment = await Appointment.create({
        sendBy: req.user.email,
        name: req.user.name || "Teacher",
        scheduleAt: new Date(scheduleAt),
    });

    await User.findByIdAndUpdate(req.user.id, {
        $push: { appointments: newAppointment._id }
    });

    res.status(201).json({
        status: "SUCCESS",
        newAppointment
    });
});
// ==================== APPROVE APPOINTMENT ====================
exports.approveAppointment = catchAsync(async (req, res, next) => {
    const { id, studentId } = req.params;

    const appointment = await Appointment.findOneAndUpdate(
        { _id: id, "students.studentId": studentId },
        { $set: { "students.$.approved": true } },
        { new: true }
    );

    if (!appointment) {
        return next(new AppError("Appointment or student not found", 404));
    }

    const student = await User.findById(studentId).select("email name");
    if (!student) return next(new AppError("Student not found", 404));

    // Send email safely
    try {
        await transporter.sendMail({
            from: '"Tutor-Time" <no-reply@tutortime.com>',
            to: student.email,
            subject: "Appointment Approved",
            html: `
                <h2>Dear ${student.name},</h2>
                <p>Your appointment request has been approved by the teacher.</p>
                <p>Please join on time. Thank you for using Tutor-Time!</p>
            `
        });
    } catch (err) {
        console.error("Email send failed:", err);
    }

    res.status(200).json({ status: "SUCCESS", message: "Appointment approved" });
});

// ==================== DISAPPROVE APPOINTMENT ====================
exports.dissapproveAppointment = catchAsync(async (req, res, next) => {
    const { id, studentId } = req.params;

    const appointment = await Appointment.findByIdAndUpdate(
        id,
        { $pull: { students: { studentId } } },
        { new: true }
    );

    if (!appointment) return next(new AppError("Appointment not found", 404));

    const student = await User.findById(studentId).select("email name");
    if (!student) return next(new AppError("Student not found", 404));

    // Send rejection email safely
    try {
        await transporter.sendMail({
            from: '"Tutor-Time" <no-reply@tutortime.com>',
            to: student.email,
            subject: "Appointment Rejected",
            html: `
                <h2>Dear ${student.name},</h2>
                <p>Your appointment request has been rejected by the teacher.</p>
                <p>Thank you for using Tutor-Time.</p>
            `
        });
    } catch (err) {
        console.error("Email send failed:", err);
    }

    res.status(200).json({ status: "SUCCESS", message: "Appointment disapproved" });
});

// ==================== DELETE APPOINTMENT ====================
exports.deleteAppointment = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const appointment = await Appointment.findByIdAndDelete(id);
    if (!appointment) return next(new AppError("Appointment not found", 404));

    await User.findByIdAndUpdate(req.user.id, { $pull: { appointments: id } });

    res.status(200).json({ status: "SUCCESS", message: "Appointment deleted" });
});

// ==================== GET ALL STUDENTS ====================
exports.getAllStudents = catchAsync(async (req, res, next) => {
    const filter = { roles: "student", ...req.query };
    const students = await User.find(filter).collation({ locale: 'en', strength: 2 });
    res.status(200).json({ status: "SUCCESS", students });
});