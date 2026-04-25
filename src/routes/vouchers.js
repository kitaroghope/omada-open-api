const express = require('express');
const router = express.Router();
const omadaApi = require('../services/omadaApi');

/**
 * GET /api/vouchers/:siteId
 * Get Voucher Group List
 */
router.get('/:siteId', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const { page, pageSize, searchKey } = req.query;

    const params = {
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 10
    };

    if (searchKey) params.searchKey = searchKey;

    const response = await omadaApi.getVoucherGroups(siteId, params);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/vouchers/:siteId
 * Create a new Voucher Group
 */
router.post('/:siteId', async (req, res, next) => {
  try {
    const { siteId } = req.params;
    const voucherData = req.body;

    const response = await omadaApi.createVoucherGroup(siteId, voucherData);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
