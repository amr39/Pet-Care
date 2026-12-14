const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, requireRoles } = require('../middleware/auth');

router.use(authenticate);
router.use(requireRoles('ADMIN'));

router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.getUsers);
router.patch('/users/:userId/status', adminController.updateUserStatus);
router.post('/veterinarians', adminController.createVeterinarian);
router.get('/appointments', adminController.getAppointments);
router.get('/payments', adminController.getPayments);

module.exports = router;
