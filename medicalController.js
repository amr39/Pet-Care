const BaseModel = require('../models/BaseModel');
const PetModel = require('../models/PetModel');
const VeterinarianModel = require('../models/VeterinarianModel');
const MedicalRecordModel = require('../models/MedicalRecordModel');
const VaccinationModel = require('../models/VaccinationModel');

async function verifyPetExists(petId) {
  const pet = await PetModel.findById(petId);
  if (!pet) {
    throw BaseModel.createError('Pet not found.', 404, 'PET_NOT_FOUND');
  }
  return pet;
}

async function verifyPetReadAccess(petId, user) {
  const pet = await verifyPetExists(petId);
  if (user.role === 'OWNER' && pet.owner_id !== user.id) {
    throw BaseModel.createError(
      'Access denied. You do not own this pet.',
      403,
      'FORBIDDEN_PET_ACCESS'
    );
  }
  return pet;
}

async function loadMedicalRecordForUser(recordId, user) {
  const record = await MedicalRecordModel.findByIdWithDetails(recordId);
  if (!record) {
    throw BaseModel.createError('Medical record not found.', 404, 'RECORD_NOT_FOUND');
  }

  if (user.role === 'OWNER' && record.owner_id !== user.id) {
    throw BaseModel.createError(
      "Access denied. You cannot view medical records for another owner's pet.",
      403,
      'FORBIDDEN_RECORD_ACCESS'
    );
  }

  const vaccinations = await VaccinationModel.findByMedicalRecordId(recordId);
  return {
    ...record,
    vaccinations,
  };
}

async function getPetMedicalRecords(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    await verifyPetReadAccess(petId, req.user);
    const records = await MedicalRecordModel.findByPetId(petId);
    return res.status(200).json({
      success: true,
      data: records,
    });
  } catch (err) {
    next(err);
  }
}

async function getMedicalRecordById(req, res, next) {
  try {
    const recordId = parseInt(req.params.recordId, 10);
    const record = await loadMedicalRecordForUser(recordId, req.user);
    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (err) {
    next(err);
  }
}

async function createMedicalRecord(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    const { examinationDate, diagnosis, treatment, notes, appointmentId, vetId: bodyVetId } = req.body;

    if (!diagnosis || !treatment) {
      throw BaseModel.createError(
        'Diagnosis and treatment details are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    await verifyPetExists(petId);

    let vetId = req.user.vetId;
    if (!vetId) {
      vetId = bodyVetId || (await VeterinarianModel.findFirstActiveId());
    }

    const examDate = examinationDate || new Date().toISOString().split('T')[0];
    const insertId = await MedicalRecordModel.create({
      petId,
      vetId,
      appointmentId,
      examinationDate: examDate,
      diagnosis,
      treatment,
      notes,
    });

    const record = await loadMedicalRecordForUser(insertId, req.user);
    return res.status(201).json({
      success: true,
      data: record,
    });
  } catch (err) {
    next(err);
  }
}

async function updateMedicalRecord(req, res, next) {
  try {
    const recordId = parseInt(req.params.recordId, 10);
    const record = await MedicalRecordModel.findByIdWithVetUser(recordId);
    if (!record) {
      throw BaseModel.createError('Medical record not found.', 404, 'RECORD_NOT_FOUND');
    }

    if (req.user.role === 'VET' && record.vet_user_id !== req.user.id) {
      throw BaseModel.createError(
        'You may only modify clinical records you authored.',
        403,
        'FORBIDDEN_RECORD_UPDATE'
      );
    }

    await MedicalRecordModel.update(recordId, req.body);
    const updated = await loadMedicalRecordForUser(recordId, req.user);

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function getPetVaccinations(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    await verifyPetReadAccess(petId, req.user);
    const vaccinations = await VaccinationModel.findByPetIdWithRecords(petId);
    return res.status(200).json({
      success: true,
      data: vaccinations,
    });
  } catch (err) {
    next(err);
  }
}

async function createVaccination(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    const { vaccineName, administrationDate, nextDueDate, batchNumber, notes, medicalRecordId } = req.body;

    if (!vaccineName) {
      throw BaseModel.createError('Vaccine name is required.', 400, 'VALIDATION_ERROR');
    }

    await verifyPetExists(petId);

    const adminDate = administrationDate || new Date().toISOString().split('T')[0];
    const vaccination = await VaccinationModel.create({
      petId,
      medicalRecordId,
      vaccineName,
      administrationDate: adminDate,
      nextDueDate,
      batchNumber,
      notes,
    });

    return res.status(201).json({
      success: true,
      data: vaccination,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPetMedicalRecords,
  getMedicalRecordById,
  createMedicalRecord,
  updateMedicalRecord,
  getPetVaccinations,
  createVaccination,
};
