/**
 * PetCare Administration Console Engine
 */

let allAdminServices = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = api.getUser();
  if (!user || user.role !== 'ADMIN') {
    showToast('Administrator privileges required.', 'error');
    setTimeout(() => window.location.href = '/login.html', 800);
    return;
  }

  // Tab switching
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.admin-tab-pane').forEach(p => p.style.display = 'none');

      tab.classList.add('active');
      const targetPane = document.getElementById(`tab-content-${tab.dataset.tab}`);
      if (targetPane) targetPane.style.display = 'block';

      if (tab.dataset.tab === 'users') loadUsers();
      if (tab.dataset.tab === 'services') loadServices();
      if (tab.dataset.tab === 'appointments') loadAppointments();
      if (tab.dataset.tab === 'payments') loadPayments();
    });
  });

  await loadKpis();
  await loadUsers();

  document.getElementById('add-service-form').addEventListener('submit', handleSaveService);
  document.getElementById('add-vet-form').addEventListener('submit', handleSaveVet);
});

async function loadKpis() {
  try {
    const res = await api.get('/admin/dashboard');
    const s = res.data;

    document.getElementById('admin-stats-grid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon">👥</div>
        <div class="stat-info">
          <div class="stat-value">${s.users.total_users || 0}</div>
          <div class="stat-label">Total Users (${s.users.total_owners || 0} Owners, ${s.users.total_vets || 0} Vets)</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">🐾</div>
        <div class="stat-info">
          <div class="stat-value">${s.totalPets || 0}</div>
          <div class="stat-label">Active Pets</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">📅</div>
        <div class="stat-info">
          <div class="stat-value">${s.appointments.total_appointments || 0}</div>
          <div class="stat-label">Appointments (${s.appointments.completed_appts || 0} Completed)</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">💳</div>
        <div class="stat-info">
          <div class="stat-value">${formatCurrency(s.payments.total_revenue || 0)}</div>
          <div class="stat-label">Verified Gross Revenue</div>
        </div>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadUsers() {
  const tbody = document.getElementById('admin-users-tbody');
  try {
    const res = await api.get('/admin/users');
    const users = res.data || [];

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>#${u.id}</td>
        <td><strong>${escapeHtml(u.full_name)}</strong></td>
        <td>${escapeHtml(u.email)}</td>
        <td><span class="badge ${u.role === 'ADMIN' ? 'badge-role-admin' : (u.role === 'VET' ? 'badge-role-vet' : 'badge-role-owner')}">${u.role}</span></td>
        <td>${escapeHtml(u.phone || 'N/A')}</td>
        <td>${u.is_active ? '<span class="badge badge-confirmed">Active</span>' : '<span class="badge badge-cancelled">Deactivated</span>'}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="toggleUserStatus(${u.id}, ${!u.is_active})" ${u.role === 'ADMIN' ? 'disabled title="Cannot deactivate administrators"' : ''}>
            ${u.is_active ? 'Deactivate' : 'Activate'}
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}

async function toggleUserStatus(userId, newActiveStatus) {
  try {
    await api.patch(`/admin/users/${userId}/status`, { isActive: newActiveStatus });
    showToast('User status updated successfully.', 'success');
    await loadUsers();
    await loadKpis();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadServices() {
  const tbody = document.getElementById('admin-services-tbody');
  try {
    const res = await api.get('/services?all=true');
    allAdminServices = res.data || [];

    tbody.innerHTML = allAdminServices.map(s => `
      <tr>
        <td>#${s.id}</td>
        <td>
          <strong>${escapeHtml(s.name)}</strong>
          <div style="font-size: 0.8rem; color: var(--slate-500);">${escapeHtml(s.description || '')}</div>
        </td>
        <td>${s.duration_minutes} min</td>
        <td><strong>${formatCurrency(s.price, s.currency)}</strong></td>
        <td>${s.is_active ? '<span class="badge badge-confirmed">Active</span>' : '<span class="badge badge-cancelled">Inactive</span>'}</td>
        <td>
          <div style="display: flex; gap: 0.4rem;">
            <button class="btn btn-secondary btn-sm" onclick="openEditServiceModal(${s.id})">Edit</button>
            <button class="btn btn-secondary btn-sm" onclick="toggleServiceActive(${s.id}, ${!s.is_active})">
              ${s.is_active ? 'Disable' : 'Enable'}
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}

function openAddServiceModal() {
  document.getElementById('service-modal-title').innerText = 'Create Veterinary Service';
  document.getElementById('edit-service-id').value = '';
  document.getElementById('add-service-form').reset();
  openModal('add-service-modal');
}

function openEditServiceModal(serviceId) {
  const s = allAdminServices.find(item => item.id === serviceId);
  if (!s) return;

  document.getElementById('service-modal-title').innerText = `Edit ${s.name}`;
  document.getElementById('edit-service-id').value = s.id;
  document.getElementById('service-name').value = s.name;
  document.getElementById('service-desc').value = s.description || '';
  document.getElementById('service-price').value = s.price;
  document.getElementById('service-duration').value = s.duration_minutes;

  openModal('add-service-modal');
}

async function handleSaveService(e) {
  e.preventDefault();
  const serviceId = document.getElementById('edit-service-id').value;
  const serviceData = {
    name: document.getElementById('service-name').value.trim(),
    description: document.getElementById('service-desc').value.trim(),
    price: parseFloat(document.getElementById('service-price').value),
    durationMinutes: parseInt(document.getElementById('service-duration').value, 10),
  };

  try {
    if (serviceId) {
      await api.patch(`/services/${serviceId}`, serviceData);
      showToast('Service updated successfully.', 'success');
    } else {
      await api.post('/services', serviceData);
      showToast('Service added to catalog.', 'success');
    }
    closeModal('add-service-modal');
    await loadServices();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleServiceActive(serviceId, newActive) {
  try {
    await api.patch(`/services/${serviceId}`, { isActive: newActive });
    showToast('Service status updated.', 'info');
    await loadServices();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openAddVetModal() {
  document.getElementById('add-vet-form').reset();
  openModal('add-vet-modal');
}

async function handleSaveVet(e) {
  e.preventDefault();
  const vetData = {
    fullName: document.getElementById('vet-fullname').value.trim(),
    email: document.getElementById('vet-email').value.trim(),
    password: document.getElementById('vet-pass').value,
    specialty: document.getElementById('vet-specialty').value.trim(),
    consultationFee: parseFloat(document.getElementById('vet-fee').value),
    licenseNumber: document.getElementById('vet-license').value.trim(),
    bio: document.getElementById('vet-bio').value.trim(),
  };

  try {
    await api.post('/admin/veterinarians', vetData);
    showToast('Veterinarian credentialed successfully!', 'success');
    closeModal('add-vet-modal');
    await loadUsers();
    await loadKpis();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadAppointments() {
  const tbody = document.getElementById('admin-appts-tbody');
  try {
    const res = await api.get('/admin/appointments');
    const appts = res.data || [];

    tbody.innerHTML = appts.map(a => `
      <tr>
        <td><strong>${escapeHtml(a.appointment_reference)}</strong></td>
        <td>${escapeHtml(a.pet_name)}</td>
        <td>${escapeHtml(a.owner_name)}</td>
        <td>${escapeHtml(a.vet_name)}</td>
        <td>${formatDateTime(a.start_time)}</td>
        <td>${formatCurrency(a.service_price_snapshot, a.currency)}</td>
        <td>${getStatusBadge(a.status)}</td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}

async function loadPayments() {
  const tbody = document.getElementById('admin-payments-tbody');
  try {
    const res = await api.get('/admin/payments');
    const payments = res.data || [];

    tbody.innerHTML = payments.map(p => `
      <tr>
        <td>#${p.id}</td>
        <td><strong>${escapeHtml(p.appointment_reference)}</strong></td>
        <td>${escapeHtml(p.owner_name)}</td>
        <td><strong style="color: var(--primary);">${formatCurrency(p.amount, p.currency)}</strong></td>
        <td>${escapeHtml(p.provider_name)}</td>
        <td><code style="font-size: 0.8rem;">${escapeHtml(p.transaction_reference || 'Awaiting clearance')}</code></td>
        <td>${getStatusBadge(p.status)}</td>
        <td>${formatDateTime(p.created_at)}</td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}
