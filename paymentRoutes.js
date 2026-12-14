const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');

// Public webhook route (signature-verified)
router.post('/webhook/:provider', paymentController.handleWebhook);

// Protected routes
router.use(authenticate);
router.get('/:paymentId', paymentController.getPaymentById);
router.post('/:paymentId/verify', paymentController.verifyPayment);

module.exports = router;
