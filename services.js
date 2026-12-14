/**
 * PetCare Services Catalog Controller
 */

let allServices = [];

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await api.get('/services');
    allServices = res.data || [];
    renderServices(allServices);

    document.getElementById('service-search').addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const filtered = allServices.filter(s =>
        s.name.toLowerCase().includes(q) || (s.description && s.description.toLowerCase().includes(q))
      );
      renderServices(filtered);
    });
  } catch (err) {
    document.getElementById('services-grid').innerHTML = `
      <div class="card" style="color: var(--danger); text-align: center; padding: 2rem;">
        Failed to load services: ${escapeHtml(err.message)}
      </div>
    `;
  }
});

function renderServices(services) {
  const grid = document.getElementById('services-grid');
  if (services.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">🔍</div>
        <div class="empty-state-title">No matching services found</div>
        <p class="empty-state-desc">Try clearing your search term or contact our clinical front desk.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = services.map(s => `
    <div class="card" style="display: flex; flex-direction: column; justify-content: space-between; border-radius: var(--radius-lg);">
      <div>
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
          <h3 style="font-size: 1.3rem; color: var(--slate-900);">${escapeHtml(s.name)}</h3>
          <span class="badge badge-confirmed" style="flex-shrink: 0;">⏱️ ${s.duration_minutes} min</span>
        </div>
        <p style="color: var(--slate-600); font-size: 0.925rem; line-height: 1.6; margin-bottom: 1.75rem;">
          ${escapeHtml(s.description || 'Specialized clinical assessment, diagnostic physical evaluation, and client guidance.')}
        </p>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--slate-100); padding-top: 1.25rem;">
        <div>
          <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--slate-400); font-weight: 700;">Service Fee</div>
          <div style="font-size: 1.5rem; font-weight: 800; color: var(--primary);">${formatCurrency(s.price, s.currency)}</div>
        </div>
        <a href="/book.html?serviceId=${s.id}" class="btn btn-primary">Book Now →</a>
      </div>
    </div>
  `).join('');
}
