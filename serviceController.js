const BaseModel = require('../models/BaseModel');
const ServiceModel = require('../models/ServiceModel');

function validatePrice(price) {
  const numericPrice = parseFloat(price);
  if (isNaN(numericPrice) || numericPrice < 0) {
    throw BaseModel.createError(
      'Price must be a valid positive number.',
      400,
      'VALIDATION_ERROR'
    );
  }
  return numericPrice;
}

async function getServices(req, res, next) {
  try {
    const showAll = req.query.all === 'true' && req.user && req.user.role === 'ADMIN';
    const services = await ServiceModel.findAll(showAll);
    return res.status(200).json({
      success: true,
      data: services,
    });
  } catch (err) {
    next(err);
  }
}

async function getServiceById(req, res, next) {
  try {
    const serviceId = parseInt(req.params.serviceId, 10);
    const service = await ServiceModel.findById(serviceId);
    if (!service) {
      throw BaseModel.createError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }
    return res.status(200).json({
      success: true,
      data: service,
    });
  } catch (err) {
    next(err);
  }
}

async function createService(req, res, next) {
  try {
    const { name, description, price, durationMinutes, currency, isActive } = req.body;
    if (!name || price === undefined) {
      throw BaseModel.createError(
        'Service name and price are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    validatePrice(price);
    const service = await ServiceModel.create({
      name,
      description,
      price,
      durationMinutes,
      currency,
      isActive,
    });

    return res.status(201).json({
      success: true,
      data: service,
    });
  } catch (err) {
    next(err);
  }
}

async function updateService(req, res, next) {
  try {
    const serviceId = parseInt(req.params.serviceId, 10);
    const existing = await ServiceModel.findById(serviceId);
    if (!existing) {
      throw BaseModel.createError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    if (req.body.price !== undefined) {
      validatePrice(req.body.price);
    }

    const service = await ServiceModel.update(serviceId, req.body);
    return res.status(200).json({
      success: true,
      data: service,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getServices,
  getServiceById,
  createService,
  updateService,
};
