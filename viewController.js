const path = require('path');

const VIEWS_DIR = path.resolve(__dirname, '../views');

const PAGE_MAP = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/services.html': 'services.html',
  '/veterinarians.html': 'veterinarians.html',
  '/login.html': 'login.html',
  '/register.html': 'register.html',
  '/dashboard.html': 'dashboard.html',
  '/pets.html': 'pets.html',
  '/book.html': 'book.html',
  '/appointments.html': 'appointments.html',
  '/checkout.html': 'checkout.html',
  '/admin.html': 'admin.html',
};

/**
 * Serves the requested HTML View template from src/views/.
 */
function serveView(req, res, next) {
  const viewFile = PAGE_MAP[req.path];
  if (!viewFile) {
    return next();
  }
  return res.sendFile(path.join(VIEWS_DIR, viewFile));
}

module.exports = {
  serveView,
  PAGE_MAP,
};
