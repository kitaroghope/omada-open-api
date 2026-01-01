const express = require('express');
const router = express.Router();
const omadaApi = require('../services/omadaApi');

// Get all clients for a site
router.get('/:siteId', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const response = await omadaApi.getSiteClients(siteId);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get all devices for a site
router.get('/:siteId/devices', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const response = await omadaApi.getSiteDevices(siteId);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get specific client by MAC
router.get('/:siteId/client/:mac', async (req, res, next) => {
  try {
    const { siteId, mac } = req.params;
    const response = await omadaApi.getClientDetails(siteId, mac);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
