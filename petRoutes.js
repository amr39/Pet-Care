const express = require('express');
const router = express.Router();
const petController = require('../controllers/petController');
const medicalController = require('../controllers/medicalController');
const { authenticate, requireRoles } = require('../middleware/auth');

router.use(authenticate);

// Pet CRUD
router.get('/', petController.getPets);
router.post('/', petController.createPet);
router.get('/:petId', petController.getPetById);
router.patch('/:petId', petController.updatePet);
router.delete('/:petId', petController.deletePet);

// Medical records sub-routes for pet
router.get('/:petId/medical-records', medicalController.getPetMedicalRecords);
router.post(
  '/:petId/medical-records',
  requireRoles('VET', 'ADMIN'),
  medicalController.createMedicalRecord
);

// Vaccinations sub-routes for pet
router.get('/:petId/vaccinations', medicalController.getPetVaccinations);
router.post(
  '/:petId/vaccinations',
  requireRoles('VET', 'ADMIN'),
  medicalController.createVaccination
);

module.exports = router;
