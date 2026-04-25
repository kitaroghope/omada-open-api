const axios = require('axios');

class OmadaApiClient {
  constructor() {
    this.baseUrl = process.env.OMADA_BASE_URL;
    this.omadacId = process.env.OMADA_OMADAC_ID;
    this.clientId = process.env.OMADA_CLIENT_ID;
    this.clientSecret = process.env.OMADA_CLIENT_SECRET;
    this.username = process.env.OMADA_USERNAME;
    this.password = process.env.OMADA_PASSWORD;

    // Auth state
    this.csrfToken = null;
    this.sessionId = null;
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpiry = null;
  }

  getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    if (this.accessToken) {
      headers['Authorization'] = `AccessToken=${this.accessToken}`;
    }
    if (this.csrfToken) {
      headers['Csrf-Token'] = this.csrfToken;
    }
    if (this.sessionId) {
      headers['Cookie'] = `TPOMADA_SESSIONID=${this.sessionId}`;
    }

    // Debug: Log exact headers being sent
    console.log('=== Headers being sent ===');
    console.log('Authorization:', headers['Authorization'] || 'NOT SET');
    console.log('Content-Type:', headers['Content-Type']);
    if (headers['Csrf-Token']) console.log('Csrf-Token:', headers['Csrf-Token']);
    if (headers['Cookie']) console.log('Cookie:', headers['Cookie']);
    console.log('============================');

    return headers;
  }

  _createAgent() {
    const https = require('https');
    return new https.Agent({ rejectUnauthorized: false });
  }

  // ==================== Authentication ====================

  /**
   * POST /openapi/authorize/login?client_id={clientId}&omadac_id={omadacId}
   * Body: { username, password }
   */
  async login(username = null, password = null) {
    const user = username || this.username;
    const pass = password || this.password;

    console.log('Attempting login to:', this.baseUrl);
    console.log('Client ID:', this.clientId);
    console.log('Omadac ID:', this.omadacId);

    try {
      const response = await axios.post(
        `${this.baseUrl}/openapi/authorize/login?client_id=${this.clientId}&omadac_id=${this.omadacId}`,
        {
          username: user,
          password: pass
        },
        {
          headers: { 'Content-Type': 'application/json' },
          httpsAgent: this._createAgent(),
          insecureHTTPParser: true
        }
      );

      console.log('Login response errorCode:', response.data.errorCode);

      if (response.data.errorCode === 0) {
        this.csrfToken = response.data.result.csrfToken;
        this.sessionId = response.data.result.sessionId;
        return { success: true, data: response.data.result };
      }
      return { success: false, error: response.data.msg, errorCode: response.data.errorCode };
    } catch (error) {
      console.error('Login error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.msg || error.message);
    }
  }

  /**
   * POST /openapi/authorize/code?client_id={clientId}&response_type=code&omadac_id={omadacId}
   */
  async getAuthorizationCode() {
    try {
      const response = await axios.post(
        `${this.baseUrl}/openapi/authorize/code?client_id=${this.clientId}&response_type=code&omadac_id=${this.omadacId}`,
        {},
        {
          headers: this.getHeaders(),
          httpsAgent: this._createAgent(),
          insecureHTTPParser: true
        }
      );

      console.log('Auth code response errorCode:', response.data.errorCode);

      if (response.data.errorCode === 0) {
        return { success: true, data: response.data.result };
      }
      return { success: false, error: response.data.msg, errorCode: response.data.errorCode };
    } catch (error) {
      console.error('Auth code error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.msg || error.message);
    }
  }

  /**
   * POST /openapi/authorize/token?grant_type=authorization_code&code={code}
   */
  async getAccessToken(authCode) {
    try {
      const response = await axios.post(
        `${this.baseUrl}/openapi/authorize/token?grant_type=authorization_code&code=${authCode}`,
        { client_id: this.clientId, client_secret: this.clientSecret },
        {
          headers: { 'Content-Type': 'application/json' },
          httpsAgent: this._createAgent(),
          insecureHTTPParser: true
        }
      );

      console.log('Token response errorCode:', response.data.errorCode);

      if (response.data.errorCode === 0) {
        this.accessToken = response.data.result.accessToken;
        this.refreshToken = response.data.result.refreshToken;
        this.tokenExpiry = Date.now() + (response.data.result.expiresIn * 1000);
        return { success: true, data: response.data.result };
      }
      return { success: false, error: response.data.msg, errorCode: response.data.errorCode };
    } catch (error) {
      console.error('Token error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.msg || error.message);
    }
  }

  /**
   * POST /openapi/authorize/token?grant_type=client_credentials
   */
  async getAccessTokenClientCredentials() {
    console.log('=== Client Credentials Request ===');
    console.log('Base URL:', this.baseUrl);
    console.log('omadacId:', this.omadacId);
    console.log('clientId:', this.clientId);
    console.log('clientSecret:', this.clientSecret ? '***' : 'MISSING');
    console.log('==================================');

    try {
      const response = await axios.post(
        `${this.baseUrl}/openapi/authorize/token?grant_type=client_credentials`,
        { omadacId: this.omadacId, client_id: this.clientId, client_secret: this.clientSecret },
        {
          headers: { 'Content-Type': 'application/json' },
          httpsAgent: this._createAgent(),
          insecureHTTPParser: true
        }
      );

      console.log('Client creds token response errorCode:', response.data.errorCode);

      if (response.data.errorCode === 0) {
        this.accessToken = response.data.result.accessToken;
        this.refreshToken = response.data.result.refreshToken;
        this.tokenExpiry = Date.now() + (response.data.result.expiresIn * 1000);
        return { success: true, data: response.data.result };
      }
      return { success: false, error: response.data.msg, errorCode: response.data.errorCode };
    } catch (error) {
      console.error('Client creds token error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.msg || error.message);
    }
  }

  /**
   * POST /openapi/authorize/token?grant_type=refresh_token&refresh_token={refreshToken}
   */
  async refreshAccessToken(refreshToken = null) {
    const token = refreshToken || this.refreshToken;
    if (!token) {
      throw new Error('No refresh token available');
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/openapi/authorize/token?grant_type=refresh_token&refresh_token=${token}`,
        { client_id: this.clientId, client_secret: this.clientSecret },
        {
          headers: { 'Content-Type': 'application/json' },
          httpsAgent: this._createAgent(),
          insecureHTTPParser: true
        }
      );

      if (response.data.errorCode === 0) {
        this.accessToken = response.data.result.accessToken;
        this.refreshToken = response.data.result.refreshToken;
        this.tokenExpiry = Date.now() + (response.data.result.expiresIn * 1000);
        return { success: true, data: response.data.result };
      }
      return { success: false, error: response.data.msg, errorCode: response.data.errorCode };
    } catch (error) {
      console.error('Refresh token error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.msg || error.message);
    }
  }

  // ==================== API Requests ====================

  async request(method, endpoint, data = null, params = null) {
    if (!this.accessToken) {
      throw new Error('Not authenticated. No access token.');
    }

    // Construct URL: {baseUrl}/openapi/v1/{omadacId}/{endpoint}
    const url = `${this.baseUrl}/openapi/v1/${this.omadacId}${endpoint}`;

    console.log('=== API Request ===');
    console.log('Full URL:', url);
    console.log('Method:', method);
    console.log('omadacId:', this.omadacId);
    console.log('===================');

    const config = {
      method,
      url,
      headers: this.getHeaders(),
      params,
      httpsAgent: this._createAgent(),
      insecureHTTPParser: true
    };

    if (data) config.data = data;

    const response = await axios(config);
    return response.data;
  }

  async get(endpoint, params = null) {
    return this.request('GET', endpoint, null, params);
  }

  async post(endpoint, data = null) {
    return this.request('POST', endpoint, data);
  }

  async put(endpoint, data = null) {
    return this.request('PUT', endpoint, data);
  }

  async delete(endpoint, data = null) {
    return this.request('DELETE', endpoint, data);
  }

  // ==================== API Endpoints from Docs ====================

  /**
   * GET /openapi/v1/{omadac_id}/sites
   */
  async getSites(params = {}) {
    return this.get('/sites', params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}
   */
  async getSite(siteId) {
    return this.get(`/sites/${siteId}`);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/clients
   */
  async getClients(siteId, params = {}) {
    return this.get(`/sites/${siteId}/clients`, params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/devices
   */
  async getDevices(siteId, params = {}) {
    return this.get(`/sites/${siteId}/devices`, params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/aps
   */
  async getAPs(siteId, params = {}) {
    return this.get(`/sites/${siteId}/aps`, params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/switches
   */
  async getSwitches(siteId, params = {}) {
    return this.get(`/sites/${siteId}/switches`, params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/gateways
   */
  async getGateways(siteId, params = {}) {
    return this.get(`/sites/${siteId}/gateways`, params);
  }

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/clients/{mac}
   */
  async getClientByMac(siteId, mac) {
    return this.get(`/sites/${siteId}/clients/${mac}`);
  }

  // ==================== Hotspot Voucher Groups ====================

  /**
   * GET /openapi/v1/{omadac_id}/sites/{siteId}/hotspot/voucher-groups
   * Get Voucher Group List
   */
  async getVoucherGroups(siteId, params = {}) {
    return this.get(`/sites/${siteId}/hotspot/voucher-groups`, params);
  }

  /**
   * POST /openapi/v1/{omadac_id}/sites/{siteId}/hotspot/voucher-groups
   * Create a new Voucher Group
   */
  async createVoucherGroup(siteId, data) {
    return this.post(`/sites/${siteId}/hotspot/voucher-groups`, data);
  }

  // ==================== State Management ====================

  setCredentials(credentials) {
    if (credentials.clientId) this.clientId = credentials.clientId;
    if (credentials.clientSecret) this.clientSecret = credentials.clientSecret;
    if (credentials.username) this.username = credentials.username;
    if (credentials.password) this.password = credentials.password;
    if (credentials.omadacId) this.omadacId = credentials.omadacId;
  }

  clearAuth() {
    this.csrfToken = null;
    this.sessionId = null;
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpiry = null;
  }

  getAuthState() {
    return {
      isAuthenticated: !!this.accessToken,
      hasCsrfToken: !!this.csrfToken,
      hasAccessToken: !!this.accessToken,
      tokenExpiry: this.tokenExpiry
    };
  }
}

// Singleton instance
const client = new OmadaApiClient();

module.exports = client;
