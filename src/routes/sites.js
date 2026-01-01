const express = require('express');
const router = express.Router();
const omadaApi = require('../services/omadaApi');

// Get all sites
router.get('/', async (req, res, next) => {
  try {
    const response = await omadaApi.getSites();
    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get site by ID
router.get('/:siteId', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const response = await omadaApi.getSiteById(siteId);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get site health
router.get('/:siteId/health', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const response = await omadaApi.getSiteHealth(siteId);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get site traffic
router.get('/:siteId/traffic', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const response = await omadaApi.getSiteTraffic(siteId);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
