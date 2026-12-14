/**
 * PetCare Appointments Management Script
 */

let allAppointments = [];
let activeFilter = 'ALL';

document.addEventListener('DOMContentLoaded', async () => {
  const user = api.getUser();
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  await loadAppointments();

  // Filter tab buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.status;
      renderTable();
    });
  });

  // Check if ?id=... in URL
  const urlParams = new URLSearchParams(window.location.search);
  const targetId = urlParams.get('id');
  if (targetId) {
    openDetailsModal(parseInt(targetId, 10));
  }
});

async function loadAppointments() {
  const tbody = document.getElementById('appointments-tbody');
  try {
    const res = await api.get('/appointments');
    allAppointments = res.data || [];
    renderTable();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="color: var(--danger); text-align: center; padding: 2rem;">Error: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderTable() {
  const tbody = document.getElementById('appointments-tbody');
  const user = api.getUser();

  const filtered = allAppointments.filter(a => {
    if (activeFilter === 'ALL') return true;
    return a.status === activeFilter;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 3rem;">
          <div class="empty-state">
            <div class="empty-state-icon">📅</div>
            <div class="empty-state-title">No appointments in this view</div>
            <p class="empty-state-desc">Try selecting another filter or book a new consultation.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(a => `
    <tr>
      <td><strong>${escapeHtml(a.appointment_reference)}</strong></td>
      <td>
        <div style="font-weight: 700;">${escapeHtml(a.pet_name)}</div>
        <div style="font-size: 0.8rem; color: var(--slate-500);">${escapeHtml(a.pet_species)}</div>
      </td>
      <td>${escapeHtml(a.service_name)}</td>
      <td>${escapeHtml(a.vet_name)}</td>
      <td>${formatDateTime(a.start_time)}</td>
      <td><strong>${formatCurrency(a.service_price_snapshot, a.currency)}</strong></td>
      <td>${getStatusBadge(a.status)}</td>
      <td>
        <div style="display: flex; gap: 0.4rem; align-items: center;">
          <button class="btn btn-secondary btn-sm" onclick="openDetailsModal(${a.id})">Details</button>
          ${a.status === 'PENDING' && user.role === 'OWNER' ? `
            <button class="btn btn-primary btn-sm" onclick="initiatePayment(${a.id})">💳 Pay</button>
          ` : ''}
          ${(a.status === 'PENDING' || a.status === 'CONFIRMED') ? `
            <button class="btn btn-secondary btn-sm" onclick="cancelAppointment(${a.id})" title="Cancel visit" style="color: var(--danger);">✕</button>
          ` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

async function openDetailsModal(appointmentId) {
  try {
    const res = await api.get(`/appointments/${appointmentId}`);
    const a = res.data;

    document.getElementById('modal-appt-ref').innerText = `Appointment ${a.appointment_reference}`;
    document.getElementById('detail-pet').innerText = `${a.pet_name} (${a.pet_species} • ${a.pet_breed || 'Companion'})`;
    document.getElementById('detail-vet').innerText = `${a.vet_name} - ${a.vet_specialty}`;
    document.getElementById('detail-service').innerText = `${a.service_name} (${a.duration_minutes} min)`;
    document.getElementById('detail-time').innerText = formatDateTime(a.start_time);
    document.getElementById('detail-status').innerHTML = getStatusBadge(a.status);
    document.getElementById('detail-price').innerText = formatCurrency(a.service_price_snapshot, a.currency);

    // Audit History Trail
    const histList = document.getElementById('detail-history-list');
    if (!a.history || a.history.length === 0) {
      histList.innerHTML = '<div style="font-size: 0.85rem; color: var(--slate-500);">No history events logged.</div>';
    } else {
      histList.innerHTML = a.history.map(h => `
        <div style="font-size: 0.85rem; padding: 0.5rem 0.75rem; background: #fff; border: 1px solid var(--slate-200); border-radius: var(--radius-sm); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <span style="font-weight: 700; color: var(--slate-800);">${h.previous_status || 'INITIAL'} → ${h.new_status}</span>
            <div style="font-size: 0.75rem; color: var(--slate-500);">${escapeHtml(h.reason || 'Status updated')}</div>
          </div>
          <span style="font-size: 0.75rem; color: var(--slate-400);">${formatDateTime(h.created_at)}</span>
        </div>
      `).join('');
    }

    // Payment Information
    const payInfo = document.getElementById('detail-payment-info');
    if (!a.payments || a.payments.length === 0) {
      payInfo.innerHTML = '<div style="font-size: 0.85rem; color: var(--slate-500);">No payment records initiated yet.</div>';
    } else {
      payInfo.innerHTML = a.payments.map(p => `
        <div style="font-size: 0.85rem; padding: 0.6rem 0.75rem; background: #fff; border: 1px solid var(--slate-200); border-radius: var(--radius-sm); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <span style="font-weight: 700;">${formatCurrency(p.amount, p.currency)}</span> via ${escapeHtml(p.provider_name)}
            <div style="font-size: 0.75rem; color: var(--slate-500);">Tx Ref: ${escapeHtml(p.transaction_reference || 'Awaiting gateway')}</div>
          </div>
          <div>${getStatusBadge(p.status)}</div>
        </div>
      `).join('');
    }

    // Modal action slot
    const slot = document.getElementById('modal-action-slot');
    const user = api.getUser();
    if (a.status === 'PENDING' && user.role === 'OWNER') {
      slot.innerHTML = `<button class="btn btn-primary" onclick="initiatePayment(${a.id})">Pay ${formatCurrency(a.service_price_snapshot)} Now →</button>`;
    } else {
      slot.innerHTML = '';
    }

    openModal('appt-details-modal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function initiatePayment(appointmentId) {
  try {
    showToast('Connecting to payment provider...', 'info');
    const res = await api.post(`/appointments/${appointmentId}/payments`, {});
    if (res.data.checkoutUrl) {
      window.location.href = res.data.checkoutUrl;
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function cancelAppointment(appointmentId) {
  const reason = prompt('Please enter a cancellation reason:');
  if (reason === null) return; // User cancelled prompt

  try {
    await api.post(`/appointments/${appointmentId}/cancel`, { reason });
    showToast('Appointment cancelled successfully.', 'info');
    await loadAppointments();
    closeModal('appt-details-modal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}
