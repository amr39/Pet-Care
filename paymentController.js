const config = require('../config/env');
const BaseModel = require('../models/BaseModel');
const AppointmentModel = require('../models/AppointmentModel');
const PaymentModel = require('../models/PaymentModel');
const stripeAdapter = require('../services/stripeAdapter');

async function initiatePayment(req, res, next) {
  try {
    const appointmentId = parseInt(req.params.appointmentId, 10);
    const appt = await AppointmentModel.findWithServiceAndOwner(appointmentId);
    if (!appt) {
      throw BaseModel.createError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && appt.owner_id !== req.user.id) {
      throw BaseModel.createError(
        'Access denied. You may only pay for your own appointments.',
        403,
        'FORBIDDEN_PAYMENT_ACCESS'
      );
    }

    if (appt.status === 'CANCELLED' || appt.status === 'REJECTED') {
      throw BaseModel.createError(
        `Cannot pay for an appointment that is ${appt.status}.`,
        400,
        'INVALID_APPOINTMENT_STATE'
      );
    }

    const existingPaid = await PaymentModel.findPaidByAppointment(appointmentId);
    if (existingPaid) {
      return res.status(200).json({
        success: true,
        data: {
          message: 'This appointment has already been paid in full.',
          payment: existingPaid,
          alreadyPaid: true,
        },
      });
    }

    const amount = parseFloat(appt.service_price_snapshot);
    const currency = appt.currency || 'USD';
    const pendingPayment = await PaymentModel.findPendingByAppointment(appointmentId);

    const paymentId = pendingPayment
      ? pendingPayment.id
      : await PaymentModel.createPending({
          appointmentId,
          amount,
          currency,
          providerName: config.payment.provider,
          idempotencyKey: `idemp_appt_${appointmentId}_${Date.now()}`,
        });

    const session = await stripeAdapter.createCheckoutSession({
      paymentId,
      appointmentId,
      amount,
      currency,
      description: appt.service_name,
      customerEmail: appt.owner_email,
      successUrl: `${config.baseUrl}/checkout.html`,
      cancelUrl: `${config.baseUrl}/checkout.html`,
    });

    await PaymentModel.updateCheckoutSession(paymentId, session.sessionId, session.provider);

    return res.status(200).json({
      success: true,
      data: {
        paymentId,
        appointmentId,
        amount,
        currency,
        checkoutUrl: session.checkoutUrl,
        sessionId: session.sessionId,
        provider: session.provider,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function verifyPayment(req, res, next) {
  try {
    const paymentId = parseInt(req.params.paymentId, 10);
    const payment = await PaymentModel.findByIdWithAppointment(paymentId);
    if (!payment) {
      throw BaseModel.createError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && payment.owner_id !== req.user.id) {
      throw BaseModel.createError(
        'Access denied. You do not own this transaction.',
        403,
        'FORBIDDEN_PAYMENT_ACCESS'
      );
    }

    if (payment.status === 'PAID') {
      return res.status(200).json({
        success: true,
        data: {
          success: true,
          status: 'PAID',
          payment,
          message: 'Payment has already been authoritatively verified.',
        },
      });
    }

    const verification = await stripeAdapter.retrievePaymentStatus(payment.checkout_session_id, payment);

    if (verification.paid) {
      const paidAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
      await PaymentModel.markPaidAndConfirmAppointment({
        paymentId,
        appointmentId: payment.appointment_id,
        appointmentStatus: payment.appointment_status,
        userId: req.user.id,
        transactionReference: verification.transactionReference,
        paidAt,
        verificationPayload: verification,
      });

      const updatedPayment = await PaymentModel.findById(paymentId);
      return res.status(200).json({
        success: true,
        data: {
          success: true,
          status: 'PAID',
          payment: updatedPayment,
          message: 'Payment verified and appointment confirmed.',
        },
      });
    }

    const result = {
      success: false,
      status: verification.status || 'PENDING',
      message: 'Payment has not yet cleared or was cancelled at provider checkout.',
    };
    return res.status(200).json({
      success: result.success,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function getPaymentById(req, res, next) {
  try {
    const paymentId = parseInt(req.params.paymentId, 10);
    const payment = await PaymentModel.findByIdWithDetails(paymentId);
    if (!payment) {
      throw BaseModel.createError('Payment not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && payment.owner_id !== req.user.id) {
      throw BaseModel.createError(
        'Access denied. You do not own this payment record.',
        403,
        'FORBIDDEN_PAYMENT_ACCESS'
      );
    }

    const events = await PaymentModel.findEventsByPaymentId(paymentId);
    return res.status(200).json({
      success: true,
      data: {
        ...payment,
        events,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPaymentsByAppointment(req, res, next) {
  try {
    const appointmentId = parseInt(req.params.appointmentId, 10);
    const appt = await AppointmentModel.findRawById(appointmentId);
    if (!appt) {
      throw BaseModel.createError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (req.user.role === 'OWNER' && appt.owner_id !== req.user.id) {
      throw BaseModel.createError(
        "Access denied. You cannot view payments for another owner's appointment.",
        403,
        'FORBIDDEN_PAYMENT_ACCESS'
      );
    }

    const payments = await PaymentModel.findByAppointmentId(appointmentId);
    return res.status(200).json({
      success: true,
      data: payments,
    });
  } catch (err) {
    next(err);
  }
}

async function handleWebhook(req, res) {
  try {
    const signature = req.headers['stripe-signature'] || req.headers['x-signature'];
    const payload = req.rawBody || req.body;

    let event;
    try {
      event = stripeAdapter.verifyWebhookSignature(payload, signature);
    } catch (err) {
      throw BaseModel.createError(
        `Webhook signature verification failed: ${err.message}`,
        400,
        'INVALID_SIGNATURE'
      );
    }

    const eventId = event.id || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const eventType = event.type || 'payment.success';

    const existingEvent = await PaymentModel.findEventByEventId(eventId);
    if (existingEvent) {
      return res.status(200).json({
        received: true,
        idempotent: true,
        message: 'Event was previously processed.',
      });
    }

    if (eventType === 'checkout.session.completed') {
      const sessionObj = event.data ? event.data.object : event;
      const paymentId =
        (sessionObj.metadata && sessionObj.metadata.paymentId) || sessionObj.client_reference_id;

      if (paymentId) {
        await PaymentModel.processWebhookPaymentCompleted({
          paymentId,
          eventId,
          eventType,
          transactionReference: sessionObj.payment_intent || sessionObj.id,
          rawEvent: event,
        });
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'WEBHOOK_ERROR',
        message: err.message,
      },
    });
  }
}

module.exports = {
  initiatePayment,
  verifyPayment,
  getPaymentById,
  getPaymentsByAppointment,
  handleWebhook,
};
