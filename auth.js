const jwt = require('jsonwebtoken');
const config = require('../config/env');
const UserModel = require('../models/UserModel');
const VeterinarianModel = require('../models/VeterinarianModel');

/**
 * Extracts bearer/cookie JWT and resolves the active user + vet metadata.
 */
function extractToken(req) {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
}

async function resolveUserFromToken(token) {
  const decoded = jwt.verify(token, config.jwt.secret);
  const userRow = await UserModel.findActiveAuthById(decoded.id);
  if (!userRow) {
    return null;
  }

  const user = {
    id: userRow.id,
    email: userRow.email,
    fullName: userRow.full_name,
    role: userRow.role,
  };

  if (user.role === 'VET') {
    const vetRow = await VeterinarianModel.findByUserId(user.id);
    if (vetRow) {
      user.vetId = vetRow.id;
      user.vetSpecialty = vetRow.specialty;
    }
  }

  return user;
}

/**
 * Verifies JWT token from Authorization header or cookie.
 */
async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token is required to access this resource.',
        },
      });
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'ACCOUNT_INACTIVE',
          message: 'Account is deactivated or does not exist.',
        },
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication session.',
      },
    });
  }
}

/**
 * Enforces role-based permissions (ADMIN, VET, OWNER).
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required.',
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Requires one of roles: ${allowedRoles.join(', ')}.`,
        },
      });
    }

    next();
  };
}

/**
 * Optional authentication middleware (sets req.user if valid token provided).
 */
async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    req.user = await resolveUserFromToken(token);
  } catch (e) {
    req.user = null;
  }
  next();
}

module.exports = {
  authenticate,
  requireRoles,
  optionalAuth,
};
