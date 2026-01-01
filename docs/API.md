# Omada Open API Tester - Documentation

## Overview

This tool provides a web interface for testing the Omada Controller Open API using OAuth 2.0 authentication. All API calls are proxied through a backend server to avoid CORS issues.

## OAuth 2.0 Authentication Flows

### 1. Authorization Code Mode (Full OAuth 2.0)

This flow requires user login and consists of 3 steps:

1. **Login** - Authenticate with username/password
   ```
   POST /api/auth/login
   Body: { username, password, clientId, omadacId }
   ```

2. **Get Authorization Code** - Obtain authorization code using CSRF token and session
   ```
   POST /api/auth/authorize/code
   Headers: { Csrf-Token, Cookie }
   ```

3. **Exchange Code for Access Token** - Get access token using authorization code
   ```
   POST /api/auth/token?grant_type=authorization_code&code={code}
   Body: { client_id, client_secret }
   ```

### 2. Client Credentials Mode (Simplified)

Directly obtain access token using application credentials:

```
POST /api/auth/token/client-credentials
Body: { omadacId, client_id, client_secret }
```

### 3. Token Refresh

When access token expires (default: 2 hours), refresh using refresh token:

```
POST /api/auth/refresh?refresh_token={refreshToken}
Body: { client_id, client_secret }
```

## Backend API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login with username/password |
| POST | `/api/auth/authorize/code` | Get authorization code |
| POST | `/api/auth/token` | Get/refresh access token |
| POST | `/api/auth/token/client-credentials` | Get token (client credentials) |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Logout and clear session |
| GET | `/api/auth/status` | Check authentication status |

### Sites API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/sites` | Get all sites |
| GET | `/api/sites/:siteId` | Get site details |
| GET | `/api/sites/:siteId/health` | Get site health |
| GET | `/api/sites/:siteId/traffic` | Get site traffic |

### Clients API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/clients/:siteId` | Get all clients for a site |
| GET | `/api/clients/:siteId/:mac` | Get specific client by MAC |

### Devices API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/devices/:siteId` | Get all devices for a site |
| GET | `/api/devices/:siteId/aps` | Get APs for a site |
| GET | `/api/devices/:siteId/switches` | Get switches for a site |
| GET | `/api/devices/:siteId/gateways` | Get gateways for a site |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Check API health |

## Omada API Endpoints Reference

The actual Omada Controller API uses these endpoints:

```
Base URL: https://{controller-ip}:8043/openapi

Authentication:
- POST /openapi/authorize/login?client_id={clientId}&omadac_id={omadacId}
- POST /openapi/authorize/code?client_id={clientId}&response_type=code&omadac_id={omadacId}
- POST /openapi/authorize/token?grant_type=authorization_code&code={code}
- POST /openapi/authorize/token?grant_type=client_credentials
- POST /openapi/authorize/token?grant_type=refresh_token&refresh_token={token}

API Calls:
- GET /openapi/v2/{omadac_id}/sites
- GET /openapi/v2/{omadac_id}/sites/{siteId}/clients
- GET /openapi/v2/{omadac_id}/sites/{siteId}/devices
```

## Setup

### 1. Create an Application

1. Go to **Settings > Platform Integration** in your Omada controller (MSP or Global view)
2. Create a new application:
   - **Authorization Code Mode**: Set Application name and Redirect URL
   - **Client Credentials Mode**: Set Application name and permissions
3. Note the **Client ID** and **Client Secret** generated

### 2. Configure Backend

Edit `backend/.env` with your Omada Controller credentials:

```env
OMADA_BASE_URL=https://your-omada-controller-ip:8043
OMADA_OMADAC_ID=your-controller-or-org-id
OMADA_CLIENT_ID=your-client-id
OMADA_CLIENT_SECRET=your-client-secret
OMADA_USERNAME=your-username
OMADA_PASSWORD=your-password
PORT=3000
```

### 3. Install and Start

```bash
cd backend
npm install
npm start
```

### 4. Access the UI

Open `http://localhost:3000` in your browser.

## Usage

### Using Authorization Code Mode

1. Select "Authorization Code" authentication mode
2. Enter your Controller URL, omadac_id, client_id, client_secret
3. Enter your username and password
4. Click "Authenticate"
5. The tool will automatically:
   - Login with username/password
   - Get authorization code
   - Exchange code for access token
6. Use the dashboard to test API endpoints

### Using Client Credentials Mode

1. Select "Client Credentials" authentication mode
2. Enter your Controller URL, omadac_id, client_id, client_secret
3. Username/password fields are hidden (not needed)
4. Click "Authenticate" for direct token acquisition

### Custom API Requests

Use the "Custom Request" tab to test any API endpoint:
1. Select HTTP method (GET, POST, PUT, DELETE)
2. Enter endpoint path (e.g., `/sites`, `/sites/{siteId}/clients`)
3. Optionally add JSON request body
4. Click "Send Request"

## Error Codes

| Code | Description |
|------|-------------|
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

### Omada API Error Codes

| Code | Description |
|------|-------------|
| -1005 | Operation forbidden |
| -1505 | No permission for this site |
| -44108 | CSRF token invalid |
| -44112 | Access token expired |
| -44114 | Refresh token expired |
| -44116 | Authorization failed |

## Architecture

```
Browser (UI)
    |
    v
Express Backend (/api/*)
    |
    v
Omada Controller Open API (https://controller:8043/openapi/*)
```

All requests from the browser go to the Express backend, which:
1. Handles OAuth 2.0 authentication flow
2. Proxies requests to Omada Controller
3. Avoids CORS issues (server-side requests)
4. Manages token refresh automatically

## Dependencies

### Backend
- express - Web framework
- axios - HTTP client
- cors - CORS support
- cookie-parser - Cookie handling
- dotenv - Environment variables

### Frontend
- jQuery 3.7.1 - DOM manipulation
- Bootstrap 5.3 - UI components

## Troubleshooting

### Connection Refused
- Verify Omada Controller is running
- Check URL and port in `.env`
- Ensure controller is accessible from server

### 401 Unauthorized
- Verify client_id and client_secret are correct
- Check that application is created in Omada
- For Authorization Code mode, verify username/password

### CORS Errors
- Always use `/api/*` endpoints, not direct Omada API
- Frontend should not call Omada Controller directly

### Token Expired
- Tokens automatically refresh when expired
- If refresh fails, re-authenticate manually
