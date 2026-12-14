const express = require('express');
const router = express.Router();
const medicalController = require('../controllers/medicalController');
const { authenticate, requireRoles } = require('../middleware/auth');

router.use(authenticate);

router.get('/:recordId', medicalController.getMedicalRecordById);
router.patch('/:recordId', requireRoles('VET', 'ADMIN'), medicalController.updateMedicalRecord);

module.exports = router;
