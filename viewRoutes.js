const express = require('express');
const router = express.Router();
const viewController = require('../controllers/viewController');

Object.keys(viewController.PAGE_MAP).forEach((routePath) => {
  router.get(routePath, viewController.serveView);
});

module.exports = router;
