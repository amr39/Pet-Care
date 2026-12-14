const bcrypt = require('bcryptjs');
const BaseModel = require('../models/BaseModel');
const UserModel = require('../models/UserModel');
const VeterinarianModel = require('../models/VeterinarianModel');
const PetModel = require('../models/PetModel');
const AppointmentModel = require('../models/AppointmentModel');
const PaymentModel = require('../models/PaymentModel');

async function getDashboard(req, res, next) {
  try {
    const [users, totalPets, appointments, payments, recentAppointments, recentPayments] =
      await Promise.all([
        UserModel.getDashboardCounts(),
        PetModel.countActive(),
        AppointmentModel.getDashboardStats(),
        PaymentModel.getDashboardStats(),
        AppointmentModel.getRecentForDashboard(6),
        PaymentModel.getRecentForDashboard(6),
      ]);

    return res.status(200).json({
      success: true,
      data: {
        users,
        totalPets,
        appointments,
        payments,
        recentAppointments,
        recentPayments,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getUsers(req, res, next) {
  try {
    const role = req.query.role;
    const isActive =
      req.query.status !== undefined
        ? req.query.status === 'true' || req.query.status === '1'
        : null;
    const users = await UserModel.findAll({ role, isActive });
    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const targetUserId = parseInt(req.params.userId, 10);
    const { isActive } = req.body;

    if (targetUserId === req.user.id && !isActive) {
      throw BaseModel.createError(
        'You cannot deactivate your own administrative account.',
        400,
        'INVALID_ACTION'
      );
    }

    const updated = await UserModel.updateStatus(targetUserId, isActive);
    if (!updated) {
      throw BaseModel.createError('User not found.', 404, 'USER_NOT_FOUND');
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function createVeterinarian(req, res, next) {
  try {
    const {
      email,
      password,
      fullName,
      phone,
      address,
      specialty,
      licenseNumber,
      bio,
      consultationFee,
    } = req.body;

    if (!email || !password || !fullName || !specialty) {
      throw BaseModel.createError(
        'Email, password, full name, and medical specialty are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    if (await UserModel.existsByEmail(email)) {
      throw BaseModel.createError(
        'An account with this email already exists.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newVet = await VeterinarianModel.createAccountWithDefaultSchedule({
      email,
      passwordHash,
      fullName,
      phone,
      address,
      specialty,
      licenseNumber,
      bio,
      consultationFee,
    });

    return res.status(201).json({
      success: true,
      data: newVet,
    });
  } catch (err) {
    next(err);
  }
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

async function getPayments(req, res, next) {
  try {
    const payments = await PaymentModel.findAllWithDetails();
    return res.status(200).json({
      success: true,
      data: payments,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getUsers,
  updateUserStatus,
  createVeterinarian,
  getAppointments,
  getPayments,
};
