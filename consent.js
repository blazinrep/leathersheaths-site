/* LeatherSheaths.net — Google Consent Mode v2 & Certified CMP (Funding Choices) Coordination
 * Runs synchronously in <head> BEFORE adsbygoogle.js and gtag/js.
 * - Sets Consent Mode v2 defaults ('denied' with wait_for_update: 500) so Google's certified
 *   AdSense Privacy & Messaging CMP can signal EEA/UK/CH/US-state choices via TCF/Consent Mode.
 * - Provides independent Analytics (analytics_storage) and Advertising (ad_storage, ad_user_data,
 *   ad_personalization) controls plus immediate consent withdrawal & cookie cleanup.
 */
(function () {
  var STORAGE_KEY = 'ls_consent_v1';

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }

  function readSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (typeof parsed.analytics === 'boolean' && typeof parsed.advertising === 'boolean') {
        return parsed;
      }
    } catch (e) {}
    return null;
  }

  function writeSaved(analytics, advertising) {
    var payload = {
      analytics: Boolean(analytics),
      advertising: Boolean(advertising),
      updatedAt: new Date().toISOString()
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
    return payload;
  }

  function clearAnalyticsCookies() {
    try {
      var cookies = document.cookie ? document.cookie.split(';') : [];
      var host = location.hostname;
      var parts = host.split('.');
      var domains = [''];
      for (var i = 0; i < parts.length - 1; i++) {
        domains.push('.' + parts.slice(i).join('.'));
        domains.push(parts.slice(i).join('.'));
      }
      cookies.forEach(function (c) {
        var name = c.split('=')[0].trim();
        if (/^(_ga|_gid|_gat)/.test(name)) {
          domains.forEach(function (d) {
            var domAttr = d ? '; domain=' + d : '';
            document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + domAttr + '; SameSite=Lax';
          });
        }
      });
    } catch (e) {}
  }

  function toSignals(analytics, advertising) {
    return {
      analytics_storage: analytics ? 'granted' : 'denied',
      ad_storage: advertising ? 'granted' : 'denied',
      ad_user_data: advertising ? 'granted' : 'denied',
      ad_personalization: advertising ? 'granted' : 'denied'
    };
  }

  var saved = readSaved();
  var currentState = {
    analytics: saved ? saved.analytics : false,
    advertising: saved ? saved.advertising : false,
    source: saved ? 'saved' : 'default'
  };

  // Establish Google Consent Mode v2 default BEFORE gtag/js or adsbygoogle.js loads
  var defaults = toSignals(currentState.analytics, currentState.advertising);
  defaults.wait_for_update = 500;
  window.gtag('consent', 'default', defaults);
  window.gtag('set', 'ads_data_redaction', !currentState.advertising);

  function applyConsent(analytics, advertising, source) {
    currentState = {
      analytics: Boolean(analytics),
      advertising: Boolean(advertising),
      source: source || 'user'
    };
    writeSaved(currentState.analytics, currentState.advertising);
    window.gtag('consent', 'update', toSignals(currentState.analytics, currentState.advertising));
    window.gtag('set', 'ads_data_redaction', !currentState.advertising);
    if (!currentState.analytics) {
      clearAnalyticsCookies();
    }
    return currentState;
  }

  function hasGoogleCMP() {
    return Boolean(window.googlefc && typeof window.googlefc.showRevocationMessage === 'function');
  }

  function openGoogleCMP() {
    window.googlefc = window.googlefc || {};
    window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
    if (typeof window.googlefc.showRevocationMessage === 'function') {
      window.googlefc.callbackQueue.push(window.googlefc.showRevocationMessage);
      return true;
    }
    return false;
  }

  function injectModal() {
    if (document.getElementById('ls-consent-backdrop')) return;

    var style = document.createElement('style');
    style.textContent =
      '#ls-consent-backdrop{display:none;position:fixed;inset:0;background:rgba(26,22,19,0.58);z-index:9999;align-items:center;justify-content:center;padding:16px;}' +
      '#ls-consent-backdrop.open{display:flex;}' +
      '#ls-consent-modal{background:#fcfbfa;color:#1a1613;border:1px solid #e3dac9;border-left:6px solid #5c3a21;border-radius:6px;max-width:540px;width:100%;padding:24px;box-shadow:0 12px 32px rgba(0,0,0,0.25);max-height:90vh;overflow-y:auto;}' +
      '#ls-consent-modal h2{margin:0 0 8px;font-size:1.25rem;color:#5c3a21 !important;}' +
      '#ls-consent-modal p{font-size:0.88rem;line-height:1.5;color:#3d332b;margin:0 0 14px;}' +
      '.ls-consent-opt{border:1px solid #e3dac9;background:#ffffff;border-radius:4px;padding:12px 14px;margin-bottom:10px;}' +
      '.ls-consent-opt label{display:flex;align-items:flex-start;gap:10px;margin:0;cursor:pointer;font-size:0.9rem;color:#1a1613;}' +
      '.ls-consent-opt input[type="checkbox"]{margin-top:3px;flex-shrink:0;width:18px;height:18px;accent-color:#5c3a21;}' +
      '.ls-consent-opt small{display:block;color:#5a5045;font-size:0.78rem;margin-top:3px;line-height:1.4;}' +
      '.ls-consent-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;}' +
      '.ls-consent-actions button{margin:0;padding:8px 14px;font-size:0.84rem;font-weight:600;border-radius:4px;cursor:pointer;width:auto;}' +
      '#ls-btn-save{background:#5c3a21;color:#ffffff;border:1px solid #5c3a21;}' +
      '#ls-btn-save:hover{background:#422817;}' +
      '#ls-btn-reject{background:#f4eee1;color:#5c3a21;border:1px solid #5c3a21;}' +
      '#ls-btn-reject:hover{background:#e8dec8;}' +
      '#ls-btn-accept{background:#ffffff;color:#1a1613;border:1px solid #c9bca7;}' +
      '#ls-btn-accept:hover{background:#f4eee1;}' +
      '#ls-btn-cmp{background:transparent;color:#5c3a21;border:none;text-decoration:underline;padding:6px 0;font-size:0.82rem;cursor:pointer;width:auto;margin-top:10px;}' +
      '#ls-consent-status{font-size:0.82rem;color:#5c3a21;background:#f4eee1;border:1px solid #e3dac9;padding:8px 12px;border-radius:4px;margin-top:12px;display:none;}' +
      '#ls-consent-close{float:right;background:transparent;border:none;color:#5a5045;font-size:1.2rem;line-height:1;padding:2px 6px;cursor:pointer;width:auto;margin:0;}';
    document.head.appendChild(style);

    var backdrop = document.createElement('div');
    backdrop.id = 'ls-consent-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'ls-consent-title');
    backdrop.innerHTML =
      '<div id="ls-consent-modal">' +
        '<button type="button" id="ls-consent-close" aria-label="Close privacy settings">&times;</button>' +
        '<h2 id="ls-consent-title">Privacy &amp; Cookie Settings</h2>' +
        '<p>Manage your analytics and advertising consent separately for Leathersheaths.net. You can change or withdraw your consent at any time. See our <a href="/privacy">Privacy Policy</a> for full details.</p>' +
        '<div class="ls-consent-opt">' +
          '<label><input type="checkbox" id="ls-toggle-analytics"><span><strong>Analytics cookies (Google Analytics 4)</strong>' +
          '<small>Allows anonymous readership and traffic measurement (<code>analytics_storage</code>). Independent of advertising.</small></span></label>' +
        '</div>' +
        '<div class="ls-consent-opt">' +
          '<label><input type="checkbox" id="ls-toggle-ads"><span><strong>Advertising cookies &amp; personalization (Google AdSense)</strong>' +
          '<small>Controls advertising storage, user data, and ad personalization signals (<code>ad_storage</code>, <code>ad_user_data</code>, <code>ad_personalization</code>). Independent of analytics.</small></span></label>' +
        '</div>' +
        '<div class="ls-consent-actions">' +
          '<button type="button" id="ls-btn-save">Save Preferences</button>' +
          '<button type="button" id="ls-btn-reject">Withdraw / Reject All</button>' +
          '<button type="button" id="ls-btn-accept">Accept All</button>' +
        '</div>' +
        '<div id="ls-cmp-wrap" style="margin-top:8px;">' +
          '<button type="button" id="ls-btn-cmp">Open Google AdSense / IAB TCF Consent Choices</button>' +
        '</div>' +
        '<div id="ls-consent-status" role="status" aria-live="polite"></div>' +
      '</div>';

    document.body.appendChild(backdrop);

    function syncCheckboxes() {
      document.getElementById('ls-toggle-analytics').checked = currentState.analytics;
      document.getElementById('ls-toggle-ads').checked = currentState.advertising;
    }

    function showStatus(msg) {
      var el = document.getElementById('ls-consent-status');
      el.textContent = msg;
      el.style.display = 'block';
    }

    function closeModal() {
      backdrop.classList.remove('open');
    }

    document.getElementById('ls-consent-close').addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
    });

    document.getElementById('ls-btn-save').addEventListener('click', function () {
      var a = document.getElementById('ls-toggle-analytics').checked;
      var ad = document.getElementById('ls-toggle-ads').checked;
      applyConsent(a, ad, 'user');
      showStatus('Preferences saved: Analytics ' + (a ? 'Granted' : 'Denied') + ' · Advertising ' + (ad ? 'Granted' : 'Denied') + '.');
    });

    document.getElementById('ls-btn-reject').addEventListener('click', function () {
      applyConsent(false, false, 'withdrawn');
      syncCheckboxes();
      showStatus('Consent withdrawn: Analytics Denied · Advertising Denied. Non-essential analytics cookies cleared.');
    });

    document.getElementById('ls-btn-accept').addEventListener('click', function () {
      applyConsent(true, true, 'user');
      syncCheckboxes();
      showStatus('Preferences saved: Analytics Granted · Advertising Granted.');
    });

    document.getElementById('ls-btn-cmp').addEventListener('click', function () {
      if (openGoogleCMP()) {
        closeModal();
      } else {
        showStatus('Google\'s regional EEA/UK/Switzerland TCF message is not active in your current region or browser session. Your separate Analytics and Advertising settings above remain in full effect.');
      }
    });

    syncCheckboxes();
  }

  function openModal() {
    injectModal();
    document.getElementById('ls-toggle-analytics').checked = currentState.analytics;
    document.getElementById('ls-toggle-ads').checked = currentState.advertising;
    var status = document.getElementById('ls-consent-status');
    if (status) status.style.display = 'none';
    document.getElementById('ls-consent-backdrop').classList.add('open');
  }

  function bindTriggers() {
    document.querySelectorAll('[data-open-consent]').forEach(function (el) {
      if (el.dataset.lsBound) return;
      el.dataset.lsBound = '1';
      el.addEventListener('click', function (e) {
        e.preventDefault();
        openModal();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTriggers);
  } else {
    bindTriggers();
  }

  window.LS_CONSENT = {
    open: openModal,
    set: applyConsent,
    withdrawAll: function () { return applyConsent(false, false, 'withdrawn'); },
    getState: function () {
      return {
        analytics: currentState.analytics,
        advertising: currentState.advertising,
        source: currentState.source,
        cmpAvailable: hasGoogleCMP()
      };
    }
  };
})();
