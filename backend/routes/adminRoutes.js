const express = require('express');

const { 
  getAllTeachers, 
  createTeacher, 
  getTeacher, 
  updateTeacher, 
  deleteTeacher, 
  allow, 
  setRole, 
  approveStudent, 
  deleteStudent 
} = require('../controllers/adminController');

const { verifyToken, login } = require('../controllers/authController');

const router = express.Router();
const { getPendingStudents } = require('../controllers/adminController');

// ✅ ADMIN LOGIN
router.post('/login', login);
router.get('/students', verifyToken, allow('admin'), getPendingStudents);
// ✅ ADMIN PROTECTED ROUTES
router.route('/')
  .get(verifyToken, getAllTeachers)
  .post(verifyToken, allow('admin'), setRole('teacher'), createTeacher);

router.route('/:id')
  .get(getTeacher)
  .patch(updateTeacher)
  .delete(deleteTeacher);

router.route('/rejectStudent/:id').delete(deleteStudent);
router.route('/approvestudent/:id').patch(approveStudent);

module.exports = router;