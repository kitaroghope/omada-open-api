require('dotenv').config();
const express = require('express');
const router = express.Router();
const omadaApi = require('../services/omadaApi');

// ==================== Test Routes ====================

/**
 * Full OAuth 2.0 Authorization Code flow in one call
 * POST /api/auth/test-full-flow
 * Body: { username, password }
 */
router.post('/test-full-flow', async (req, res, next) => {
  try {
    const { username, password } = req.body;

    console.log('=== Full OAuth Flow Started ===');
    console.log('Timestamp:', new Date().toISOString());

    // Step 1: Login
    console.log('\n--- Step 1: Login ---');
    const loginResult = await omadaApi.login(username, password);

    if (!loginResult.success) {
      console.log('Login failed:', loginResult.error);
      return res.status(401).json({
        success: false,
        step: 'login',
        error: loginResult.error,
        errorCode: loginResult.errorCode
      });
    }
    console.log('Login successful. CSRF Token:', loginResult.data.csrfToken.substring(0, 10) + '...');

    // Step 2: Get Authorization Code
    console.log('\n--- Step 2: Get Auth Code ---');
    const codeResult = await omadaApi.getAuthorizationCode();

    if (!codeResult.success) {
      console.log('Get auth code failed:', codeResult.error);
      return res.status(401).json({
        success: false,
        step: 'get_auth_code',
        error: codeResult.error,
        errorCode: codeResult.errorCode
      });
    }
    console.log('Auth code obtained:', codeResult.data.substring(0, 15) + '...');

    // Step 3: Exchange Code for Access Token
    console.log('\n--- Step 3: Get Access Token ---');
    const tokenResult = await omadaApi.getAccessToken(codeResult.data);

    if (!tokenResult.success) {
      console.log('Get access token failed:', tokenResult.error);
      return res.status(401).json({
        success: false,
        step: 'get_access_token',
        error: tokenResult.error,
        errorCode: tokenResult.errorCode
      });
    }
    console.log('Access token obtained:', tokenResult.data.accessToken.substring(0, 15) + '...');
    console.log('Expires in:', tokenResult.data.expiresIn, 'seconds');

    console.log('\n=== Full OAuth Flow Completed ===');

    res.json({
      success: true,
      message: 'Full OAuth flow completed successfully',
      data: {
        csrfToken: loginResult.data.csrfToken,
        sessionId: loginResult.data.sessionId,
        authorizationCode: codeResult.data,
        accessToken: tokenResult.data.accessToken,
        tokenType: tokenResult.data.tokenType,
        expiresIn: tokenResult.data.expiresIn,
        refreshToken: tokenResult.data.refreshToken
      }
    });
  } catch (error) {
    console.error('OAuth flow error:', error.message);
    next(error);
  }
});

/**
 * Client Credentials flow
 * POST /api/auth/test-client-credentials
 */
router.post('/test-client-credentials', async (req, res, next) => {
  try {
    console.log('=== Client Credentials Flow Started ===');
    console.log('Timestamp:', new Date().toISOString());

    const result = await omadaApi.getAccessTokenClientCredentials();

    if (!result.success) {
      console.log('Client credentials failed:', result.error);
      return res.status(401).json({
        success: false,
        step: 'client_credentials',
        error: result.error,
        errorCode: result.errorCode
      });
    }

    console.log('Access token obtained:', result.data.accessToken.substring(0, 15) + '...');
    console.log('=== Client Credentials Flow Completed ===');

    res.json({
      success: true,
      message: 'Client credentials flow completed',
      data: {
        accessToken: result.data.accessToken,
        tokenType: result.data.tokenType,
        expiresIn: result.data.expiresIn,
        refreshToken: result.data.refreshToken
      }
    });
  } catch (error) {
    console.error('Client credentials error:', error.message);
    next(error);
  }
});

/**
 * Login only (Step 1)
 * POST /api/auth/login
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;

    console.log('=== Login Request ===');
    console.log('Timestamp:', new Date().toISOString());
    console.log('Username:', username);
    console.log('===================');

    const result = await omadaApi.login(username, password);

    if (result.success) {
      res.json({
        success: true,
        message: 'Login successful',
        data: result.data
      });
    } else {
      res.status(401).json({
        success: false,
        error: result.error,
        errorCode: result.errorCode
      });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Step 2: Get authorization code
 * POST /api/auth/authorize/code
 * Headers: { Csrf-Token, Cookie }
 */
router.post('/authorize/code', async (req, res, next) => {
  try {
    // Forward cookies/headers from client
    const csrfToken = req.headers['csrf-token'] || req.headers['x-csrf-token'];
    const cookie = req.headers['cookie'];

    if (csrfToken) omadaApi.csrfToken = csrfToken;
    if (cookie) {
      const match = cookie.match(/TPOMADA_SESSIONID=([^;]+)/);
      if (match) omadaApi.sessionId = match[1];
    }

    const result = await omadaApi.getAuthorizationCode();

    if (result.success) {
      res.json({
        success: true,
        message: 'Authorization code obtained',
        data: { code: result.code }
      });
    } else {
      res.status(401).json({ success: false, error: result.error });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Step 3: Get access token (Authorization Code mode)
 * POST /api/auth/token
 * Query: { grant_type: 'authorization_code', code }
 * Body: { client_id, client_secret }
 */
router.post('/token', async (req, res, next) => {
  try {
    const { grant_type, code, refresh_token } = req.query;
    const { client_id, client_secret } = req.body;

    // Set client credentials
    omadaApi.setCredentials({ clientId: client_id, clientSecret: client_secret });

    let result;

    if (grant_type === 'authorization_code' && code) {
      result = await omadaApi.getAccessToken(code);
    } else if (grant_type === 'refresh_token' && refresh_token) {
      result = await omadaApi.refreshAccessToken(refresh_token);
    } else if (grant_type === 'client_credentials') {
      result = await omadaApi.getAccessTokenClientCredentials();
    } else {
      return res.status(400).json({
        success: false,
        error: 'Invalid grant_type or missing required parameters'
      });
    }

    if (result.success) {
      res.json({
        success: true,
        message: 'Access token obtained',
        data: {
          accessToken: result.accessToken,
          tokenType: 'bearer',
          expiresIn: result.expiresIn,
          refreshToken: result.refreshToken
        }
      });
    } else {
      res.status(401).json({ success: false, error: result.error });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Step 4: Refresh access token
 * POST /api/auth/refresh
 * Query: { refresh_token }
 * Body: { client_id, client_secret }
 */
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token } = req.query;
    const { client_id, client_secret } = req.body;

    omadaApi.setCredentials({ clientId: client_id, clientSecret: client_secret });

    const result = await omadaApi.refreshAccessToken(refresh_token);

    if (result.success) {
      res.json({
        success: true,
        message: 'Token refreshed',
        data: {
          accessToken: result.accessToken,
          tokenType: 'bearer',
          expiresIn: result.expiresIn,
          refreshToken: result.refreshToken
        }
      });
    } else {
      res.status(401).json({ success: false, error: result.error });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Client Credentials Mode - Direct token acquisition
 * POST /api/auth/token/client-credentials
 * Body: { omadacId, client_id, client_secret }
 */
router.post('/token/client-credentials', async (req, res, next) => {
  try {
    const { omadacId, client_id, client_secret } = req.body;

    omadaApi.setCredentials({
      omadacId,
      clientId: client_id,
      clientSecret: client_secret
    });

    const result = await omadaApi.getAccessTokenClientCredentials();

    if (result.success) {
      res.json({
        success: true,
        message: 'Access token obtained',
        data: {
          accessToken: result.accessToken,
          tokenType: 'bearer',
          expiresIn: result.expiresIn,
          refreshToken: result.refreshToken
        }
      });
    } else {
      res.status(401).json({ success: false, error: result.error });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Logout - Clear session
 * POST /api/auth/logout
 */
router.post('/logout', (req, res) => {
  omadaApi.clearAuth();
  res.clearCookie('omada_auth');
  res.json({ success: true, message: 'Logged out' });
});

/**
 * Check auth status
 * GET /api/auth/status
 */
router.get('/status', (req, res) => {
  const authState = omadaApi.getAuthState();
  res.json({
    authenticated: authState.isAuthenticated,
    hasCsrfToken: authState.hasCsrfToken
  });
});

/**
 * Get current auth state (for debugging)
 * GET /api/auth/state
 */
router.get('/state', (req, res) => {
  const state = omadaApi.getAuthState();
  res.json({
    ...state,
    hasAccessToken: !!omadaApi.accessToken,
    hasRefreshToken: !!omadaApi.refreshToken
  });
});

/**
 * Test connection (uses configured credentials from .env)
 * POST /api/auth/test
 */
router.post('/test', async (req, res, next) => {
  try {
    // Use client credentials mode for testing
    const result = await omadaApi.getAccessTokenClientCredentials();

    if (result.success) {
      res.json({
        success: true,
        message: 'Connection successful',
        data: {
          accessToken: result.accessToken.substring(0, 20) + '...',
          expiresIn: result.expiresIn
        }
      });
    } else {
      res.status(401).json({ success: false, error: result.error });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * Test API - Fetch sites
 * GET /api/auth/test/sites
 */
router.get('/test/sites', async (req, res, next) => {
  try {
    if (!omadaApi.accessToken) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated. No access token.'
      });
    }

    console.log('Fetching sites from:', omadaApi.baseUrl);
    console.log('Using omadacId:', omadaApi.omadacId);

    const result = await omadaApi.getSites();

    console.log('Sites response errorCode:', result.errorCode);

    res.json(result);
  } catch (error) {
    console.error('Sites fetch error:', error.message);
    next(error);
  }
});

module.exports = router;
