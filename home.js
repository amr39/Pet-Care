/**
 * PetCare Public Homepage Showcase Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Load featured services preview
  try {
    const res = await api.get('/services');
    const grid = document.getElementById('services-preview-grid');
    if (res.data && res.data.length > 0) {
      grid.innerHTML = res.data.slice(0, 3).map(s => `
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
              <h3 style="font-size: 1.25rem;">${escapeHtml(s.name)}</h3>
              <span class="badge badge-confirmed">${s.duration_minutes} min</span>
            </div>
            <p style="color: var(--slate-600); font-size: 0.9rem; margin-bottom: 1.5rem;">${escapeHtml(s.description || 'Clinical consultation and preventive procedure.')}</p>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--slate-100); padding-top: 1rem;">
            <div style="font-size: 1.4rem; font-weight: 800; color: var(--primary);">${formatCurrency(s.price, s.currency)}</div>
            <a href="/book.html?serviceId=${s.id}" class="btn btn-primary btn-sm">Book This</a>
          </div>
        </div>
      `).join('');
    }
  } catch (e) {
    console.error(e);
  }

  // Load veterinarians preview
  try {
    const res = await api.get('/veterinarians');
    const grid = document.getElementById('vets-preview-grid');
    if (res.data && res.data.length > 0) {
      grid.innerHTML = res.data.slice(0, 2).map(v => `
        <div class="card" style="display: flex; gap: 1.5rem; align-items: center;">
          <div style="width: 80px; height: 80px; border-radius: 50%; background: var(--primary-50); display: flex; align-items: center; justify-content: center; font-size: 2.5rem; flex-shrink: 0;">
            👨‍⚕️
          </div>
          <div>
            <h3 style="font-size: 1.2rem; margin-bottom: 0.25rem;">${escapeHtml(v.full_name)}</h3>
            <div style="color: var(--primary); font-weight: 600; font-size: 0.875rem; margin-bottom: 0.5rem;">${escapeHtml(v.specialty)}</div>
            <p style="color: var(--slate-600); font-size: 0.85rem; margin-bottom: 1rem;">${escapeHtml(v.bio || '')}</p>
            <div style="display: flex; gap: 0.75rem; align-items: center;">
              <a href="/book.html?vetId=${v.id}" class="btn btn-primary btn-sm">Book Appointment</a>
              <span style="font-size: 0.85rem; color: var(--slate-500);">Fee: <strong>${formatCurrency(v.consultation_fee)}</strong></span>
            </div>
          </div>
        </div>
      `).join('');
    }
  } catch (e) {
    console.error(e);
  }
});
