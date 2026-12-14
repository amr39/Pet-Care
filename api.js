/**
 * PetCare Frontend API Client & Global Helpers
 */

const API_BASE = '/api/v1';

const api = {
  getToken() {
    return localStorage.getItem('petcare_token');
  },

  getUser() {
    const raw = localStorage.getItem('petcare_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  setSession(user, token) {
    if (token) localStorage.setItem('petcare_token', token);
    if (user) localStorage.setItem('petcare_user', JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem('petcare_token');
    localStorage.removeItem('petcare_user');
  },

  async request(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
    const token = this.getToken();

    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMsg = (data.error && data.error.message) || data.message || `HTTP Error ${response.status}`;
        const err = new Error(errorMsg);
        err.status = response.status;
        err.code = (data.error && data.error.code) || 'REQUEST_FAILED';
        err.details = data.error;
        throw err;
      }

      return data;
    } catch (err) {
      // Handle network or JSON errors
      if (err.status === 401 && !url.includes('/auth/login')) {
        // Token expired or invalid
        this.clearSession();
        if (!window.location.pathname.includes('login.html') && !window.location.pathname.includes('register.html')) {
          showToast('Session expired. Please sign in again.', 'error');
          setTimeout(() => {
            window.location.href = '/login.html';
          }, 1200);
        }
      }
      throw err;
    }
  },

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  patch(endpoint, body) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  put(endpoint, body) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },
};

/**
 * Modern Toast Notifications
 */
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = type === 'success' ? '✓' : (type === 'error' ? '✕' : 'ℹ');
  toast.innerHTML = `<span style="font-weight: bold; font-size: 1.1rem;">${icon}</span> <span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/**
 * Modal Dialog Helpers
 */
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// Global modal background click close
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
    document.body.style.overflow = '';
  }
  if (e.target.dataset.closeModal) {
    closeModal(e.target.dataset.closeModal);
  }
});

/**
 * Currency & Date Formatters
 */
function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
  }).format(amount);
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusBadge(status) {
  const s = (status || '').toUpperCase();
  let cls = 'badge-pending';
  if (s === 'CONFIRMED' || s === 'PAID') cls = 'badge-confirmed';
  if (s === 'COMPLETED') cls = 'badge-completed';
  if (s === 'CANCELLED' || s === 'REJECTED' || s === 'FAILED') cls = 'badge-cancelled';
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${s}</span>`;
}
