/* LeatherSheaths.net — Basic Consent Mode + Independent Google Certified CMP Coordination
 *
 * Standards enforced:
 * 1. Basic Consent Mode: Neither GA4 (gtag/js) nor AdSense (adsbygoogle.js) is loaded
 *    before the applicable consent permission is granted.
 * 2. Independent Google Certified CMP: Google Privacy & Messaging (fundingchoicesmessages.google.com)
 *    initializes independently in <head> and communicates regional EEA/UK/CH choices via __tcfapi (TCF v2.2).
 * 3. No Conflict / Never Override Rejection: When Google's certified CMP applies (gdprApplies === true),
 *    effective consent is the strict intersection (AND) of the Google CMP decision and any local
 *    withdrawal. Local controls can never override a visitor's rejection in Google's CMP.
 * 4. Separate Permissions & Functional Withdrawal: Analytics (analytics_storage) and Advertising
 *    (ad_storage, ad_user_data, ad_personalization) are controlled independently, with immediate
 *    withdrawal, GA4 disable flag + cookie clearing, and Google CMP revocation trigger.
 */
(function () {
  var STORAGE_KEY = 'ls_consent_v2';
  var GA_ID = 'G-SBN1T1L8JZ';
  var ADSENSE_CLIENT = 'ca-pub-7308855805307493';
  var GOOGLE_VENDOR_ID = 755;

  window['gtag_enable_tcf_support'] = true;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }

  var gaScriptLoaded = false;
  var adsScriptLoaded = false;

  // Local preferences: { analytics: boolean|null, advertising: boolean|null }
  // When Google CMP is active (gdprApplies === true), local values act strictly as
  // withdrawal/restriction flags (false = locally withdrawn; true/null = defer to CMP).
  // Outside GDPR regions, false/null = denied (Basic Consent Mode); true = granted.
  function readSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          analytics: typeof parsed.analytics === 'boolean' ? parsed.analytics : null,
          advertising: typeof parsed.advertising === 'boolean' ? parsed.advertising : null
        };
      }
    } catch (e) {}
    return null;
  }

  function writeSaved(analytics, advertising) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        analytics: typeof analytics === 'boolean' ? analytics : null,
        advertising: typeof advertising === 'boolean' ? advertising : null,
        updatedAt: new Date().toISOString()
      }));
    } catch (e) {}
  }

  function clearAnalyticsCookies() {
    try {
      var cookies = document.cookie ? document.cookie.split(';') : [];
      var host = location.hostname || '';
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

  var saved = readSaved();
  var localPref = {
    analytics: saved ? saved.analytics : null,
    advertising: saved ? saved.advertising : null
  };

  // Authoritative state reported by Google's certified CMP (__tcfapi v2.2)
  var cmpState = {
    detected: false,
    gdprApplies: false,
    decided: false,
    analytics: false,
    adStorage: false,
    adUserData: false,
    adPersonalization: false
  };

  var effective = {
    analytics: false,
    adStorage: false,
    adUserData: false,
    adPersonalization: false
  };

  // Basic Consent Mode v2 default: strictly denied before any applicable consent decision
  window['ga-disable-' + GA_ID] = true;
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
  window.gtag('set', 'ads_data_redaction', true);

  function loadGA4() {
    window['ga-disable-' + GA_ID] = false;
    if (gaScriptLoaded) return;
    gaScriptLoaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    s.setAttribute('data-ls-tag', 'ga4');
    (document.head || document.documentElement).appendChild(s);
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
  }

  function loadAdSense() {
    if (adsScriptLoaded) return;
    adsScriptLoaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT;
    s.crossOrigin = 'anonymous';
    s.setAttribute('data-ls-tag', 'adsense');
    (document.head || document.documentElement).appendChild(s);
  }

  function computeEffective() {
    var effAnalytics, effAdStorage, effAdUserData, effAdPersonalization;
    if (cmpState.gdprApplies) {
      // Google Certified CMP is authoritative in EEA/UK/CH:
      // - Wait until CMP has a decision (before decision, everything stays denied).
      // - Never override a CMP rejection; local controls may only withdraw (localPref === false).
      effAnalytics = cmpState.decided && cmpState.analytics && (localPref.analytics !== false);
      effAdStorage = cmpState.decided && cmpState.adStorage && (localPref.advertising !== false);
      effAdUserData = cmpState.decided && cmpState.adUserData && (localPref.advertising !== false);
      effAdPersonalization = cmpState.decided && cmpState.adPersonalization && (localPref.advertising !== false);
    } else {
      // Outside GDPR CMP scope: Basic Consent Mode requires explicit grant (true); null/false remain denied.
      effAnalytics = localPref.analytics === true;
      effAdStorage = localPref.advertising === true;
      effAdUserData = localPref.advertising === true;
      effAdPersonalization = localPref.advertising === true;
    }

    effective = {
      analytics: Boolean(effAnalytics),
      adStorage: Boolean(effAdStorage),
      adUserData: Boolean(effAdUserData),
      adPersonalization: Boolean(effAdPersonalization)
    };
    return effective;
  }

  function syncTagsAndConsent(emitUpdate) {
    var eff = computeEffective();

    if (emitUpdate) {
      window.gtag('consent', 'update', {
        analytics_storage: eff.analytics ? 'granted' : 'denied',
        ad_storage: eff.adStorage ? 'granted' : 'denied',
        ad_user_data: eff.adUserData ? 'granted' : 'denied',
        ad_personalization: eff.adPersonalization ? 'granted' : 'denied'
      });
      window.gtag('set', 'ads_data_redaction', !eff.adStorage);
    }

    // Basic Consent Mode: only load each tag after its own permission is granted
    if (eff.analytics) {
      loadGA4();
    } else {
      window['ga-disable-' + GA_ID] = true;
      clearAnalyticsCookies();
    }

    if (eff.adStorage) {
      loadAdSense();
    } else if (window.adsbygoogle) {
      window.adsbygoogle.requestNonPersonalizedAds = 1;
    }

    return eff;
  }

  // Apply saved preferences on initial load ONLY when outside GDPR CMP scope
  // (if a visitor previously granted locally, honor it; if CMP later reports gdprApplies=true,
  // CMP immediately becomes authoritative and never lets local state override a CMP rejection).
  if (localPref.analytics === true || localPref.advertising === true) {
    syncTagsAndConsent(true);
  }

  // Hook into Google's certified CMP via IAB TCF v2.2 (__tcfapi)
  function mapTcfToConsent(tcData) {
    var purposes = (tcData && tcData.purpose && tcData.purpose.consents) || {};
    var vendors = (tcData && tcData.vendor && tcData.vendor.consents) || {};
    var hasP1 = Boolean(purposes[1]);
    var hasGoogle = Boolean(vendors[GOOGLE_VENDOR_ID]);
    var hasP3 = Boolean(purposes[3]);
    var hasP4 = Boolean(purposes[4]);
    var hasP7 = Boolean(purposes[7]);
    var hasP8 = Boolean(purposes[8]);
    var hasP10 = Boolean(purposes[10]);

    // Separate analytics vs. advertising permissions from TCF v2.2 consents:
    // - Analytics requires Purpose 1 + Google vendor (755) + measurement purpose (8 or 10 or 7).
    // - Advertising storage requires Purpose 1 + Google vendor (755); ad_user_data & ad_personalization add P3/P4.
    return {
      analytics: hasP1 && hasGoogle && (hasP8 || hasP10 || hasP7),
      adStorage: hasP1 && hasGoogle,
      adUserData: hasP1 && hasGoogle && hasP3 && hasP4,
      adPersonalization: hasP1 && hasGoogle && hasP3 && hasP4
    };
  }

  function attachTcfListener() {
    if (typeof window.__tcfapi !== 'function') return false;
    try {
      window.__tcfapi('addEventListener', 2, function (tcData, success) {
        if (!success || !tcData) return;
        cmpState.detected = true;
        cmpState.gdprApplies = Boolean(tcData.gdprApplies);

        if (tcData.eventStatus === 'tcloaded' || tcData.eventStatus === 'useractioncomplete') {
          if (cmpState.gdprApplies) {
            var mapped = mapTcfToConsent(tcData);
            cmpState.decided = true;
            cmpState.analytics = mapped.analytics;
            cmpState.adStorage = mapped.adStorage;
            cmpState.adUserData = mapped.adUserData;
            cmpState.adPersonalization = mapped.adPersonalization;
            // When the user completes a fresh choice directly in Google's CMP, clear any stale
            // local overrides so the visitor's new CMP choice is respected cleanly without conflict.
            if (tcData.eventStatus === 'useractioncomplete') {
              localPref.analytics = null;
              localPref.advertising = null;
              writeSaved(null, null);
            }
          }
          syncTagsAndConsent(true);
          refreshModalUI();
        }
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  // Wait briefly for Google's async fundingchoicesmessages.google.com script to register __tcfapi
  if (!attachTcfListener()) {
    var tcfAttempts = 0;
    var tcfTimer = setInterval(function () {
      tcfAttempts++;
      if (attachTcfListener() || tcfAttempts >= 40) {
        clearInterval(tcfTimer);
      }
    }, 100);
  }

  function hasGoogleCMPRevocation() {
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

  function setLocalPreferences(analytics, advertising) {
    // Enforce non-override invariant: if Google CMP rejected a category under GDPR,
    // local controls cannot force it to granted.
    if (cmpState.gdprApplies) {
      localPref.analytics = (cmpState.decided && cmpState.analytics) ? Boolean(analytics) : false;
      localPref.advertising = (cmpState.decided && cmpState.adStorage) ? Boolean(advertising) : false;
    } else {
      localPref.analytics = Boolean(analytics);
      localPref.advertising = Boolean(advertising);
    }
    writeSaved(localPref.analytics, localPref.advertising);
    return syncTagsAndConsent(true);
  }

  function withdrawAll() {
    localPref.analytics = false;
    localPref.advertising = false;
    writeSaved(false, false);
    return syncTagsAndConsent(true);
  }

  function refreshModalUI() {
    var aBox = document.getElementById('ls-toggle-analytics');
    var adBox = document.getElementById('ls-toggle-ads');
    var cmpNote = document.getElementById('ls-cmp-lock-note');
    var acceptBtn = document.getElementById('ls-btn-accept');
    if (!aBox || !adBox) return;

    var eff = computeEffective();
    aBox.checked = eff.analytics;
    adBox.checked = eff.adStorage;

    var analyticsLockedByCmp = cmpState.gdprApplies && (!cmpState.decided || !cmpState.analytics);
    var adsLockedByCmp = cmpState.gdprApplies && (!cmpState.decided || !cmpState.adStorage);

    aBox.disabled = analyticsLockedByCmp;
    adBox.disabled = adsLockedByCmp;

    if (cmpNote) {
      if (analyticsLockedByCmp || adsLockedByCmp) {
        cmpNote.style.display = 'block';
        cmpNote.textContent = 'One or more categories were rejected or not yet granted in Google\'s certified CMP. Local controls never override a Google CMP rejection — use "Open Google Certified CMP Consent Choices" below to update regional permissions, or withdraw below.';
      } else {
        cmpNote.style.display = 'none';
      }
    }
    if (acceptBtn) {
      // Hide local "Accept All" when Google CMP is active and has not granted both categories
      acceptBtn.style.display = (analyticsLockedByCmp || adsLockedByCmp) ? 'none' : '';
    }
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
      '#ls-cmp-lock-note{font-size:0.8rem;color:#5c3a21;background:#f4eee1;border:1px solid #e3dac9;padding:8px 12px;border-radius:4px;margin-bottom:12px;display:none;}' +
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
        '<p>Leathersheaths.net uses <strong>Basic Consent Mode</strong>: Google Analytics 4 and advertising tags do not load before the applicable consent permission is granted. You can manage analytics and advertising separately or withdraw consent at any time. See our <a href="/privacy">Privacy Policy</a>.</p>' +
        '<div id="ls-cmp-lock-note"></div>' +
        '<div class="ls-consent-opt">' +
          '<label><input type="checkbox" id="ls-toggle-analytics"><span><strong>Analytics cookies (Google Analytics 4)</strong>' +
          '<small>Allows anonymous readership measurement (<code>analytics_storage</code>). GA4 stays blocked until granted. Independent of advertising.</small></span></label>' +
        '</div>' +
        '<div class="ls-consent-opt">' +
          '<label><input type="checkbox" id="ls-toggle-ads"><span><strong>Advertising cookies &amp; personalization (Google AdSense)</strong>' +
          '<small>Controls advertising storage, user data, and ad personalization (<code>ad_storage</code>, <code>ad_user_data</code>, <code>ad_personalization</code>). Ad tags stay blocked until granted. Independent of analytics.</small></span></label>' +
        '</div>' +
        '<div class="ls-consent-actions">' +
          '<button type="button" id="ls-btn-save">Save Preferences</button>' +
          '<button type="button" id="ls-btn-reject">Withdraw / Reject All</button>' +
          '<button type="button" id="ls-btn-accept">Accept All</button>' +
        '</div>' +
        '<div id="ls-cmp-wrap" style="margin-top:8px;">' +
          '<button type="button" id="ls-btn-cmp">Open Google Certified CMP Consent Choices</button>' +
        '</div>' +
        '<div id="ls-consent-status" role="status" aria-live="polite"></div>' +
      '</div>';

    document.body.appendChild(backdrop);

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
      var eff = setLocalPreferences(a, ad);
      refreshModalUI();
      showStatus('Preferences saved: Analytics ' + (eff.analytics ? 'Granted' : 'Denied') + ' · Advertising ' + (eff.adStorage ? 'Granted' : 'Denied') + '.');
    });

    document.getElementById('ls-btn-reject').addEventListener('click', function () {
      withdrawAll();
      refreshModalUI();
      showStatus('Consent withdrawn: Analytics Denied · Advertising Denied. Non-essential analytics cookies cleared.');
    });

    document.getElementById('ls-btn-accept').addEventListener('click', function () {
      var eff = setLocalPreferences(true, true);
      refreshModalUI();
      showStatus('Preferences saved: Analytics ' + (eff.analytics ? 'Granted' : 'Denied') + ' · Advertising ' + (eff.adStorage ? 'Granted' : 'Denied') + '.');
    });

    document.getElementById('ls-btn-cmp').addEventListener('click', function () {
      if (openGoogleCMP()) {
        closeModal();
      } else {
        showStatus('Google\'s regional EEA/UK/Switzerland CMP message is not active in your current region or session. Your separate Analytics and Advertising settings above remain in full effect.');
      }
    });

    refreshModalUI();
  }

  function openModal() {
    injectModal();
    refreshModalUI();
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
    set: setLocalPreferences,
    withdrawAll: withdrawAll,
    getState: function () {
      var eff = computeEffective();
      return {
        analytics: eff.analytics,
        advertising: eff.adStorage,
        adUserData: eff.adUserData,
        adPersonalization: eff.adPersonalization,
        gaScriptLoaded: gaScriptLoaded,
        adsScriptLoaded: adsScriptLoaded,
        cmpDetected: cmpState.detected,
        gdprApplies: cmpState.gdprApplies,
        cmpDecided: cmpState.decided,
        cmpRevocationAvailable: hasGoogleCMPRevocation()
      };
    }
  };
})();
