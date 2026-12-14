/**
 * PetCare Veterinarians Directory & Live Schedule Controller
 */

let activeVetForModal = null;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await api.get('/veterinarians');
    renderVets(res.data || []);
  } catch (err) {
    document.getElementById('vets-list').innerHTML = `
      <div class="card" style="color: var(--danger); text-align: center; padding: 2rem;">
        Failed to load veterinarians: ${escapeHtml(err.message)}
      </div>
    `;
  }

  document.getElementById('avail-date-picker').addEventListener('change', loadSlotsForSelectedDate);
});

function renderVets(vets) {
  const container = document.getElementById('vets-list');
  if (vets.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">👨‍⚕️</div>
        <div class="empty-state-title">No veterinarians listed yet</div>
      </div>
    `;
    return;
  }

  container.innerHTML = vets.map(v => `
    <div class="card" style="display: flex; flex-direction: column; justify-content: space-between; padding: 2rem;">
      <div>
        <div style="display: flex; align-items: center; gap: 1.25rem; margin-bottom: 1.25rem;">
          <div style="width: 72px; height: 72px; border-radius: 50%; background: linear-gradient(135deg, var(--primary-100), var(--primary-50)); display: flex; align-items: center; justify-content: center; font-size: 2.2rem; border: 2px solid var(--primary-500); flex-shrink: 0;">
            👨‍⚕️
          </div>
          <div>
            <h3 style="font-size: 1.3rem; margin-bottom: 0.2rem;">${escapeHtml(v.full_name)}</h3>
            <span class="badge badge-role-vet">${escapeHtml(v.specialty)}</span>
            <div style="font-size: 0.75rem; color: var(--slate-400); margin-top: 0.35rem;">License: ${escapeHtml(v.license_number || 'Accredited')}</div>
          </div>
        </div>

        <p style="color: var(--slate-600); font-size: 0.925rem; line-height: 1.6; margin-bottom: 1.5rem;">
          ${escapeHtml(v.bio || 'Compassionate veterinary practitioner dedicated to holistic animal health and client education.')}
        </p>
      </div>

      <div style="border-top: 1px solid var(--slate-100); padding-top: 1.25rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <span style="font-size: 0.85rem; color: var(--slate-500);">Consultation Fee:</span>
          <span style="font-size: 1.3rem; font-weight: 800; color: var(--primary);">${formatCurrency(v.consultation_fee)}</span>
        </div>
        <div style="display: flex; gap: 0.75rem;">
          <button class="btn btn-secondary btn-sm" onclick="openAvailabilityModal(${v.id}, '${escapeHtml(v.full_name)}')" style="flex: 1;">Check Schedule</button>
          <a href="/book.html?vetId=${v.id}" class="btn btn-primary btn-sm" style="flex: 1;">Book Visit →</a>
        </div>
      </div>
    </div>
  `).join('');
}

function openAvailabilityModal(vetId, vetName) {
  activeVetForModal = vetId;
  document.getElementById('avail-modal-title').innerText = `Schedule for ${vetName}`;
  document.getElementById('btn-proceed-book').href = `/book.html?vetId=${vetId}`;

  // Default date to tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isoDate = tomorrow.toISOString().split('T')[0];
  const picker = document.getElementById('avail-date-picker');
  picker.value = isoDate;
  picker.min = new Date().toISOString().split('T')[0];

  openModal('availability-modal');
  loadSlotsForSelectedDate();
}

async function loadSlotsForSelectedDate() {
  if (!activeVetForModal) return;
  const date = document.getElementById('avail-date-picker').value;
  const container = document.getElementById('avail-slots-container');

  container.innerHTML = '<div style="text-align: center; padding: 1.5rem;">Calculating live slots...</div>';

  try {
    const res = await api.get(`/veterinarians/${activeVetForModal}/availability?date=${date}`);
    const data = res.data;

    if (!data.isWorkingDay) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 1.5rem;">
          <div style="font-size: 2rem;">🗓️</div>
          <div class="empty-state-title" style="font-size: 1rem;">Off-Duty Day</div>
          <p class="empty-state-desc" style="font-size: 0.85rem;">This doctor is not scheduled for clinic hours on this day of the week. Please select another day.</p>
        </div>
      `;
      return;
    }

    const availableSlots = data.slots.filter(s => s.available);

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
        <div style="font-size: 0.85rem; font-weight: 600; color: var(--slate-600);">Working Hours: ${data.schedule.workingHours}</div>
        <span class="badge badge-confirmed">${availableSlots.length} Slots Available</span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 0.6rem; max-height: 250px; overflow-y: auto; padding: 0.5rem; border: 1px solid var(--slate-200); border-radius: var(--radius-md);">
        ${data.slots.map(s => `
          <div style="padding: 0.5rem; text-align: center; border-radius: var(--radius-sm); font-size: 0.85rem; font-weight: 600; border: 1px solid ${s.available ? 'var(--primary)' : 'var(--slate-200)'}; background: ${s.available ? 'var(--primary-50)' : '#f8fafc'}; color: ${s.available ? 'var(--primary)' : 'var(--slate-400)'};">
            ${s.timeLabel}
            <div style="font-size: 0.7rem; font-weight: 500;">${s.available ? 'Available' : 'Booked'}</div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="color: var(--danger); text-align: center; padding: 1rem;">Error: ${err.message}</div>`;
  }
}
