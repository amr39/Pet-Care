const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const BaseModel = require('../models/BaseModel');
const UserModel = require('../models/UserModel');
const VeterinarianModel = require('../models/VeterinarianModel');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

async function buildCurrentUserProfile(userId) {
  const userRow = await UserModel.findById(userId);
  if (!userRow) {
    throw BaseModel.createError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const user = {
    id: userRow.id,
    email: userRow.email,
    fullName: userRow.full_name,
    role: userRow.role,
    phone: userRow.phone,
    address: userRow.address,
    isActive: Boolean(userRow.is_active),
    createdAt: userRow.created_at,
  };

  if (user.role === 'VET') {
    const vet = await VeterinarianModel.findByUserId(user.id);
    if (vet) {
      user.veterinarian = vet;
    }
  }

  return user;
}

async function register(req, res, next) {
  try {
    const { email, password, fullName, phone, address, role: requestedRole } = req.body;

    if (!email || !password || !fullName) {
      throw BaseModel.createError(
        'Email, password, and full name are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    // AC-02: Duplicate email check
    if (await UserModel.existsByEmail(email)) {
      throw BaseModel.createError(
        'An account with this email already exists.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    // AC-03: Public registration cannot create an administrator or veterinarian account
    const assignedRole = 'OWNER';
    if (requestedRole && requestedRole !== 'OWNER') {
      throw BaseModel.createError(
        'Public registration can only create standard pet owner accounts.',
        403,
        'FORBIDDEN_ROLE_ASSIGNMENT'
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await UserModel.create({
      email,
      passwordHash,
      fullName,
      role: assignedRole,
      phone,
      address,
    });

    const token = generateToken(newUser);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.status(201).json({
      success: true,
      data: {
        user: newUser,
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw BaseModel.createError(
        'Email and password are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const user = await UserModel.findByEmail(email);
    if (!user) {
      throw BaseModel.createError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.is_active) {
      throw BaseModel.createError(
        'This account has been deactivated. Please contact clinic administration.',
        403,
        'ACCOUNT_DEACTIVATED'
      );
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      throw BaseModel.createError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const sanitizedUser = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      phone: user.phone,
      address: user.address,
    };

    if (user.role === 'VET') {
      const vet = await VeterinarianModel.findByUserId(user.id);
      if (vet) {
        sanitizedUser.vet = {
          id: vet.id,
          specialty: vet.specialty,
          bio: vet.bio,
          consultation_fee: vet.consultation_fee,
        };
      }
    }

    const token = generateToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.status(200).json({
      success: true,
      data: {
        user: sanitizedUser,
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res) {
  res.clearCookie('token', COOKIE_OPTIONS);
  return res.status(200).json({
    success: true,
    data: {
      message: 'Logged out successfully.',
    },
  });
}

async function getMe(req, res, next) {
  try {
    const user = await buildCurrentUserProfile(req.user.id);
    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    const { fullName, phone, address } = req.body;
    await UserModel.updateProfile(req.user.id, { fullName, phone, address });
    const updated = await buildCurrentUserProfile(req.user.id);
    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateMe,
};
