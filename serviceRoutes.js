const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const { authenticate, requireRoles, optionalAuth } = require('../middleware/auth');

// Public listing
router.get('/', optionalAuth, serviceController.getServices);
router.get('/:serviceId', serviceController.getServiceById);

// Admin-only management
router.post('/', authenticate, requireRoles('ADMIN'), serviceController.createService);
router.patch('/:serviceId', authenticate, requireRoles('ADMIN'), serviceController.updateService);

module.exports = router;
