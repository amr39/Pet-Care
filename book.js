/**
 * PetCare Appointment Booking Wizard Logic
 */

let selectedPetId = null;
let selectedService = null;
let selectedVet = null;
let selectedSlot = null;

document.addEventListener('DOMContentLoaded', async () => {
  const user = api.getUser();
  if (!user) {
    showToast('Please sign in to book an appointment.', 'info');
    setTimeout(() => window.location.href = '/login.html', 800);
    return;
  }

  // Set default appointment date to tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const datePicker = document.getElementById('booking-date');
  datePicker.value = tomorrow.toISOString().split('T')[0];
  datePicker.min = new Date().toISOString().split('T')[0];

  datePicker.addEventListener('change', loadAvailabilitySlots);

  // Parse URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const prePetId = urlParams.get('petId');
  const preServiceId = urlParams.get('serviceId');
  const preVetId = urlParams.get('vetId');

  await Promise.all([
    loadPets(prePetId),
    loadServices(preServiceId),
    loadVeterinarians(preVetId),
  ]);

  document.getElementById('booking-form').addEventListener('submit', handleConfirmBooking);
});

async function loadPets(preSelectedId) {
  const grid = document.getElementById('booking-pets-grid');
  try {
    const res = await api.get('/pets');
    const pets = res.data || [];

    if (pets.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 1.5rem; background: var(--primary-50); border: 1px dashed var(--primary); border-radius: var(--radius-md); text-align: center;">
          <div style="font-weight: 700; margin-bottom: 0.35rem;">No pets registered under your account</div>
          <div style="font-size: 0.85rem; color: var(--slate-600); margin-bottom: 1rem;">You need to register at least one companion animal before scheduling an appointment.</div>
          <a href="/pets.html" class="btn btn-primary btn-sm">+ Register Pet Now</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = pets.map(p => `
      <div class="selectable-item pet-choice ${preSelectedId && parseInt(preSelectedId, 10) === p.id ? 'selected' : ''}" data-id="${p.id}" onclick="selectPet(${p.id}, '${escapeHtml(p.name)}')">
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <img src="${escapeHtml(p.image_url || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=150&q=80')}" style="width: 48px; height: 48px; border-radius: var(--radius-sm); object-fit: cover;">
          <div>
            <div style="font-weight: 700; font-size: 0.95rem;">${escapeHtml(p.name)}</div>
            <div style="font-size: 0.8rem; color: var(--slate-500);">${escapeHtml(p.species)} • ${escapeHtml(p.breed || '')}</div>
          </div>
        </div>
      </div>
    `).join('');

    if (preSelectedId) {
      const match = pets.find(p => p.id === parseInt(preSelectedId, 10));
      if (match) selectPet(match.id, match.name);
    } else if (pets.length > 0) {
      selectPet(pets[0].id, pets[0].name);
    }
  } catch (err) {
    grid.innerHTML = `<div style="color: var(--danger);">Error loading pets: ${err.message}</div>`;
  }
}

function selectPet(petId, petName) {
  selectedPetId = petId;
  document.querySelectorAll('.pet-choice').forEach(el => {
    el.classList.toggle('selected', el.dataset.id == petId);
  });
  updateSummary();
}

async function loadServices(preSelectedId) {
  const grid = document.getElementById('booking-services-grid');
  try {
    const res = await api.get('/services');
    const services = res.data || [];

    grid.innerHTML = services.map(s => `
      <div class="selectable-item service-choice ${preSelectedId && parseInt(preSelectedId, 10) === s.id ? 'selected' : ''}" data-id="${s.id}" onclick="selectService(${s.id})">
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.35rem;">
          <div style="font-weight: 700; font-size: 0.95rem;">${escapeHtml(s.name)}</div>
          <span style="font-weight: 800; color: var(--primary); font-size: 0.9rem;">${formatCurrency(s.price, s.currency)}</span>
        </div>
        <div style="font-size: 0.8rem; color: var(--slate-500);">${s.duration_minutes} min consultation</div>
      </div>
    `).join('');

    window._allServices = services;

    if (preSelectedId) {
      selectService(parseInt(preSelectedId, 10));
    } else if (services.length > 0) {
      selectService(services[0].id);
    }
  } catch (err) {
    grid.innerHTML = `<div style="color: var(--danger);">Error loading services: ${err.message}</div>`;
  }
}

function selectService(serviceId) {
  const match = (window._allServices || []).find(s => s.id === serviceId);
  if (!match) return;

  selectedService = match;
  document.querySelectorAll('.service-choice').forEach(el => {
    el.classList.toggle('selected', el.dataset.id == serviceId);
  });
  updateSummary();
}

async function loadVeterinarians(preSelectedId) {
  const grid = document.getElementById('booking-vets-grid');
  try {
    const res = await api.get('/veterinarians');
    const vets = res.data || [];

    grid.innerHTML = vets.map(v => `
      <div class="selectable-item vet-choice ${preSelectedId && parseInt(preSelectedId, 10) === v.id ? 'selected' : ''}" data-id="${v.id}" onclick="selectVet(${v.id})">
        <div style="font-weight: 700; font-size: 0.95rem; margin-bottom: 0.2rem;">${escapeHtml(v.full_name)}</div>
        <div style="font-size: 0.8rem; color: var(--primary); font-weight: 600;">${escapeHtml(v.specialty)}</div>
        <div style="font-size: 0.75rem; color: var(--slate-400); margin-top: 0.3rem;">Fee: ${formatCurrency(v.consultation_fee)}</div>
      </div>
    `).join('');

    window._allVets = vets;

    if (preSelectedId) {
      selectVet(parseInt(preSelectedId, 10));
    } else if (vets.length > 0) {
      selectVet(vets[0].id);
    }
  } catch (err) {
    grid.innerHTML = `<div style="color: var(--danger);">Error loading doctors: ${err.message}</div>`;
  }
}

function selectVet(vetId) {
  const match = (window._allVets || []).find(v => v.id === vetId);
  if (!match) return;

  selectedVet = match;
  document.querySelectorAll('.vet-choice').forEach(el => {
    el.classList.toggle('selected', el.dataset.id == vetId);
  });
  updateSummary();
  loadAvailabilitySlots();
}

async function loadAvailabilitySlots() {
  if (!selectedVet) return;
  const date = document.getElementById('booking-date').value;
  if (!date) return;

  const container = document.getElementById('booking-slots-container');
  container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--slate-500);">Calculating live slot availability...</div>';

  try {
    const res = await api.get(`/veterinarians/${selectedVet.id}/availability?date=${date}`);
    const data = res.data;

    if (!data.isWorkingDay || !data.slots || data.slots.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; color: var(--warning); padding: 1rem;">
          ${escapeHtml(selectedVet.full_name)} has no active working schedule on this day of the week. Please select another date.
        </div>
      `;
      selectedSlot = null;
      updateSummary();
      return;
    }

    container.innerHTML = data.slots.map(s => {
      const isSelected = selectedSlot && selectedSlot.startTime === s.startTime;
      return `
        <div class="slot-pill ${s.available ? '' : 'disabled'} ${isSelected ? 'selected' : ''}" 
             onclick="${s.available ? `selectSlot('${s.startTime}', '${s.endTime}', '${s.timeLabel}')` : ''}"
             title="${s.available ? 'Click to select' : 'Already reserved'}">
          ${s.timeLabel}
        </div>
      `;
    }).join('');

    // Pre-select first available slot if none picked yet
    const firstFree = data.slots.find(s => s.available);
    if (firstFree && !selectedSlot) {
      selectSlot(firstFree.startTime, firstFree.endTime, firstFree.timeLabel);
    }

  } catch (err) {
    container.innerHTML = `<div style="grid-column: 1 / -1; color: var(--danger); text-align: center;">Failed to retrieve slots: ${err.message}</div>`;
  }
}

function selectSlot(startTime, endTime, timeLabel) {
  selectedSlot = { startTime, endTime, timeLabel };
  document.querySelectorAll('.slot-pill').forEach(pill => {
    pill.classList.toggle('selected', pill.innerText.trim() === timeLabel.trim());
  });
  updateSummary();
}

function updateSummary() {
  const summaryText = document.getElementById('summary-text');
  const summaryPrice = document.getElementById('summary-price');
  const submitBtn = document.getElementById('btn-submit-booking');

  if (selectedPetId && selectedService && selectedVet && selectedSlot) {
    summaryText.innerText = `${selectedService.name} with ${selectedVet.full_name} on ${formatDate(selectedSlot.startTime)} at ${selectedSlot.timeLabel}`;
    summaryPrice.innerText = formatCurrency(selectedService.price, selectedService.currency);
    submitBtn.disabled = false;
  } else {
    summaryText.innerText = 'Select your pet, clinical service, doctor & available time slot';
    summaryPrice.innerText = selectedService ? formatCurrency(selectedService.price, selectedService.currency) : '$0.00';
    submitBtn.disabled = true;
  }
}

async function handleConfirmBooking(e) {
  e.preventDefault();
  if (!selectedPetId || !selectedService || !selectedVet || !selectedSlot) {
    showToast('Please complete all 4 booking steps first.', 'error');
    return;
  }

  const notes = document.getElementById('booking-notes').value.trim();
  const submitBtn = document.getElementById('btn-submit-booking');

  try {
    submitBtn.disabled = true;
    submitBtn.innerText = 'Reserving Slot...';

    const res = await api.post('/appointments', {
      petId: selectedPetId,
      serviceId: selectedService.id,
      vetId: selectedVet.id,
      startTime: selectedSlot.startTime,
      notes,
    });

    const appt = res.data;
    showToast('Appointment successfully reserved!', 'success');

    // Prompt for instant payment or view appointments
    if (confirm('Your appointment has been reserved! Would you like to proceed to online payment now to confirm?')) {
      showToast('Redirecting to checkout...', 'info');
      const payRes = await api.post(`/appointments/${appt.id}/payments`, {});
      if (payRes.data.checkoutUrl) {
        window.location.href = payRes.data.checkoutUrl;
        return;
      }
    }

    setTimeout(() => {
      window.location.href = '/appointments.html';
    }, 1000);

  } catch (err) {
    showToast(err.message, 'error');
    submitBtn.disabled = false;
    submitBtn.innerText = 'Reserve Appointment →';
  }
}
