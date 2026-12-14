const express = require('express');
const router = express.Router();
const vetController = require('../controllers/vetController');
const { authenticate, requireRoles, optionalAuth } = require('../middleware/auth');

// Public directory and availability check
router.get('/', optionalAuth, vetController.getVeterinarians);
router.get('/:vetId', vetController.getVetById);
router.get('/:vetId/availability', vetController.getVetAvailability);

// Vet or Admin schedule update
router.put('/:vetId/availability', authenticate, requireRoles('VET', 'ADMIN'), vetController.updateVetAvailability);

module.exports = router;
