const BaseModel = require('../models/BaseModel');
const VeterinarianModel = require('../models/VeterinarianModel');
const AppointmentModel = require('../models/AppointmentModel');

const pad = (n) => String(n).padStart(2, '0');
const formatTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const formatDateTime = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

async function getVeterinarians(req, res, next) {
  try {
    const showAll = req.query.all === 'true' && req.user && req.user.role === 'ADMIN';
    const vets = await VeterinarianModel.findAll(showAll);
    return res.status(200).json({
      success: true,
      data: vets,
    });
  } catch (err) {
    next(err);
  }
}

async function getVetById(req, res, next) {
  try {
    const vetId = parseInt(req.params.vetId, 10);
    const vet = await VeterinarianModel.findById(vetId);
    if (!vet) {
      throw BaseModel.createError('Veterinarian profile not found.', 404, 'VET_NOT_FOUND');
    }
    return res.status(200).json({
      success: true,
      data: vet,
    });
  } catch (err) {
    next(err);
  }
}

async function getVetAvailability(req, res, next) {
  try {
    const vetId = parseInt(req.params.vetId, 10);
    const vet = await VeterinarianModel.findById(vetId);
    if (!vet) {
      throw BaseModel.createError('Veterinarian profile not found.', 404, 'VET_NOT_FOUND');
    }

    const targetDate = req.query.date ? new Date(req.query.date) : new Date();
    if (isNaN(targetDate.getTime())) {
      throw BaseModel.createError(
        'Invalid date format. Use YYYY-MM-DD.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const dateIso = targetDate.toISOString().split('T')[0];
    const dayOfWeek = targetDate.getDay();

    const schedules = await VeterinarianModel.getAvailabilityByDay(vetId, dayOfWeek);
    if (!schedules || schedules.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          vetId,
          vetName: vet.full_name,
          date: dateIso,
          dayOfWeek,
          isWorkingDay: false,
          slots: [],
        },
      });
    }

    const schedule = schedules[0];
    const slotDuration = schedule.slot_duration_minutes || 30;
    const existingBookings = await AppointmentModel.findBookedForVetOnDate(
      vetId,
      `${dateIso} 00:00:00`,
      `${dateIso} 23:59:59`
    );

    const bookedRanges = existingBookings.map((b) => ({
      start: new Date(b.start_time).getTime(),
      end: new Date(b.end_time).getTime(),
    }));

    const [startHour, startMin] = schedule.start_time.split(':').map(Number);
    const [endHour, endMin] = schedule.end_time.split(':').map(Number);

    const windowStart = new Date(targetDate);
    windowStart.setHours(startHour, startMin, 0, 0);

    const windowEnd = new Date(targetDate);
    windowEnd.setHours(endHour, endMin, 0, 0);

    const slots = [];
    let currentSlotStart = new Date(windowStart);

    while (currentSlotStart.getTime() + slotDuration * 60 * 1000 <= windowEnd.getTime()) {
      const currentSlotEnd = new Date(currentSlotStart.getTime() + slotDuration * 60 * 1000);
      const sTime = currentSlotStart.getTime();
      const eTime = currentSlotEnd.getTime();

      const isOverlapping = bookedRanges.some((booked) => sTime < booked.end && eTime > booked.start);

      slots.push({
        startTime: formatDateTime(currentSlotStart),
        endTime: formatDateTime(currentSlotEnd),
        timeLabel: `${formatTime(currentSlotStart)} - ${formatTime(currentSlotEnd)}`,
        available: !isOverlapping,
      });

      currentSlotStart = currentSlotEnd;
    }

    return res.status(200).json({
      success: true,
      data: {
        vetId,
        vetName: vet.full_name,
        specialty: vet.specialty,
        date: dateIso,
        dayOfWeek,
        isWorkingDay: true,
        schedule: {
          workingHours: `${schedule.start_time.slice(0, 5)} - ${schedule.end_time.slice(0, 5)}`,
          slotDurationMinutes: slotDuration,
        },
        slots,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateVetAvailability(req, res, next) {
  try {
    const vetId = parseInt(req.params.vetId, 10);
    const vet = await VeterinarianModel.findById(vetId);
    if (!vet) {
      throw BaseModel.createError('Veterinarian profile not found.', 404, 'VET_NOT_FOUND');
    }

    if (req.user.role === 'VET' && vet.user_id !== req.user.id) {
      throw BaseModel.createError(
        'You may only configure your own availability.',
        403,
        'FORBIDDEN'
      );
    }

    const schedules = await VeterinarianModel.replaceSchedule(vetId, req.body.schedules || []);
    return res.status(200).json({
      success: true,
      data: schedules,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getVeterinarians,
  getVetById,
  getVetAvailability,
  updateVetAvailability,
};
