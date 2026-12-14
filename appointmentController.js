const BaseModel = require('../models/BaseModel');
const AppointmentModel = require('../models/AppointmentModel');
const PetModel = require('../models/PetModel');
const ServiceModel = require('../models/ServiceModel');
const VeterinarianModel = require('../models/VeterinarianModel');
const PaymentModel = require('../models/PaymentModel');

const pad = (n) => String(n).padStart(2, '0');
const formatSqlDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

async function loadAppointmentForUser(appointmentId, user) {
  const appt = await AppointmentModel.findByIdWithDetails(appointmentId);
  if (!appt) {
    throw BaseModel.createError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  // AC-05: IDOR verification
  if (user.role === 'OWNER' && appt.owner_id !== user.id) {
    throw BaseModel.createError(
      'Access denied. You may only view your own appointments.',
      403,
      'FORBIDDEN_APPOINTMENT_ACCESS'
    );
  }
  if (user.role === 'VET' && appt.vet_user_id !== user.id) {
    throw BaseModel.createError(
      'Access denied. You may only view appointments assigned to you.',
      403,
      'FORBIDDEN_APPOINTMENT_ACCESS'
    );
  }

  const [history, payments] = await Promise.all([
    AppointmentModel.getStatusHistory(appointmentId),
    PaymentModel.findByAppointmentId(appointmentId),
  ]);

  return {
    ...appt,
    history,
    payments,
  };
}

async function getAppointments(req, res, next) {
  try {
    const filters = {
      status: req.query.status,
      vetId: req.query.vetId,
      date: req.query.date,
    };
    const list = await AppointmentModel.findAllForRole(req.user, filters);
    return res.status(200).json({
      success: true,
      data: list,
    });
  } catch (err) {
    next(err);
  }
}

async function getAppointmentById(req, res, next) {
  try {
    const appointmentId = parseInt(req.params.appointmentId, 10);
    const appt = await loadAppointmentForUser(appointmentId, req.user);
    return res.status(200).json({
      success: true,
      data: appt,
    });
  } catch (err) {
    next(err);
  }
}

async function bookAppointment(req, res, next) {
  try {
    const petId = parseInt(req.body.petId, 10);
    const vetId = parseInt(req.body.vetId, 10);
    const serviceId = parseInt(req.body.serviceId, 10);
    const { startTime, notes } = req.body;
    const ownerId = req.user.id;

    if (!petId || !vetId || !serviceId || !startTime) {
      throw BaseModel.createError(
        'Pet, veterinarian, service, and start time are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const pet = await PetModel.findById(petId);
    if (!pet || !pet.is_active) {
      throw BaseModel.createError('Selected pet is invalid or deactivated.', 400, 'INVALID_PET');
    }
    if (pet.owner_id !== ownerId) {
      throw BaseModel.createError(
        'Access denied. You can only book appointments for your own pet.',
        403,
        'FORBIDDEN_PET_ACCESS'
      );
    }

    const service = await ServiceModel.findById(serviceId);
    if (!service || !service.is_active) {
      throw BaseModel.createError(
        'Selected veterinary service is unavailable or inactive.',
        400,
        'INVALID_SERVICE'
      );
    }

    const vet = await VeterinarianModel.findActiveById(vetId);
    if (!vet) {
      throw BaseModel.createError('Selected veterinarian is not available.', 400, 'INVALID_VET');
    }

    const startDate = new Date(startTime);
    if (isNaN(startDate.getTime())) {
      throw BaseModel.createError('Invalid start time format.', 400, 'VALIDATION_ERROR');
    }

    if (startDate.getTime() < Date.now() - 5 * 60 * 1000) {
      throw BaseModel.createError(
        'Cannot book an appointment in the past.',
        400,
        'PAST_TIME_NOT_ALLOWED'
      );
    }

    const durationMin = service.duration_minutes || 30;
    const endDate = new Date(startDate.getTime() + durationMin * 60 * 1000);
    const appointmentReference = `APPT-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const appt = await AppointmentModel.createBookingWithLock({
      appointmentReference,
      ownerId,
      petId,
      vetId,
      serviceId,
      servicePrice: service.price,
      currency: service.currency || 'USD',
      startFormatted: formatSqlDate(startDate),
      endFormatted: formatSqlDate(endDate),
      notes,
    });

    return res.status(201).json({
      success: true,
      data: appt,
    });
  } catch (err) {
    next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const appointmentId = parseInt(req.params.appointmentId, 10);
    const { reason } = req.body;

    const appt = await AppointmentModel.findRawById(appointmentId);
    if (!appt) {
      throw BaseModel.createError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && appt.owner_id !== req.user.id) {
      throw BaseModel.createError(
        "Access denied. You cannot cancel another user's appointment.",
        403,
        'FORBIDDEN_CANCELLATION'
      );
    }

    if (appt.status === 'COMPLETED' || appt.status === 'CANCELLED' || appt.status === 'REJECTED') {
      throw BaseModel.createError(
        `Cannot cancel an appointment that is already ${appt.status}.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const cancelReason =
      reason || (req.user.role === 'OWNER' ? 'Cancelled by pet owner' : 'Cancelled by clinic');

    await AppointmentModel.cancelWithHistory(appointmentId, appt.status, req.user.id, cancelReason);
    const cancelled = await loadAppointmentForUser(appointmentId, req.user);

    return res.status(200).json({
      success: true,
      data: cancelled,
    });
  } catch (err) {
    next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const appointmentId = parseInt(req.params.appointmentId, 10);
    const { status, reason } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Target status is required.',
        },
      });
    }

    const appt = await AppointmentModel.findByIdWithVetUser(appointmentId);
    if (!appt) {
      throw BaseModel.createError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (req.user.role === 'VET' && appt.vet_user_id !== req.user.id) {
      throw BaseModel.createError(
        'You may only manage appointments assigned to your schedule.',
        403,
        'FORBIDDEN_STATUS_UPDATE'
      );
    }

    const targetStatus = status.toUpperCase();
    const allowedNext = AppointmentModel.ALLOWED_TRANSITIONS[appt.status] || [];
    if (!allowedNext.includes(targetStatus)) {
      throw BaseModel.createError(
        `Cannot transition appointment from ${appt.status} to ${targetStatus}.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    await AppointmentModel.updateStatusWithHistory(
      appointmentId,
      appt.status,
      targetStatus,
      req.user.id,
      reason || `Status updated to ${targetStatus}`
    );

    const updated = await loadAppointmentForUser(appointmentId, req.user);
    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAppointments,
  getAppointmentById,
  bookAppointment,
  cancelAppointment,
  updateAppointmentStatus,
};
