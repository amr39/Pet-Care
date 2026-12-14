/**
 * PetCare Payment Checkout & Verification Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const paymentId = urlParams.get('payment_id');

  if (!paymentId) {
    document.getElementById('checkout-spinner').style.display = 'none';
    const resDiv = document.getElementById('checkout-result');
    resDiv.style.display = 'block';
    resDiv.innerHTML = `
      <div style="font-size: 3rem; color: var(--danger); margin-bottom: 1rem;">✕</div>
      <h2 style="font-size: 1.5rem; margin-bottom: 0.5rem;">Missing Payment Reference</h2>
      <p style="color: var(--slate-600); margin-bottom: 1.5rem;">No valid transaction ID was supplied in the return parameters.</p>
      <a href="/appointments.html" class="btn btn-primary">Return to Appointments</a>
    `;
    return;
  }

  try {
    // Authoritative server-side verification (AC-14 & AC-15)
    const res = await api.post(`/payments/${paymentId}/verify`, {});
    const data = res.data;

    document.getElementById('checkout-spinner').style.display = 'none';
    const resDiv = document.getElementById('checkout-result');
    resDiv.style.display = 'block';

    if (res.success && data.status === 'PAID') {
      resDiv.innerHTML = `
        <div style="width: 72px; height: 72px; border-radius: 50%; background: var(--success-bg); color: var(--success); font-size: 2.2rem; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.25rem;">
          ✓
        </div>
        <span class="badge badge-paid" style="margin-bottom: 0.5rem;">Payment Verified</span>
        <h2 style="font-size: 1.75rem; margin-bottom: 0.5rem; color: var(--slate-900);">Consultation Confirmed!</h2>
        <p style="color: var(--slate-600); font-size: 0.925rem; margin-bottom: 1.75rem;">
          Your payment has cleared. Your veterinarian has been notified and the slot is securely reserved.
        </p>

        <div style="background: var(--slate-50); border: 1px solid var(--slate-200); border-radius: var(--radius-md); padding: 1.25rem; text-align: left; font-size: 0.9rem; margin-bottom: 2rem;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="color: var(--slate-500);">Amount Paid:</span>
            <strong style="font-size: 1.1rem; color: var(--primary);">${formatCurrency(data.payment.amount, data.payment.currency)}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
            <span style="color: var(--slate-500);">Transaction Ref:</span>
            <span style="font-family: monospace; font-size: 0.85rem;">${escapeHtml(data.payment.transaction_reference || 'N/A')}</span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span style="color: var(--slate-500);">Cleared At:</span>
            <span>${data.payment.paid_at ? formatDateTime(data.payment.paid_at) : 'Just now'}</span>
          </div>
        </div>

        <div style="display: flex; gap: 0.75rem;">
          <button onclick="window.print()" class="btn btn-secondary" style="flex: 1;">🖨️ Print Receipt</button>
          <a href="/dashboard.html" class="btn btn-primary" style="flex: 1;">To Dashboard →</a>
        </div>
      `;
    } else {
      resDiv.innerHTML = `
        <div style="font-size: 3rem; color: var(--warning); margin-bottom: 1rem;">⚠️</div>
        <h2 style="font-size: 1.5rem; margin-bottom: 0.5rem;">Payment Pending Clearance</h2>
        <p style="color: var(--slate-600); margin-bottom: 1.5rem;">
          The payment provider has not confirmed funds clearance yet. If you just authorized a card, please refresh in a moment.
        </p>
        <div style="display: flex; gap: 0.75rem;">
          <button onclick="window.location.reload()" class="btn btn-primary" style="flex: 1;">Refresh Status</button>
          <a href="/appointments.html" class="btn btn-secondary" style="flex: 1;">Appointments</a>
        </div>
      `;
    }
  } catch (err) {
    document.getElementById('checkout-spinner').style.display = 'none';
    const resDiv = document.getElementById('checkout-result');
    resDiv.style.display = 'block';
    resDiv.innerHTML = `
      <div style="font-size: 3rem; color: var(--danger); margin-bottom: 1rem;">✕</div>
      <h2 style="font-size: 1.5rem; margin-bottom: 0.5rem;">Verification Error</h2>
      <p style="color: var(--danger); margin-bottom: 1.5rem;">${escapeHtml(err.message)}</p>
      <a href="/appointments.html" class="btn btn-secondary">Return to Appointments</a>
    `;
  }
});
