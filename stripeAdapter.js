const config = require('../config/env');

let stripeClient = null;

if (config.payment.stripeSecretKey && config.payment.stripeSecretKey.startsWith('sk_')) {
  try {
    const Stripe = require('stripe');
    stripeClient = new Stripe(config.payment.stripeSecretKey);
  } catch (err) {
    console.warn('[Payment] Stripe initialization skipped:', err.message);
  }
}

/**
 * Creates a checkout session via Stripe or local sandbox adapter.
 */
async function createCheckoutSession({ paymentId, appointmentId, amount, currency, description, customerEmail, successUrl, cancelUrl }) {
  if (config.payment.provider === 'stripe' && stripeClient) {
    // Real Stripe sandbox / live session
    const session = await stripeClient.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `PetCare Appointment: ${description}`,
            },
            unit_amount: Math.round(parseFloat(amount) * 100), // In cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      customer_email: customerEmail,
      client_reference_id: String(paymentId),
      metadata: {
        appointmentId: String(appointmentId),
        paymentId: String(paymentId),
      },
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}&payment_id=${paymentId}`,
      cancel_url: `${cancelUrl}?payment_id=${paymentId}`,
    });

    return {
      provider: 'stripe',
      sessionId: session.id,
      checkoutUrl: session.url,
      raw: session,
    };
  }

  // Built-in University Sandbox / Mock Provider
  const mockSessionId = `cs_sandbox_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const mockCheckoutUrl = `${config.baseUrl}/checkout.html?payment_id=${paymentId}&session_id=${mockSessionId}&sandbox=1`;

  return {
    provider: 'mock_sandbox',
    sessionId: mockSessionId,
    checkoutUrl: mockCheckoutUrl,
  };
}

/**
 * Verifies transaction with provider.
 */
async function retrievePaymentStatus(sessionId, paymentRecord) {
  if (config.payment.provider === 'stripe' && stripeClient && sessionId.startsWith('cs_live') || sessionId.startsWith('cs_test')) {
    const session = await stripeClient.checkout.sessions.retrieve(sessionId);
    return {
      paid: session.payment_status === 'paid',
      status: session.payment_status === 'paid' ? 'PAID' : (session.status === 'open' ? 'PENDING' : 'CANCELLED'),
      transactionReference: session.payment_intent || session.id,
    };
  }

  // Sandbox simulation: verified on demand
  return {
    paid: true,
    status: 'PAID',
    transactionReference: `ch_sandbox_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
  };
}

/**
 * Verifies webhook signature
 */
function verifyWebhookSignature(payload, signature) {
  if (config.payment.provider === 'stripe' && stripeClient && config.payment.stripeWebhookSecret) {
    return stripeClient.webhooks.constructEvent(payload, signature, config.payment.stripeWebhookSecret);
  }

  // Sandbox mock event verification
  if (signature === 'mock_valid_signature' || !config.payment.stripeWebhookSecret) {
    if (Buffer.isBuffer(payload)) {
      return JSON.parse(payload.toString('utf-8'));
    }
    if (typeof payload === 'string') {
      return JSON.parse(payload);
    }
    return payload;
  }

  throw new Error('Invalid webhook signature');
}

module.exports = {
  createCheckoutSession,
  retrievePaymentStatus,
  verifyWebhookSignature,
};
