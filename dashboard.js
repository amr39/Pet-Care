/**
 * PetCare Unified Role Dashboard Engine
 */

document.addEventListener('DOMContentLoaded', async () => {
  const user = api.getUser();
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  // Update header titles & pills
  const welcomeTitle = document.getElementById('welcome-title');
  const welcomeSubtitle = document.getElementById('welcome-subtitle');
  const rolePill = document.getElementById('role-pill');

  welcomeTitle.innerText = `Welcome, ${user.fullName || user.email}`;
  rolePill.innerText = user.role;
  rolePill.className = `badge ${user.role === 'ADMIN' ? 'badge-role-admin' : (user.role === 'VET' ? 'badge-role-vet' : 'badge-role-owner')}`;

  if (user.role === 'OWNER') {
    welcomeSubtitle.innerText = 'Manage your companion animals, clinical appointments, and health histories';
    await renderOwnerDashboard(user);
  } else if (user.role === 'VET') {
    welcomeSubtitle.innerText = 'Clinical practice oversight, patient appointments, and medical record authoring';
    await renderVetDashboard(user);
  } else if (user.role === 'ADMIN') {
    welcomeSubtitle.innerText = 'Hospital-wide KPI monitoring, service oversight, and staff management';
    await renderAdminDashboard();
  }
});

/**
 * 1. OWNER DASHBOARD
 */
async function renderOwnerDashboard(user) {
  const actionsContainer = document.getElementById('quick-actions');
  actionsContainer.innerHTML = `
    <a href="/pets.html" class="btn btn-secondary">🐾 Manage Pets</a>
    <a href="/book.html" class="btn btn-primary">➕ Book Appointment</a>
  `;

  try {
    const [petsRes, apptsRes] = await Promise.all([
      api.get('/pets'),
      api.get('/appointments'),
    ]);

    const pets = petsRes.data || [];
    const appointments = apptsRes.data || [];

    const upcomingAppts = appointments.filter(a => a.status === 'PENDING' || a.status === 'CONFIRMED');
    const completedAppts = appointments.filter(a => a.status === 'COMPLETED');
    const pendingPaymentAppts = appointments.filter(a => a.status === 'PENDING');

    // Stats Grid
    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon">🐕</div>
        <div class="stat-info">
          <div class="stat-value">${pets.length}</div>
          <div class="stat-label">Registered Pets</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">📅</div>
        <div class="stat-info">
          <div class="stat-value">${upcomingAppts.length}</div>
          <div class="stat-label">Upcoming Visits</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">💳</div>
        <div class="stat-info">
          <div class="stat-value">${pendingPaymentAppts.length}</div>
          <div class="stat-label">Pending Payments</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">✅</div>
        <div class="stat-info">
          <div class="stat-value">${completedAppts.length}</div>
          <div class="stat-label">Completed Consultations</div>
        </div>
      </div>
    `;

    // Pending payment alert banner
    if (pendingPaymentAppts.length > 0) {
      const banner = document.getElementById('dashboard-alert-banner');
      banner.style.display = 'block';
      banner.innerHTML = `
        <div style="background-color: var(--warning-bg); border: 1px solid var(--warning); border-radius: var(--radius-lg); padding: 1.25rem 1.5rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: gap; gap: 1rem;">
          <div style="display: flex; align-items: center; gap: 1rem;">
            <div style="font-size: 1.75rem;">⚠️</div>
            <div>
              <div style="font-weight: 700; color: #92400e;">Action Required: Pending Appointment Payment</div>
              <div style="font-size: 0.875rem; color: #b45309;">You have ${pendingPaymentAppts.length} appointment awaiting payment. Pay online now to secure confirmation.</div>
            </div>
          </div>
          <a href="/appointments.html" class="btn btn-primary btn-sm">Review & Pay Now →</a>
        </div>
      `;
    }

    // Main Sections
    const mainContent = document.getElementById('dashboard-content');
    mainContent.innerHTML = `
      <!-- My Pets Section -->
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
          <h2 style="font-size: 1.35rem;">My Pet Profiles</h2>
          <a href="/pets.html" class="btn btn-outline-primary btn-sm">+ Add / Edit Pets</a>
        </div>

        ${pets.length === 0 ? `
          <div class="card empty-state">
            <div class="empty-state-icon">🐾</div>
            <div class="empty-state-title">No pets registered yet</div>
            <p class="empty-state-desc">Add your furry, feathered, or scaly family member to start booking appointments!</p>
            <a href="/pets.html" class="btn btn-primary">Add Your First Pet</a>
          </div>
        ` : `
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.25rem;">
            ${pets.map(p => `
              <div class="card" style="display: flex; gap: 1.25rem; align-items: center; padding: 1.25rem;">
                <img src="${escapeHtml(p.image_url || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80')}" alt="${escapeHtml(p.name)}" style="width: 72px; height: 72px; border-radius: var(--radius-md); object-fit: cover;">
                <div style="flex: 1;">
                  <h3 style="font-size: 1.15rem; margin-bottom: 0.2rem;">${escapeHtml(p.name)}</h3>
                  <div style="font-size: 0.85rem; color: var(--slate-500);">${escapeHtml(p.species)} • ${escapeHtml(p.breed || 'Companion')}</div>
                  <div style="margin-top: 0.5rem;">
                    <a href="/pets.html?petId=${p.id}" style="font-size: 0.85rem; font-weight: 600;">View Medical Record →</a>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <!-- Recent Appointments Section -->
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
          <h2 style="font-size: 1.35rem;">Recent & Upcoming Appointments</h2>
          <a href="/appointments.html" class="btn btn-secondary btn-sm">View Full History</a>
        </div>

        ${appointments.length === 0 ? `
          <div class="card empty-state">
            <div class="empty-state-icon">📅</div>
            <div class="empty-state-title">No appointments booked</div>
            <p class="empty-state-desc">Schedule a clinical exam or vaccination with one of our veterinarians.</p>
            <a href="/book.html" class="btn btn-primary">Book an Appointment Now</a>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Ref #</th>
                  <th>Pet</th>
                  <th>Service</th>
                  <th>Veterinarian</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${appointments.slice(0, 5).map(a => `
                  <tr>
                    <td><strong>${escapeHtml(a.appointment_reference)}</strong></td>
                    <td>${escapeHtml(a.pet_name)} (${escapeHtml(a.pet_species)})</td>
                    <td>${escapeHtml(a.service_name)}</td>
                    <td>${escapeHtml(a.vet_name)}</td>
                    <td>${formatDateTime(a.start_time)}</td>
                    <td>${getStatusBadge(a.status)}</td>
                    <td>
                      ${a.status === 'PENDING' ? `
                        <button class="btn btn-primary btn-sm" onclick="initiatePaymentDirectly(${a.id})">Pay ${formatCurrency(a.service_price_snapshot)}</button>
                      ` : `
                        <a href="/appointments.html?id=${a.id}" class="btn btn-secondary btn-sm">Details</a>
                      `}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * 2. VETERINARIAN DASHBOARD
 */
async function renderVetDashboard(user) {
  document.getElementById('quick-actions').innerHTML = `
    <a href="/appointments.html" class="btn btn-primary">📅 View Schedule</a>
  `;

  try {
    const res = await api.get('/appointments');
    const appointments = res.data || [];

    const todayStr = new Date().toISOString().split('T')[0];
    const todayAppts = appointments.filter(a => a.start_time.startsWith(todayStr));
    const pendingAppts = appointments.filter(a => a.status === 'PENDING');
    const confirmedAppts = appointments.filter(a => a.status === 'CONFIRMED');
    const completedAppts = appointments.filter(a => a.status === 'COMPLETED');

    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon">📋</div>
        <div class="stat-info">
          <div class="stat-value">${todayAppts.length}</div>
          <div class="stat-label">Today's Visits</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">⏳</div>
        <div class="stat-info">
          <div class="stat-value">${pendingAppts.length}</div>
          <div class="stat-label">Pending Confirmation</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">🩺</div>
        <div class="stat-info">
          <div class="stat-value">${confirmedAppts.length}</div>
          <div class="stat-label">Confirmed Upcoming</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">✔️</div>
        <div class="stat-info">
          <div class="stat-value">${completedAppts.length}</div>
          <div class="stat-label">Total Completed</div>
        </div>
      </div>
    `;

    const mainContent = document.getElementById('dashboard-content');
    mainContent.innerHTML = `
      <div>
        <h2 style="font-size: 1.35rem; margin-bottom: 1.25rem;">Assigned Patient Appointments</h2>

        ${appointments.length === 0 ? `
          <div class="card empty-state">
            <div class="empty-state-icon">📋</div>
            <div class="empty-state-title">No appointments assigned currently</div>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Patient Pet</th>
                  <th>Service</th>
                  <th>Pet Owner</th>
                  <th>Status</th>
                  <th>Clinical Actions</th>
                </tr>
              </thead>
              <tbody>
                ${appointments.map(a => `
                  <tr>
                    <td><strong>${formatDateTime(a.start_time)}</strong></td>
                    <td>
                      <strong>${escapeHtml(a.pet_name)}</strong> 
                      <span style="font-size: 0.8rem; color: var(--slate-500);">(${escapeHtml(a.pet_species)})</span>
                    </td>
                    <td>${escapeHtml(a.service_name)}</td>
                    <td>${escapeHtml(a.owner_name)} (${escapeHtml(a.owner_phone || a.owner_email)})</td>
                    <td>${getStatusBadge(a.status)}</td>
                    <td>
                      <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                        ${a.status === 'PENDING' ? `
                          <button class="btn btn-primary btn-sm" onclick="updateApptStatus(${a.id}, 'CONFIRMED')">Confirm</button>
                          <button class="btn btn-secondary btn-sm" onclick="updateApptStatus(${a.id}, 'REJECTED')">Decline</button>
                        ` : ''}
                        ${a.status === 'CONFIRMED' ? `
                          <button class="btn btn-primary btn-sm" onclick="updateApptStatus(${a.id}, 'COMPLETED')">Mark Completed</button>
                          <button class="btn btn-outline-primary btn-sm" onclick="openMedicalRecordModal(${a.pet_id}, ${a.id}, '${escapeHtml(a.pet_name)}')">📝 Add Record</button>
                        ` : ''}
                        ${a.status === 'COMPLETED' ? `
                          <button class="btn btn-outline-primary btn-sm" onclick="openMedicalRecordModal(${a.pet_id}, ${a.id}, '${escapeHtml(a.pet_name)}')">📝 Add Record</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    // Bind medical record form submit
    document.getElementById('add-record-form').onsubmit = handleSaveMedicalRecord;

  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * 3. ADMIN DASHBOARD
 */
async function renderAdminDashboard() {
  document.getElementById('quick-actions').innerHTML = `
    <a href="/admin.html" class="btn btn-primary">🛠️ Open Admin Console</a>
  `;

  try {
    const res = await api.get('/admin/dashboard');
    const stats = res.data;

    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon">👥</div>
        <div class="stat-info">
          <div class="stat-value">${stats.users.total_users || 0}</div>
          <div class="stat-label">Total Registered Users</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">🐾</div>
        <div class="stat-info">
          <div class="stat-value">${stats.totalPets || 0}</div>
          <div class="stat-label">Total Active Pets</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">📅</div>
        <div class="stat-info">
          <div class="stat-value">${stats.appointments.total_appointments || 0}</div>
          <div class="stat-label">Total Appointments</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">💰</div>
        <div class="stat-info">
          <div class="stat-value">${formatCurrency(stats.payments.total_revenue || 0)}</div>
          <div class="stat-label">Verified Revenue</div>
        </div>
      </div>
    `;

    const mainContent = document.getElementById('dashboard-content');
    mainContent.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
        <div>
          <h2 style="font-size: 1.35rem; margin-bottom: 1.25rem;">Recent Platform Appointments</h2>
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Ref #</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${(stats.recentAppointments || []).map(a => `
                  <tr>
                    <td><strong>${escapeHtml(a.appointment_reference)}</strong></td>
                    <td>${escapeHtml(a.pet_name)}</td>
                    <td>${escapeHtml(a.vet_name)}</td>
                    <td>${getStatusBadge(a.status)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 style="font-size: 1.35rem; margin-bottom: 1.25rem;">Recent Financial Transactions</h2>
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Owner</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                ${(stats.recentPayments || []).map(p => `
                  <tr>
                    <td>${escapeHtml(p.owner_name)}</td>
                    <td><strong>${formatCurrency(p.amount, p.currency)}</strong></td>
                    <td>${getStatusBadge(p.status)}</td>
                    <td>${formatDate(p.created_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * Shared Actions
 */
async function initiatePaymentDirectly(appointmentId) {
  try {
    showToast('Initializing secure checkout...', 'info');
    const res = await api.post(`/appointments/${appointmentId}/payments`, {});
    if (res.data.checkoutUrl) {
      window.location.href = res.data.checkoutUrl;
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function updateApptStatus(apptId, newStatus) {
  try {
    await api.patch(`/appointments/${apptId}/status`, { status: newStatus });
    showToast(`Appointment status updated to ${newStatus}.`, 'success');
    setTimeout(() => window.location.reload(), 600);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openMedicalRecordModal(petId, apptId, petName) {
  document.getElementById('record-pet-id').value = petId;
  document.getElementById('record-appt-id').value = apptId;
  document.getElementById('record-exam-date').value = new Date().toISOString().split('T')[0];
  openModal('add-record-modal');
}

async function handleSaveMedicalRecord(e) {
  e.preventDefault();
  const petId = document.getElementById('record-pet-id').value;
  const appointmentId = document.getElementById('record-appt-id').value;
  const examinationDate = document.getElementById('record-exam-date').value;
  const diagnosis = document.getElementById('record-diagnosis').value;
  const treatment = document.getElementById('record-treatment').value;
  const notes = document.getElementById('record-notes').value;

  try {
    await api.post(`/pets/${petId}/medical-records`, {
      appointmentId,
      examinationDate,
      diagnosis,
      treatment,
      notes,
    });
    showToast('Medical record documented successfully.', 'success');
    closeModal('add-record-modal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}
