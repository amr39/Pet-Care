/**
 * PetCare Pet Management & Clinical Records Engine
 */

let myPets = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = api.getUser();
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  await loadPets();

  // If URL has ?petId=..., open details directly
  const urlParams = new URLSearchParams(window.location.search);
  const targetPetId = urlParams.get('petId');
  if (targetPetId) {
    openPetDetailsModal(parseInt(targetPetId, 10));
  }

  document.getElementById('pet-form').addEventListener('submit', handleSavePet);
});

async function loadPets() {
  const grid = document.getElementById('pets-grid');
  try {
    const res = await api.get('/pets');
    myPets = res.data || [];
    renderPetsGrid(myPets);
  } catch (err) {
    grid.innerHTML = `<div class="card" style="color: var(--danger); text-align: center; padding: 2rem;">Error: ${escapeHtml(err.message)}</div>`;
  }
}

function renderPetsGrid(pets) {
  const grid = document.getElementById('pets-grid');
  if (pets.length === 0) {
    grid.innerHTML = `
      <div class="card empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">🐾</div>
        <div class="empty-state-title">No pets registered</div>
        <p class="empty-state-desc">Register your dog, cat, or other companion animal to keep all clinical records and appointments organized.</p>
        <button class="btn btn-primary" onclick="openAddPetModal()">+ Add Your Pet Now</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = pets.map(p => `
    <div class="card" style="display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; padding: 0;">
      <div style="position: relative;">
        <img src="${escapeHtml(p.image_url || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80')}" alt="${escapeHtml(p.name)}" style="width: 100%; height: 190px; object-fit: cover;">
        <span class="badge badge-confirmed" style="position: absolute; top: 12px; right: 12px; background: rgba(255, 255, 255, 0.9);">${escapeHtml(p.species)}</span>
      </div>

      <div style="padding: 1.5rem; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.5rem;">
            <h3 style="font-size: 1.35rem;">${escapeHtml(p.name)}</h3>
            <span style="font-size: 0.825rem; color: var(--slate-500); font-weight: 500;">${escapeHtml(p.gender)}</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.875rem; color: var(--slate-600); margin-bottom: 1.5rem;">
            <div><strong>Breed:</strong> ${escapeHtml(p.breed || 'Unknown')}</div>
            <div><strong>Date of Birth:</strong> ${p.date_of_birth ? formatDate(p.date_of_birth) : 'Not specified'}</div>
            <div><strong>Weight:</strong> ${p.weight_kg ? p.weight_kg + ' kg' : 'Not recorded'}</div>
          </div>
        </div>

        <div style="border-top: 1px solid var(--slate-100); padding-top: 1rem; display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button class="btn btn-primary btn-sm" onclick="openPetDetailsModal(${p.id})" style="flex: 1;">📋 Clinical Records</button>
          <button class="btn btn-secondary btn-sm" onclick="openEditPetModal(${p.id})">✏️ Edit</button>
          <button class="btn btn-secondary btn-sm" onclick="handleDeletePet(${p.id}, '${escapeHtml(p.name)}')" title="Delete or deactivate">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function openAddPetModal() {
  document.getElementById('pet-modal-title').innerText = 'Register Companion Pet';
  document.getElementById('edit-pet-id').value = '';
  document.getElementById('pet-form').reset();
  openModal('pet-form-modal');
}

function openEditPetModal(petId) {
  const pet = myPets.find(p => p.id === petId);
  if (!pet) return;

  document.getElementById('pet-modal-title').innerText = `Edit Profile for ${pet.name}`;
  document.getElementById('edit-pet-id').value = pet.id;
  document.getElementById('pet-name').value = pet.name || '';
  document.getElementById('pet-species').value = pet.species || 'Dog';
  document.getElementById('pet-breed').value = pet.breed || '';
  document.getElementById('pet-gender').value = pet.gender || 'UNKNOWN';
  document.getElementById('pet-dob').value = pet.date_of_birth ? pet.date_of_birth.split('T')[0] : '';
  document.getElementById('pet-weight').value = pet.weight_kg || '';
  document.getElementById('pet-image').value = pet.image_url || '';

  openModal('pet-form-modal');
}

async function handleSavePet(e) {
  e.preventDefault();
  const petId = document.getElementById('edit-pet-id').value;
  const petData = {
    name: document.getElementById('pet-name').value.trim(),
    species: document.getElementById('pet-species').value,
    breed: document.getElementById('pet-breed').value.trim(),
    gender: document.getElementById('pet-gender').value,
    dateOfBirth: document.getElementById('pet-dob').value || null,
    weightKg: document.getElementById('pet-weight').value ? parseFloat(document.getElementById('pet-weight').value) : null,
    imageUrl: document.getElementById('pet-image').value.trim() || null,
  };

  const btn = document.getElementById('btn-save-pet');
  try {
    btn.disabled = true;
    btn.innerText = 'Saving...';

    if (petId) {
      await api.patch(`/pets/${petId}`, petData);
      showToast('Pet profile updated successfully!', 'success');
    } else {
      await api.post('/pets', petData);
      showToast('Pet registered successfully!', 'success');
    }

    closeModal('pet-form-modal');
    await loadPets();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerText = 'Save Pet';
  }
}

async function handleDeletePet(petId, petName) {
  if (!confirm(`Are you sure you want to delete or deactivate ${petName}'s profile?`)) {
    return;
  }

  try {
    const res = await api.delete(`/pets/${petId}`);
    showToast(res.data.message || 'Pet profile updated.', 'info');
    await loadPets();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openPetDetailsModal(petId) {
  try {
    const res = await api.get(`/pets/${petId}`);
    const pet = res.data;

    document.getElementById('details-modal-title').innerText = `${pet.name}'s Medical Chart`;
    document.getElementById('btn-book-for-this-pet').href = `/book.html?petId=${pet.id}`;

    // Summary Header
    document.getElementById('details-profile-summary').innerHTML = `
      <img src="${escapeHtml(pet.image_url || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=300&q=80')}" alt="${escapeHtml(pet.name)}" style="width: 80px; height: 80px; border-radius: var(--radius-md); object-fit: cover;">
      <div>
        <h3 style="font-size: 1.4rem; margin-bottom: 0.2rem;">${escapeHtml(pet.name)}</h3>
        <div style="font-size: 0.9rem; color: var(--slate-600);">${escapeHtml(pet.species)} • ${escapeHtml(pet.breed || 'Companion')} • ${escapeHtml(pet.gender)}</div>
        <div style="font-size: 0.85rem; color: var(--slate-400); margin-top: 0.25rem;">Weight: ${pet.weight_kg ? pet.weight_kg + ' kg' : 'Not recorded'} | DOB: ${formatDate(pet.date_of_birth)}</div>
      </div>
    `;

    // 1. Clinical Records
    const medContainer = document.getElementById('details-medical-records');
    if (!pet.medicalRecords || pet.medicalRecords.length === 0) {
      medContainer.innerHTML = '<div style="font-size: 0.875rem; color: var(--slate-500); font-style: italic;">No medical records documented yet.</div>';
    } else {
      medContainer.innerHTML = pet.medicalRecords.map(mr => `
        <div style="background: var(--slate-50); border: 1px solid var(--slate-200); border-radius: var(--radius-md); padding: 1rem; margin-bottom: 0.75rem;">
          <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.35rem;">
            <div style="font-weight: 700; color: var(--slate-900); font-size: 0.95rem;">🩺 ${escapeHtml(mr.diagnosis)}</div>
            <span style="font-size: 0.8rem; color: var(--slate-500);">${formatDate(mr.examination_date)}</span>
          </div>
          <div style="font-size: 0.875rem; color: var(--slate-700); margin-bottom: 0.4rem;"><strong>Treatment:</strong> ${escapeHtml(mr.treatment)}</div>
          ${mr.notes ? `<div style="font-size: 0.825rem; color: var(--slate-500);"><strong>Notes:</strong> ${escapeHtml(mr.notes)}</div>` : ''}
          <div style="font-size: 0.75rem; color: var(--primary); margin-top: 0.4rem;">Attending Vet: ${escapeHtml(mr.vet_name || 'Clinic Staff')}</div>
        </div>
      `).join('');
    }

    // 2. Vaccinations
    const vacContainer = document.getElementById('details-vaccinations');
    if (!pet.vaccinations || pet.vaccinations.length === 0) {
      vacContainer.innerHTML = '<div style="font-size: 0.875rem; color: var(--slate-500); font-style: italic;">No vaccination records found.</div>';
    } else {
      vacContainer.innerHTML = `
        <div class="table-responsive">
          <table class="table" style="font-size: 0.85rem;">
            <thead>
              <tr>
                <th>Vaccine Name</th>
                <th>Administered</th>
                <th>Next Booster Due</th>
                <th>Batch #</th>
              </tr>
            </thead>
            <tbody>
              ${pet.vaccinations.map(v => {
                const isOverdue = v.next_due_date && new Date(v.next_due_date).getTime() < Date.now();
                return `
                  <tr>
                    <td><strong>${escapeHtml(v.vaccine_name)}</strong></td>
                    <td>${formatDate(v.administration_date)}</td>
                    <td>
                      ${v.next_due_date ? `
                        <span class="badge ${isOverdue ? 'badge-cancelled' : 'badge-confirmed'}">
                          ${formatDate(v.next_due_date)} ${isOverdue ? '(Overdue)' : ''}
                        </span>
                      ` : 'N/A'}
                    </td>
                    <td>${escapeHtml(v.batch_number || 'Standard')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // 3. Consultations
    const apptContainer = document.getElementById('details-appointments');
    if (!pet.recentAppointments || pet.recentAppointments.length === 0) {
      apptContainer.innerHTML = '<div style="font-size: 0.875rem; color: var(--slate-500); font-style: italic;">No consultations on file.</div>';
    } else {
      apptContainer.innerHTML = `
        <div class="table-responsive">
          <table class="table" style="font-size: 0.85rem;">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Service</th>
                <th>Veterinarian</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${pet.recentAppointments.map(a => `
                <tr>
                  <td><strong>${escapeHtml(a.appointment_reference)}</strong></td>
                  <td>${escapeHtml(a.service_name)}</td>
                  <td>${escapeHtml(a.vet_name)}</td>
                  <td>${formatDateTime(a.start_time)}</td>
                  <td>${getStatusBadge(a.status)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    openModal('pet-details-modal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}
