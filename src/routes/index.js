const express = require('express');
const router = express.Router();
const authRoutes = require('./auth');
const sitesRoutes = require('./sites');
const clientsRoutes = require('./clients');
const vouchersRoutes = require('./vouchers');

router.use('/auth', authRoutes);
router.use('/sites', sitesRoutes);
router.use('/clients', clientsRoutes);
router.use('/vouchers', vouchersRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
