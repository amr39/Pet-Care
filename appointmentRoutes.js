const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointmentController');
const paymentController = require('../controllers/paymentController');
const { authenticate, requireRoles } = require('../middleware/auth');

router.use(authenticate);

// Appointment CRUD
router.get('/', appointmentController.getAppointments);
router.post('/', requireRoles('OWNER'), appointmentController.bookAppointment);
router.get('/:appointmentId', appointmentController.getAppointmentById);
router.post('/:appointmentId/cancel', appointmentController.cancelAppointment);
router.patch(
  '/:appointmentId/status',
  requireRoles('VET', 'ADMIN'),
  appointmentController.updateAppointmentStatus
);

// Payment sub-routes on appointment
router.post('/:appointmentId/payments', requireRoles('OWNER'), paymentController.initiatePayment);
router.get('/:appointmentId/payments', paymentController.getPaymentsByAppointment);

module.exports = router;
