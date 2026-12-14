const BaseModel = require('../models/BaseModel');
const PetModel = require('../models/PetModel');
const AppointmentModel = require('../models/AppointmentModel');
const VaccinationModel = require('../models/VaccinationModel');
const MedicalRecordModel = require('../models/MedicalRecordModel');

async function loadPetDetailsForUser(petId, user) {
  const pet = await PetModel.findByIdWithOwner(petId);
  if (!pet) {
    throw BaseModel.createError('Pet profile not found.', 404, 'PET_NOT_FOUND');
  }

  // AC-05: IDOR verification
  if (user.role === 'OWNER' && pet.owner_id !== user.id) {
    throw BaseModel.createError(
      'Access denied. You can only view your own pets.',
      403,
      'FORBIDDEN_PET_ACCESS'
    );
  }

  const [recentAppointments, vaccinations, medicalRecords] = await Promise.all([
    AppointmentModel.findByPetIdSummary(petId, 5),
    VaccinationModel.findByPetId(petId),
    MedicalRecordModel.findSimpleByPetId(petId),
  ]);

  return {
    ...pet,
    recentAppointments,
    vaccinations,
    medicalRecords,
  };
}

async function getPets(req, res, next) {
  try {
    const ownerId = req.query.ownerId ? parseInt(req.query.ownerId, 10) : null;
    const pets =
      req.user.role === 'OWNER'
        ? await PetModel.findByOwner(req.user.id)
        : await PetModel.findAllWithOwners(ownerId);

    return res.status(200).json({
      success: true,
      data: pets,
    });
  } catch (err) {
    next(err);
  }
}

async function getPetById(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    const pet = await loadPetDetailsForUser(petId, req.user);
    return res.status(200).json({
      success: true,
      data: pet,
    });
  } catch (err) {
    next(err);
  }
}

async function createPet(req, res, next) {
  try {
    const { name, species, breed, dateOfBirth, gender, weightKg, imageUrl } = req.body;
    if (!name || !species) {
      throw BaseModel.createError('Pet name and species are required.', 400, 'VALIDATION_ERROR');
    }

    const pet = await PetModel.create({
      ownerId: req.user.id,
      name,
      species,
      breed,
      dateOfBirth,
      gender,
      weightKg,
      imageUrl,
    });

    return res.status(201).json({
      success: true,
      data: pet,
    });
  } catch (err) {
    next(err);
  }
}

async function updatePet(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    const pet = await PetModel.findById(petId);
    if (!pet) {
      throw BaseModel.createError('Pet not found.', 404, 'PET_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && pet.owner_id !== req.user.id) {
      throw BaseModel.createError(
        'Access denied. You can only update your own pet.',
        403,
        'FORBIDDEN_PET_UPDATE'
      );
    }

    await PetModel.update(petId, req.body);
    const updated = await loadPetDetailsForUser(petId, req.user);

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function deletePet(req, res, next) {
  try {
    const petId = parseInt(req.params.petId, 10);
    const pet = await PetModel.findById(petId);
    if (!pet) {
      throw BaseModel.createError('Pet not found.', 404, 'PET_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && pet.owner_id !== req.user.id) {
      throw BaseModel.createError(
        'Access denied. You can only delete your own pet.',
        403,
        'FORBIDDEN_PET_DELETE'
      );
    }

    const hasHistory = await PetModel.hasHistoricalRecords(petId);
    let result;
    if (hasHistory) {
      await PetModel.deactivate(petId);
      result = {
        message: 'Pet has historical appointments or clinical records; profile safely deactivated rather than purged.',
        action: 'DEACTIVATED',
      };
    } else {
      await PetModel.hardDelete(petId);
      result = {
        message: 'Pet profile deleted permanently.',
        action: 'DELETED',
      };
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPets,
  getPetById,
  createPet,
  updatePet,
  deletePet,
};
