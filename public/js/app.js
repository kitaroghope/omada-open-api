/**
 * Omada Open API Tester - Simplified UI (Client Credentials Mode)
 */
$(document).ready(function() {
  // State
  let authData = null;
  let currentSiteId = null;
  let sites = [];

  // DOM Elements
  const $connectSection = $('#connect-section');
  const $dashboard = $('#dashboard');
  const $connectBtn = $('#btn-connect');
  const $connectError = $('#connect-error');
  const $connectSuccess = $('#connect-success');
  const $authStatus = $('#auth-status');
  const $logoutBtn = $('#logout-btn');
  const $loading = $('#loading');

  // Initialize
  init();

  function init() {
    bindEvents();

    // Check for saved auth
    const savedAuth = localStorage.getItem('omada_auth');
    if (savedAuth) {
      try {
        authData = JSON.parse(savedAuth);
        if (authData.accessToken) {
          showDashboard();
          return;
        }
      } catch (e) {}
    }

    showConnect();
  }

  function bindEvents() {
    // Connect button
    $connectBtn.on('click', connect);

    // Disconnect
    $logoutBtn.on('click', disconnect);

    // Refresh token
    $('#btn-refresh-token').on('click', refreshToken);

    // Reconnect
    $('#btn-reconnect').on('click', function() {
      disconnect();
      connect();
    });

    // API buttons
    $('#btn-get-sites').on('click', loadSites);
    $('#btn-get-clients').on('click', loadClients);
    $('#btn-get-devices').on('click', loadDevices);
    $('#btn-get-vouchers').on('click', loadVouchers);

    // Site selection
    $('#client-site-select, #device-site-select, #voucher-site-select').on('change', function() {
      currentSiteId = $(this).val();
    });

    // Custom request
    $('#send-custom').on('click', sendCustomRequest);

    // Voucher form
    $('#voucher-form').on('submit', createVoucherGroup);

    // Limit number visibility
    $('#voucher-limit-type').on('change', function() {
      const limitType = $(this).val();
      if (limitType === '2') {
        $('#voucher-limit-num').prop('disabled', true);
      } else {
        $('#voucher-limit-num').prop('disabled', false);
      }
    });
  }

  // ==================== Connection ====================

  function connect() {
    hideMessages();
    showLoading();

    $.ajax({
      method: 'POST',
      url: '/api/auth/test-client-credentials',
      contentType: 'application/json'
    })
      .done(function(response) {
        if (response.success) {
          authData = response.data;
          localStorage.setItem('omada_auth', JSON.stringify(authData));
          showSuccess('Connected successfully!');
          updateAuthInfo();
          showDashboard();
          loadSites(); // Auto-load sites
        } else {
          showError(response.error || 'Connection failed');
        }
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Connection failed';
        showError(error + ' (Error code: ' + (xhr.responseJSON?.errorCode || 'N/A') + ')');
      })
      .always(function() {
        hideLoading();
      });
  }

  function disconnect() {
    authData = null;
    localStorage.removeItem('omada_auth');
    showConnect();
  }

  function refreshToken() {
    if (!authData?.refreshToken) {
      showError('No refresh token available');
      return;
    }

    showLoading();

    $.ajax({
      method: 'POST',
      url: '/api/auth/refresh?refresh_token=' + authData.refreshToken,
      contentType: 'application/json',
      data: JSON.stringify({ client_id: '', client_secret: '' })
    })
      .done(function(response) {
        if (response.success) {
          authData.accessToken = response.data.accessToken;
          authData.refreshToken = response.data.refreshToken;
          authData.expiresIn = response.data.expiresIn;
          localStorage.setItem('omada_auth', JSON.stringify(authData));
          updateAuthInfo();
          showSuccess('Token refreshed!');
        } else {
          showError('Refresh failed: ' + response.error);
        }
      })
      .fail(function() {
        showError('Token refresh failed - please reconnect');
        disconnect();
      })
      .always(function() {
        hideLoading();
      });
  }

  // ==================== UI State ====================

  function showConnect() {
    $connectSection.show();
    $dashboard.hide();
    $authStatus.text('Not connected').removeClass('text-success');
    $logoutBtn.hide();
  }

  function showDashboard() {
    $connectSection.hide();
    $dashboard.show();
    $authStatus.text('Connected').addClass('text-success');
    $logoutBtn.show();
    updateAuthInfo();
  }

  function showLoading() {
    $loading.show();
  }

  function hideLoading() {
    $loading.hide();
  }

  function showError(message) {
    $connectError.text(message).show();
    $connectSuccess.hide();
  }

  function showSuccess(message) {
    $connectSuccess.text(message).show();
    $connectError.hide();
    setTimeout(function() {
      $connectSuccess.fadeOut();
    }, 3000);
  }

  function hideMessages() {
    $connectError.hide();
    $connectSuccess.hide();
  }

  function updateAuthInfo() {
    if (!authData) return;

    if (authData.expiresIn) {
      const mins = Math.floor(authData.expiresIn / 60);
      const secs = authData.expiresIn % 60;
      $('#expires-display').text(mins + 'm ' + secs + 's');
    }

    if (authData.accessToken) {
      $('#token-display').text(authData.accessToken.substring(0, 20) + '...');
    }

    if (authData.refreshToken) {
      $('#refresh-display').text(authData.refreshToken.substring(0, 20) + '...');
    }
  }

  // ==================== API Calls ====================

  function loadSites() {
    showLoading();

    $.ajax({
      method: 'GET',
      url: '/api/auth/test/sites',
      contentType: 'application/json'
    })
      .done(function(response) {
        if (response.errorCode !== undefined && response.errorCode !== 0) {
          $('#sites-results').html('<div class="alert alert-danger">Error ' + response.errorCode + ': ' + escapeHtml(response.msg) + '</div>');
          return;
        }

        sites = response.data || [];
        renderSiteSelects(sites);
        $('#sites-results').html(formatJsonResponse(response));
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Unknown error';
        $('#sites-results').html('<div class="alert alert-danger">Failed to load sites: ' + error + '</div>');
      })
      .always(function() {
        hideLoading();
      });
  }

  function loadClients() {
    const siteId = $('#client-site-select').val();
    if (!siteId) {
      $('#clients-results').html('<div class="alert alert-warning">Please select a site</div>');
      return;
    }

    showLoading();

    $.ajax({
      method: 'GET',
      url: '/api/clients/' + siteId,
      contentType: 'application/json'
    })
      .done(function(response) {
        $('#clients-results').html(formatJsonResponse(response));
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Unknown error';
        $('#clients-results').html('<div class="alert alert-danger">Failed to load clients: ' + error + '</div>');
      })
      .always(function() {
        hideLoading();
      });
  }

  function loadDevices() {
    const siteId = $('#device-site-select').val();
    if (!siteId) {
      $('#devices-results').html('<div class="alert alert-warning">Please select a site</div>');
      return;
    }

    showLoading();

    $.ajax({
      method: 'GET',
      url: '/api/clients/' + siteId + '/devices',
      contentType: 'application/json'
    })
      .done(function(response) {
        $('#devices-results').html(formatJsonResponse(response));
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Unknown error';
        $('#devices-results').html('<div class="alert alert-danger">Failed to load devices: ' + error + '</div>');
      })
      .always(function() {
        hideLoading();
      });
  }

  function sendCustomRequest() {
    const method = $('#custom-method').val();
    const endpoint = $('#custom-endpoint').val();
    let body = null;

    const bodyText = $('#custom-body').val().trim();
    if (bodyText) {
      try {
        body = JSON.parse(bodyText);
      } catch (e) {
        $('#custom-results').html('<div class="alert alert-danger">Invalid JSON in body</div>');
        return;
      }
    }

    if (!endpoint) {
      $('#custom-results').html('<div class="alert alert-danger">Please enter an endpoint</div>');
      return;
    }

    showLoading();

    const options = {
      method: method,
      url: '/api' + endpoint,
      contentType: 'application/json',
      success: function(response) {
        $('#custom-results').html(formatJsonResponse(response));
      },
      error: function(xhr) {
        $('#custom-results').html(formatJsonResponse(xhr.responseJSON || { error: 'Request failed' }));
      },
      complete: function() {
        hideLoading();
      }
    };

    if (body) {
      options.data = JSON.stringify(body);
    }

    $.ajax(options);
  }

  function loadVouchers() {
    const siteId = $('#voucher-site-select').val();
    if (!siteId) {
      $('#vouchers-results').html('<div class="alert alert-warning">Please select a site</div>');
      return;
    }

    showLoading();

    $.ajax({
      method: 'GET',
      url: '/api/vouchers/' + siteId + '?page=1&pageSize=10',
      contentType: 'application/json'
    })
      .done(function(response) {
        $('#vouchers-results').html(formatJsonResponse(response));
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Unknown error';
        $('#vouchers-results').html('<div class="alert alert-danger">Failed to load vouchers: ' + error + '</div>');
      })
      .always(function() {
        hideLoading();
      });
  }

  function createVoucherGroup(e) {
    e.preventDefault();

    const siteId = $('#voucher-site-select').val();
    if (!siteId) {
      $('#voucher-create-results').html('<div class="alert alert-warning">Please select a site</div>');
      return;
    }

    const limitType = parseInt($('#voucher-limit-type').val());
    const codeForm = JSON.parse($('#voucher-code-form').val());

    const voucherData = {
      name: $('#voucher-name').val(),
      amount: parseInt($('#voucher-amount').val()),
      codeLength: parseInt($('#voucher-code-length').val()),
      codeForm: codeForm,
      limitType: limitType,
      limitNum: limitType === 2 ? null : parseInt($('#voucher-limit-num').val()),
      durationType: parseInt($('#voucher-duration-type').val()),
      duration: parseInt($('#voucher-duration').val()),
      timingType: parseInt($('#voucher-timing-type').val()),
      applyToAllPortals: $('#voucher-apply-all').is(':checked'),
      description: $('#voucher-description').val()
    };

    // Optional fields
    const currency = $('#voucher-currency').val().trim();
    if (currency) voucherData.currency = currency;

    const price = parseInt($('#voucher-price').val());
    if (price > 0) voucherData.unitPrice = price;

    showLoading();

    $.ajax({
      method: 'POST',
      url: '/api/vouchers/' + siteId,
      contentType: 'application/json',
      data: JSON.stringify(voucherData)
    })
      .done(function(response) {
        $('#voucher-create-results').html('<div class="alert alert-success">Voucher group created successfully!</div>');
        // Reset form
        $('#voucher-form')[0].reset();
        $('#voucher-limit-num').prop('disabled', false);
        // Reload voucher list
        loadVouchers();
      })
      .fail(function(xhr) {
        const error = xhr.responseJSON?.error || xhr.responseJSON?.msg || 'Unknown error';
        $('#voucher-create-results').html('<div class="alert alert-danger">Failed to create voucher group: ' + error + '</div>');
      })
      .always(function() {
        hideLoading();
      });
  }

  // ==================== Helpers ====================

  function renderSiteSelects(sites) {
    const options = '<option value="">Choose a site...</option>' +
      sites.map(s => '<option value="' + s.siteId + '">' + s.name + '</option>').join('');

    $('#client-site-select').html(options);
    $('#device-site-select').html(options);
    $('#voucher-site-select').html(options);
  }

  function formatJsonResponse(response) {
    if (!response) return '<p class="text-muted">No data</p>';

    if (response.errorCode !== undefined) {
      if (response.errorCode !== 0) {
        return '<div class="alert alert-danger">Error ' + response.errorCode + ': ' + escapeHtml(response.msg) + '</div>';
      }
      return '<pre><code>' + escapeHtml(JSON.stringify(response.result || response.data, null, 2)) + '</code></pre>';
    }

    const json = typeof response === 'string' ? response : JSON.stringify(response, null, 2);
    return '<pre><code>' + escapeHtml(json) + '</code></pre>';
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
});
