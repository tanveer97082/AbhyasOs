export function createCommunityAndAuthOtp(ctx) {
  const { shared, state, fn, MODE } = ctx;

  function formatPortalLiveRemaining(endsAtIso) {
    const endMs = Date.parse(String(endsAtIso || ''));
    if (!Number.isFinite(endMs)) return '';
    const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
    if (diffSec <= 0) return fn.t('Closing soon', 'शीघ्र समाप्त');
    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
  }

  function dismissPortalLivePopup(eventId) {
    state.portalLivePopupOpen = false;
    if (eventId) {
      state.portalDismissedLivePopupId = String(eventId);
      try { sessionStorage.setItem('bseb_portal_dismissed_live_popup_id', state.portalDismissedLivePopupId); } catch (_e) {}
    }
  }

  function maybeTriggerPortalLivePopup(forceOpen) {
    const ev = state.portalCommunityState && state.portalCommunityState.activeLiveEvent;
    if (!ev || !ev.is_active) {
      state.portalLivePopupOpen = false;
      return;
    }
    const canAuto = MODE === 'dashboard' && !state.activeTest && !state.pendingExamPortal && !state.pendingSprintPortal && !state.portalOnboardingOpen;
    if (forceOpen || (canAuto && ev.id && String(ev.id) !== state.portalDismissedLivePopupId)) {
      state.portalLivePopupOpen = true;
    }
  }

  window.onNativeCommunityStateResult = function (_cbId, payloadJson) {
    try {
      state.portalCommunityState = JSON.parse(String(payloadJson || '{}')) || state.portalCommunityState;
      maybeTriggerPortalLivePopup(_cbId === 'section_live');
      if (MODE === 'dashboard' && !state.portalAuthModalOpen && !state.portalOnboardingOpen && !state.portalAdminModalOpen && !state.portalLivePopupOpen) fn.renderDashboard();
    } catch (_e) {}
  };
  window.onNativeLeaderboardResult = function (_cbId, payloadJson) {
    try {
      state.portalLeaderboardData = JSON.parse(String(payloadJson || '{}')) || state.portalLeaderboardData;
      state.portalLeaderboardLoading = false;
      if (state.portalLeaderboardOpen) {
        if (MODE === 'dashboard' && !state.portalAuthModalOpen && !state.portalOnboardingOpen && !state.portalAdminModalOpen) fn.renderDashboard();
        else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
      }
    } catch (_e) {
      state.portalLeaderboardLoading = false;
    }
  };
  window.onNativeLeaderboardSynced = function () {
    if (state.portalLeaderboardOpen) requestPortalLeaderboard();
  };

  function requestPortalCommunitySync() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchLiveCommunityState === 'function') {
        window.AndroidBridge.fetchLiveCommunityState('portal_sync');
      }
    } catch (_e) {}
  }

  function requestPortalLeaderboard() {
    state.portalLeaderboardLoading = true;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchLeaderboard === 'function') {
        window.AndroidBridge.fetchLeaderboard('portal_lb', state.portalLeaderboardScope, state.portalLeaderboardDistrict === 'all' ? '' : state.portalLeaderboardDistrict, state.portalLeaderboardEventId);
      } else {
        state.portalLeaderboardLoading = false;
      }
    } catch (_e) {
      state.portalLeaderboardLoading = false;
    }
  }

  function openPortalLeaderboard(scope, eventId) {
    if (scope) state.portalLeaderboardScope = scope;
    state.portalLeaderboardEventId = eventId || '';
    fn.closeAllPortalModals();
    state.portalLeaderboardOpen = true;
    fn.syncPortalStudyXp(false);
    requestPortalLeaderboard();
    if (MODE === 'dashboard') fn.renderDashboard();
    else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
  }
  window.openLeaderboardModal = function () {
    openPortalLeaderboard(state.portalActiveLiveEventId ? 'mega' : 'all', state.portalActiveLiveEventId || '');
  };
  window.openXpBreakdownModal = function () {
    fn.closeAllPortalModals();
    state.portalXpModalOpen = true;
    if (MODE === 'dashboard') fn.renderDashboard();
  };

  function buildPortalLiveEventLaunchPayload(ev) {
    const sid = ev.subject_id || 'biology';
    const pat = String(ev.pattern || '70m').toLowerCase();
    const customMatch = pat.match(/^custom_(\d+)$/);
    const mcqCount = customMatch
      ? Math.max(10, Math.min(100, Number(customMatch[1])))
      : (pat === 'chapter_sprint' ? 25 : (pat === '100m' ? 100 : (pat === '70m' ? 70 : 35)));
    return JSON.stringify({
      type: 'custom',
      eventId: ev.id || 'mega',
      modeTag: 'mega',
      modeLabel: 'Live Mega Test',
      subjectId: sid,
      chapterIds: String(ev.chapters_csv || '').split(',').map(x => Number(x.trim())).filter(n => n > 0),
      mcqCount: mcqCount,
      shortCount: 0,
      longCount: 0,
      durationMin: Number(ev.duration_minutes || 60),
      title: ev.title || 'Live Mega Test',
      pattern: pat,
      officialPattern: pat === '70m' || pat === '100m',
      difficulty: 'board',
      practiceMode: 'timed',
      directExam: true,
      returnToDashboard: true
    });
  }

  function renderPortalLiveTestPopupHtml() {
    if (!state.portalLivePopupOpen) return '';
    fn.refreshPortalGoogleAuthSync();
    const ev = state.portalCommunityState && state.portalCommunityState.activeLiveEvent;
    if (!ev || !ev.is_active) return '';
    const rem = formatPortalLiveRemaining(ev.ends_at);
    const subObj = fn.subjectSummaryById(ev.subject_id || 'biology');
    const subLbl = subObj ? (state.studyMedium === 'en' ? subObj.nameEnglish : subObj.nameHindi) : String(ev.subject_id || 'biology').toUpperCase();
    const chList = String(ev.chapters_csv || '').split(',').map(x => x.trim()).filter(Boolean);
    const scopeDesc = chList.length > 0 ? `Ch ${chList.join(', ')}` : fn.t('Full Syllabus', 'पूर्ण पाठ्यक्रम');
    return `
      <div class="onboarding-backdrop" id="portalLivePopupBackdrop">
        <div class="onboarding-modal live-test-popup-card">
          <div class="live-mega-head" style="margin-bottom:8px;">
            <span class="live-mega-pulse">🔴 ${fn.t('SECTION LIVE TEST NOW', 'चयनित लाइव टेस्ट चालू')}</span>
            ${rem ? `<span style="font-size:11px;font-weight:800;">⏱ ${fn.esc(rem)} ${fn.t('left', 'शेष')}</span>` : ''}
          </div>
          <div style="font-size:16px;font-weight:900;color:var(--ink);margin-bottom:4px;">${fn.esc(ev.title || 'BSEB Live Test')}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">
            <strong>${fn.esc(subLbl)}</strong> · ${fn.esc(scopeDesc)} · ${Number(ev.duration_minutes || 60)} ${fn.t('min', 'मिनट')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" style="flex:1;min-width:160px;" id="btnPortalLivePopupJoin">🚀 ${fn.t('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
            <button type="button" class="btn" id="btnPortalLivePopupLater">${fn.t('Later', 'बाद में')}</button>
            ${state.portalGoogleAuth && state.portalGoogleAuth.isAdmin ? `<button type="button" class="btn btn-sm" id="btnPortalLivePopupEndLive">⏹ ${fn.t('End Live', 'बंद करें')}</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalDualOtpCardHtml(defaultEmail, defaultPhone) {
    const authCfg = state.portalAuthSettings || fn.DEFAULT_PORTAL_AUTH_SETTINGS;
    const waEnabled = authCfg.whatsappOtpEnabled === true;
    const activeTab = (state.portalDualOtpTab === 'whatsapp' && waEnabled) ? 'whatsapp' : 'email';
    const inputSm = 'width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;';
    const remMin = state.portalDualOtpExpiresAt > Date.now()
      ? Math.max(1, Math.ceil((state.portalDualOtpExpiresAt - Date.now()) / 60000))
      : 0;
    const waModeBadge = (state.portalWaCloudConfig && state.portalWaCloudConfig.enabled && state.portalWaCloudConfig.phoneNumberId && state.portalWaCloudConfig.accessToken)
      ? '☁️ Cloud API'
      : (authCfg.whatsappProvider === 'webhook' && authCfg.whatsappWebhookUrl)
        ? '🌐 Webhook'
        : '🔗 wa.me Quick-Verify';
    return `
      <div class="otp-channel-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <strong style="font-size:12.5px;">🔐 ${fn.t('Dual OTP Quick-Verify', 'डुअल OTP सत्यापन')}</strong>
          ${remMin > 0 ? `<span class="role-badge-pill">⏱ ${remMin}m</span>` : ''}
        </div>
        <div class="otp-channel-tabs">
          <button type="button" class="btn btn-sm otp-channel-tab ${activeTab === 'email' ? 'btn-primary' : ''}" data-portal-dual-otp-tab="email">📧 ${fn.t('Email OTP', 'ईमेल OTP')}</button>
          ${waEnabled ? `<button type="button" class="btn btn-sm otp-channel-tab ${activeTab === 'whatsapp' ? 'btn-primary' : ''}" data-portal-dual-otp-tab="whatsapp">💬 ${fn.t('WhatsApp OTP', 'व्हाट्सऐप OTP')}</button>` : ''}
        </div>
        ${activeTab === 'email' ? `
          <input type="email" id="inpPortalDualOtpEmail" value="${fn.esc(state.portalDualOtpEmailVal || defaultEmail || '')}" placeholder="you@example.com" style="${inputSm}" />
          <div class="otp-channel-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalDualSendEmailOtp" style="width:100%;">📧 ${fn.t('Send 6-Digit Email OTP', '6-अंकीय Email OTP भेजें')}</button>
          </div>
          <div class="otp-channel-row">
            <input type="text" inputmode="numeric" maxlength="8" id="inpPortalDualOtpCode" placeholder="${fn.t('Enter 6-digit code', '6-अंकीय कोड')}" style="${inputSm}flex:1;" />
            <button type="button" class="btn btn-sm" id="btnPortalDualVerifyEmailOtp">✓ ${fn.t('Verify', 'जाँचें')}</button>
          </div>
        ` : `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:11px;color:var(--muted);">${fn.t('WhatsApp Verification Channel', 'व्हाट्सऐप सत्यापन')}</span>
            <span class="role-badge-pill">${fn.esc(waModeBadge)}</span>
          </div>
          <input type="tel" id="inpPortalDualOtpPhone" value="${fn.esc(state.portalDualOtpPhoneVal || defaultPhone || '')}" placeholder="+91 98765 43210" style="${inputSm}" />
          <div class="otp-channel-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalDualSendWaOtp" style="width:100%;">💬 ${fn.t('Send WhatsApp OTP / Quick-Verify', 'WhatsApp OTP भेजें')}</button>
          </div>
          <div class="otp-channel-row">
            <input type="text" maxlength="12" id="inpPortalDualOtpWaCode" placeholder="${fn.t('Enter token / OTP', 'टोकन / OTP डालें')}" style="${inputSm}flex:1;" />
            <button type="button" class="btn btn-sm" id="btnPortalDualVerifyWaOtp">✓ ${fn.t('Verify', 'जाँचें')}</button>
          </div>
        `}
        ${state.portalDualOtpStatus ? `<div class="otp-channel-status" role="status">${fn.esc(state.portalDualOtpStatus)}</div>` : ''}
      </div>
    `;
  }

  function renderPortalAuthModalHtml() {
    if (!state.portalAuthModalOpen) return '';
    fn.refreshPortalGoogleAuthSync();
    const a = state.portalGoogleAuth || {};
    const authCfg = state.portalAuthSettings || fn.DEFAULT_PORTAL_AUTH_SETTINGS;
    const isSignup = state.portalAuthMode === 'signup';
    const busy = state.portalAuthBusy;
    const inputStyle = 'width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;';
    const labelStyle = 'display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;';
    let body = '';
    if (a.signedIn) {
      const nm = a.displayName || a.email || fn.t('Student', 'छात्र');
      const hasPwd = !!a.hasPassword;
      const hasPhone = !!a.hasPhone;
      const maskedPhone = a.phoneNumber ? String(a.phoneNumber).replace(/(\+\d{2})\d+(\d{4})/, '$1 •••• $2') : '';
      const canUnlinkPhone = Array.isArray(a.providers) && a.providers.length > 1;
      body = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          <div style="width:46px;height:46px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:900;flex-shrink:0;">${fn.esc((nm.trim().charAt(0) || 'S').toUpperCase())}</div>
          <div style="min-width:0;">
            <div style="font-weight:900;font-size:15px;color:var(--ink);">${fn.esc(nm)}${a.isAdmin ? ` <span style="padding:2px 9px;border-radius:999px;background:#FEF3C7;border:1px solid #FCD34D;color:#92400E;font-size:10px;font-weight:900;vertical-align:middle;">👑 ${fn.t('ADMIN', 'एडमिन')}</span>` : ''}</div>
            <div style="font-size:12px;color:var(--muted);">${fn.esc(a.email || a.phoneNumber || '')}</div>
          </div>
        </div>
        ${state.portalAuthError ? `<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.35);color:#dc2626;font-size:12px;font-weight:700;">${fn.esc(state.portalAuthError)}</div>` : ''}
        ${state.portalAuthNotice ? `<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(22,163,74,0.12);border:1px solid rgba(22,163,74,0.40);color:#16a34a;font-size:12px;font-weight:700;">${fn.esc(state.portalAuthNotice)}</div>` : ''}
        ${authCfg.emailAuthEnabled !== false ? `
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">🔑 ${fn.t('Email + Password Login', 'ईमेल + पासवर्ड लॉगिन')}</div>
          ${hasPwd ? `
            <div style="font-size:12px;color:#16a34a;font-weight:700;margin-bottom:8px;">✓ ${fn.t('Email/Password Linked', 'ईमेल/पासवर्ड लिंक है')}</div>
            <input type="password" id="portalLinkNewPassword" placeholder="${fn.t('New password (min 6 chars)', 'नया पासवर्ड (कम से कम 6 अक्षर)')}" style="${inputStyle}" />
            <button type="button" class="btn btn-sm" id="btnPortalUpdatePassword" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${fn.t('Change Password', 'पासवर्ड बदलें')}</button>
          ` : `
            <input type="email" id="portalLinkEmail" value="${fn.esc(a.email || '')}" placeholder="you@example.com" style="${inputStyle}" />
            <input type="password" id="portalLinkPassword" placeholder="${fn.t('Set password (min 6 chars)', 'पासवर्ड सेट करें (कम से कम 6 अक्षर)')}" style="${inputStyle}margin-top:8px;" />
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalLinkEmailPwd" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${fn.t('Link Email & Password', 'ईमेल और पासवर्ड जोड़ें')}</button>
          `}
        </div>` : ''}
        ${authCfg.phoneSmsEnabled !== false ? `
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">📱 ${fn.t('Phone Verification', 'फ़ोन वेरिफ़िकेशन')}</div>
          ${hasPhone ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;color:#16a34a;font-weight:800;">📱 ${fn.esc(maskedPhone || fn.t('Phone', 'फ़ोन'))} Verified ✓</span>
              ${canUnlinkPhone ? `<button type="button" class="btn btn-sm" id="btnPortalUnlinkPhone" ${busy ? 'disabled' : ''}>${fn.t('Unlink', 'हटाएं')}</button>` : ''}
            </div>
          ` : `
            <input type="tel" id="portalLinkPhone" placeholder="+91 98765 43210" style="${inputStyle}" />
            ${state.portalPhoneLinkStage === 'code' ? `
              <input type="text" inputmode="numeric" id="portalLinkPhoneCode" placeholder="${fn.t('Enter OTP', 'OTP डालें')}" style="${inputStyle}margin-top:8px;" />
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalVerifyPhoneLink" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${fn.t('Verify & Link Phone', 'OTP जांचें और जोड़ें')}</button>
            ` : `
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalSendPhoneLink" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${fn.t('Send OTP to Verify', 'वेरिफ़ाई करने के लिए OTP भेजें')}</button>
            `}
          `}
        </div>` : ''}
        ${renderPortalDualOtpCardHtml(a.email || '', a.phoneNumber || '')}
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-sm" id="btnPortalSyncNow" style="flex:1;">☁️ ${fn.t('Sync Now', 'सिंक करें')}</button>
          <button type="button" class="btn btn-sm" id="btnPortalAuthSignOut" style="flex:1;">${fn.t('Sign Out', 'साइन आउट')}</button>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-sm" id="btnPortalRequestDeletion" ${state.portalDeletionRequestBusy ? 'disabled' : ''} style="color:#dc2626;border-color:rgba(220,38,38,0.4);width:100%;">
            🗑️ ${fn.t('Request account & data deletion', 'खाता व डेटा डिलीट अनुरोध भेजें')}
          </button>
          ${state.portalDeletionRequestStatus ? `<div style="font-size:11.5px;color:var(--brand);font-weight:700;" role="status">${fn.esc(state.portalDeletionRequestStatus)}</div>` : ''}
        </div>
      `;
    } else {
      const showGoogle = authCfg.googleAuthEnabled !== false;
      const showEmail = authCfg.emailAuthEnabled !== false || !showGoogle;
      const showSms = authCfg.phoneSmsEnabled !== false;
      const authTab = (state.portalAuthSignInTab === 'phone' && showSms)
        ? 'phone'
        : (state.portalAuthSignInTab === 'otp' ? 'otp' : 'email');
      const consentOk = state.portalGuardianConsentChecked === true;
      const actionDisabled = busy ? 'disabled' : '';
      const channelCount = (showEmail ? 1 : 0) + (showSms ? 1 : 0) + 1;
      const googleLogoSvg = `<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.8-.07-1.57-.2-2.31H12v4.37h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.68Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1Z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76Z"/></svg>`;
      body = `
        <div class="portal-auth-head">
          <span class="portal-auth-emblem" aria-hidden="true">🔐</span>
          <span class="portal-auth-eyebrow">${fn.t('Welcome to AbhyasOS', 'AbhyasOS में आपका स्वागत है')}</span>
          <div class="portal-auth-title">${isSignup ? fn.t('Create your account', 'अपना खाता बनाएँ') : fn.t('Sign in to continue', 'जारी रखने के लिए साइन इन करें')}</div>
          <div class="portal-auth-sub">${fn.t('Your streak, rank list & cloud vault stay in sync.', 'आपकी स्ट्रीक, रैंक सूची व क्लाउड वॉल्ट सिंक रहते हैं।')}</div>
        </div>

        <div class="portal-auth-tabs" role="tablist" aria-label="${fn.t('Sign in or create account', 'साइन इन या खाता बनाएँ')}">
          <button type="button" role="tab" id="btnPortalAuthTabSignIn" data-portal-auth-mode="signin" aria-selected="${!isSignup}">${fn.t('Sign In', 'साइन इन')}</button>
          <button type="button" role="tab" id="btnPortalAuthToggleMode" data-portal-auth-mode="signup" aria-selected="${isSignup}">${fn.t('Create Account', 'खाता बनाएँ')}</button>
        </div>

        ${channelCount > 1 ? `
        <div class="otp-channel-tabs portal-auth-channels">
          ${showEmail ? `<button type="button" class="btn btn-sm otp-channel-tab ${authTab === 'email' ? 'btn-primary' : ''}" data-portal-auth-tab="email">📧 ${fn.t('Email', 'ईमेल')}</button>` : ''}
          ${showSms ? `<button type="button" class="btn btn-sm otp-channel-tab ${authTab === 'phone' ? 'btn-primary' : ''}" data-portal-auth-tab="phone">📱 ${fn.t('Mobile OTP', 'मोबाइल OTP')}</button>` : ''}
          <button type="button" class="btn btn-sm otp-channel-tab ${authTab === 'otp' ? 'btn-primary' : ''}" data-portal-auth-tab="otp">🔐 ${fn.t('Quick OTP', 'त्वरित OTP')}</button>
        </div>` : ''}

        ${state.portalAuthError ? `<div class="portal-auth-alert is-error" role="alert">${fn.esc(state.portalAuthError)}</div>` : ''}

        ${authTab === 'email' && showEmail ? `
          <label class="portal-auth-label" for="portalAuthEmail">${fn.t('Email address', 'ईमेल पता')}</label>
          <div class="portal-auth-input-wrap">
            <span aria-hidden="true">✉️</span>
            <input type="email" id="portalAuthEmail" value="${fn.esc(state.portalAuthEmailVal || '')}" placeholder="you@example.com" autocomplete="email" />
          </div>
          <div class="portal-auth-label-row">
            <label class="portal-auth-label" for="portalAuthPassword" style="margin-bottom:0;">${fn.t('Password', 'पासवर्ड')}</label>
            <button type="button" class="portal-auth-inline-link" id="btnPortalAuthForgot" ${busy ? 'disabled' : ''}>${fn.t('Forgot password?', 'पासवर्ड भूल गए?')}</button>
          </div>
          <div class="portal-auth-input-wrap" style="margin-top:6px;">
            <span aria-hidden="true">🔒</span>
            <input type="password" id="portalAuthPassword" placeholder="${fn.t('At least 6 characters', 'कम से कम 6 अक्षर')}" autocomplete="${isSignup ? 'new-password' : 'current-password'}" />
            <button type="button" class="portal-auth-eye" id="btnPortalAuthPwEye" aria-label="${fn.t('Show password', 'पासवर्ड दिखाएँ')}">${fn.t('Show', 'दिखाएँ')}</button>
          </div>
          <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalAuthSubmit" ${actionDisabled}>${busy ? fn.t('Please wait…', 'रुकें…') : isSignup ? fn.t('Create Account', 'खाता बनाएं') : fn.t('Sign In', 'साइन इन करें')} →</button>
          <button type="button" class="btn btn-sm portal-auth-linkbtn" id="btnPortalEmailLink" ${actionDisabled}>📧 ${fn.t('Email me a sign-in link', 'ईमेल साइन-इन लिंक भेजें')}</button>
        ` : authTab === 'phone' && showSms ? `
          <label class="portal-auth-label" for="portalAuthPhone">${fn.t('Mobile number', 'मोबाइल नंबर')}</label>
          <div class="portal-auth-input-wrap">
            <span aria-hidden="true">📱</span>
            <input type="tel" id="portalAuthPhone" value="${fn.esc(state.portalPhoneNumberVal || '')}" placeholder="+91 98765 43210" autocomplete="tel" />
          </div>
          ${state.portalPhoneStage === 'code' ? `
          <div class="portal-auth-input-wrap" style="margin-top:10px;">
            <span aria-hidden="true">🔢</span>
            <input type="text" inputmode="numeric" id="portalAuthPhoneCode" placeholder="${fn.t('Enter OTP', 'OTP डालें')}" />
          </div>
          <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalPhoneVerify" ${actionDisabled}>${fn.t('Verify OTP', 'OTP जांचें')}</button>
          <button type="button" class="btn btn-sm portal-auth-linkbtn" id="btnPortalPhoneResend" ${actionDisabled}>${fn.t('Resend OTP on Mobile', 'मोबाइल पर OTP दोबारा भेजें')}</button>
          ` : `
          <button type="button" class="btn btn-primary portal-auth-submit" id="btnPortalPhoneSend" ${actionDisabled}>📱 ${fn.t('Send OTP on Mobile', 'मोबाइल पर OTP भेजें')}</button>
          `}
        ` : `
          ${renderPortalDualOtpCardHtml(state.portalAuthEmailVal || '', state.portalPhoneNumberVal || '')}
        `}

        ${showGoogle ? `
        <div class="portal-auth-divider"><span>${fn.t('or continue with', 'या जारी रखें')}</span></div>
        <button type="button" class="btn portal-auth-google" id="btnPortalAuthGoogle" ${actionDisabled}>${googleLogoSvg}<span>${fn.t('Continue with Google', 'Google से जारी रखें')}</span></button>
        ` : ''}

        ${state.portalAuthNotice ? `<div class="portal-auth-alert is-ok" role="status">${fn.esc(state.portalAuthNotice)}</div>` : ''}

        <label class="portal-auth-consent">
          <input type="checkbox" id="chkPortalGuardianConsent" ${consentOk ? 'checked' : ''} />
          <span>${fn.t('I am 18+ or have parent/guardian permission for cloud sync', 'मेरी उम्र 18+ है या मेरे पास क्लाउड सिंक के लिए अभिभावक की अनुमति है')}</span>
        </label>

        <div class="portal-auth-foot">
          ${(state.portalLeaderboardConfig.enabled !== false && state.portalLeaderboardConfig.allowGuestView !== false)
            ? `<button type="button" class="btn btn-sm" id="btnPortalAuthOpenLb" style="width:100%;">🏆 ${fn.t('View Leaderboard (Without Login)', 'बिना लॉगिन लीडरबोर्ड देखें')}</button>`
            : ''}
          <div class="portal-auth-links">
            <button type="button" class="btn btn-sm" data-portal-open-info="privacy">🔒 ${fn.t('Privacy Policy', 'गोपनीयता')}</button>
            <button type="button" class="btn btn-sm" data-portal-open-info="about">ℹ️ ${fn.t('About Us', 'हमारे बारे में')}</button>
            <button type="button" class="btn btn-sm" data-portal-open-info="terms">📜 ${fn.t('Terms', 'नियम')}</button>
            <button type="button" class="btn btn-sm" data-portal-open-info="robots">🤖 robots.txt</button>
            <button type="button" class="btn btn-sm" data-portal-open-info="contact">💬 ${fn.t('Contact', 'संपर्क')}</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="onboarding-backdrop" id="portalAuthBackdrop" style="z-index:1700;">
        <div class="onboarding-modal portal-auth-modal">
          <button type="button" class="portal-auth-close" id="btnClosePortalAuth" aria-label="Close">✕</button>
          ${body}
        </div>
      </div>
    `;
  }

  function normalizePortalOtpPhone(raw) {
    const d = String(raw || '').replace(/\D/g, '');
    return d.length === 10 ? ('91' + d) : d;
  }

  function portalOtpSlotKey(channelOrId) {
    const slot = (channelOrId === 'email' || String(channelOrId || '').includes('@')) ? 'email' : 'phone';
    return fn.PORTAL_PENDING_OTP_KEY + '.' + slot;
  }

  function portalCryptoRandomInt(maxExclusive) {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] % maxExclusive;
      }
    } catch (_e) {}
    return Math.floor(Math.random() * maxExclusive);
  }

  function savePortalPendingOtp(rec) {
    try { localStorage.setItem(portalOtpSlotKey(rec && (rec.channel || rec.identifier)), JSON.stringify(rec)); } catch (_e) {}
  }

  function readPortalPendingOtp(identifier) {
    try {
      const raw = localStorage.getItem(portalOtpSlotKey(identifier));
      return raw ? JSON.parse(raw) : null;
    } catch (_e) { return null; }
  }

  function verifyPortalPendingOtp(identifier, code) {
    const pending = readPortalPendingOtp(identifier);
    if (!pending || !pending.codeHash) {
      return Promise.resolve({ ok: false, msg: fn.t('Tap Send OTP first.', 'पहले OTP भेजें।') });
    }
    if (Date.now() > Number(pending.expiresAtMs || 0)) {
      try { localStorage.removeItem(portalOtpSlotKey(identifier)); } catch (_e) {}
      return Promise.resolve({ ok: false, msg: fn.t('OTP expired (10m). Request a new one.', 'OTP समाप्त हो गया — नया भेजें।') });
    }
    if (String(pending.identifier || '') !== String(identifier || '')) {
      return Promise.resolve({ ok: false, msg: fn.t('Identifier changed — send a fresh OTP.', 'ईमेल/नंबर बदल गया — नया OTP भेजें।') });
    }
    return fn.sha256HexPortal(identifier + ':' + String(code || '').trim()).then(function (cand) {
      if (cand !== pending.codeHash) {
        const left = Number(pending.attemptsLeft || 1) - 1;
        if (left <= 0) {
          try { localStorage.removeItem(portalOtpSlotKey(identifier)); } catch (_e) {}
          return { ok: false, msg: fn.t('Too many wrong attempts — request new OTP.', 'अधिक गलत प्रयास — नया OTP भेजें।') };
        }
        pending.attemptsLeft = left;
        savePortalPendingOtp(pending);
        return { ok: false, msg: fn.t(`Wrong code — ${left} attempt(s) left.`, `गलत कोड — ${left} प्रयास शेष।`) };
      }
      try { localStorage.removeItem(portalOtpSlotKey(identifier)); } catch (_e) {}
      return { ok: true, identifier: identifier };
    });
  }

  function bindPortalAuthModalEvents() {
    const refreshAuthUi = function () {
      if (MODE === 'dashboard') fn.renderDashboard();
      else fn.renderPortalGlobalOverlays();
    };
    const btnClosePortalAuth = document.getElementById('btnClosePortalAuth');
    if (btnClosePortalAuth) btnClosePortalAuth.onclick = function () {
      state.portalAuthModalOpen = false; state.portalAuthBusy = false; refreshAuthUi();
    };
    document.querySelectorAll('[data-portal-auth-tab]').forEach(function (b) {
      b.onclick = function () {
        state.portalAuthSignInTab = b.getAttribute('data-portal-auth-tab') || 'email';
        state.portalAuthError = '';
        refreshAuthUi();
      };
    });
    const portalAuthBackdrop = document.getElementById('portalAuthBackdrop');
    if (portalAuthBackdrop) portalAuthBackdrop.onclick = function (e) {
      if (e.target === portalAuthBackdrop) { state.portalAuthModalOpen = false; state.portalAuthBusy = false; refreshAuthUi(); }
    };
    const chkPortalGuardian = document.getElementById('chkPortalGuardianConsent');
    if (chkPortalGuardian) {
      chkPortalGuardian.onchange = function () {
        state.portalGuardianConsentChecked = !!chkPortalGuardian.checked;
        // Consent is enforced by each action handler (inline hint) instead of
        // pre-disabling buttons, so the CTA stays obvious with consent at the bottom.
        const disable = state.portalAuthBusy;
        ['btnPortalAuthGoogle', 'btnPortalAuthSubmit', 'btnPortalPhoneSend', 'btnPortalPhoneVerify', 'btnPortalPhoneResend', 'btnPortalEmailLink'].forEach(function (bid) {
          const b = document.getElementById(bid);
          if (b) b.disabled = disable;
        });
      };
    }
    const btnPortalRequestDeletion = document.getElementById('btnPortalRequestDeletion');
    if (btnPortalRequestDeletion) btnPortalRequestDeletion.onclick = function () {
      if (state.portalDeletionRequestBusy) return;
      if (!window.confirm(fn.t(
        'Request permanent deletion of your cloud account & data (profile, vault sync, test history, bookmarks, topper notes)?',
        'क्या आप अपने क्लाउड खाते व डेटा (प्रोफ़ाइल, वॉल्ट, टेस्ट इतिहास, बुकमार्क, नोट्स) को स्थायी रूप से हटाने का अनुरोध भेजना चाहते हैं?'
      ))) return;
      if (window.AndroidBridge && typeof window.AndroidBridge.requestOwnDataDeletion === 'function') {
        state.portalDeletionRequestBusy = true;
        state.portalDeletionRequestStatus = fn.t('Submitting deletion request…', 'डिलीशन अनुरोध भेजा जा रहा है…');
        refreshAuthUi();
        window.AndroidBridge.requestOwnDataDeletion('User requested in-app account & cloud data deletion');
      } else {
        state.portalDeletionRequestStatus = fn.t('Deletion request requires Android app cloud bridge.', 'यह अनुरोध Android ऐप क्लाउड ब्रिज से जाता है।');
        refreshAuthUi();
      }
    };
    const btnPortalAuthGoogle = document.getElementById('btnPortalAuthGoogle');
    if (btnPortalAuthGoogle) btnPortalAuthGoogle.onclick = function () {
      if (!state.portalGuardianConsentChecked) { state.portalAuthError = fn.t('Please confirm 18+ / parent-guardian consent first.', 'कृपया पहले 18+ / अभिभावक अनुमति पर टिक करें।'); refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Google sign-in is available inside the Android app.', 'Google साइन इन Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };
    const btnPortalAuthSignOut = document.getElementById('btnPortalAuthSignOut');
    if (btnPortalAuthSignOut) btnPortalAuthSignOut.onclick = function () {
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignOut) window.AndroidBridge.requestGoogleSignOut();
    };
    const btnPortalSyncNow = document.getElementById('btnPortalSyncNow');
    if (btnPortalSyncNow) btnPortalSyncNow.onclick = function () {
      fn.triggerCloudVaultSync(true);
      state.portalAuthNotice = fn.t('Cloud sync chal raha hai...', 'क्लाउड सिंक हो रहा है...');
      refreshAuthUi();
    };
    const btnPortalLinkEmailPwd = document.getElementById('btnPortalLinkEmailPwd');
    if (btnPortalLinkEmailPwd) btnPortalLinkEmailPwd.onclick = function () {
      const em = (document.getElementById('portalLinkEmail') && document.getElementById('portalLinkEmail').value || '').trim();
      const pw = (document.getElementById('portalLinkPassword') && document.getElementById('portalLinkPassword').value) || '';
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.linkEmailPassword) window.AndroidBridge.linkEmailPassword(em, pw);
    };
    const btnPortalUpdatePassword = document.getElementById('btnPortalUpdatePassword');
    if (btnPortalUpdatePassword) btnPortalUpdatePassword.onclick = function () {
      const pw = (document.getElementById('portalLinkNewPassword') && document.getElementById('portalLinkNewPassword').value) || '';
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.updatePassword) window.AndroidBridge.updatePassword(pw);
    };
    const btnPortalSendPhoneLink = document.getElementById('btnPortalSendPhoneLink');
    if (btnPortalSendPhoneLink) btnPortalSendPhoneLink.onclick = function () {
      const ph = (document.getElementById('portalLinkPhone') && document.getElementById('portalLinkPhone').value || '').trim();
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.sendPhoneLinkCode) window.AndroidBridge.sendPhoneLinkCode(ph);
    };
    const btnPortalVerifyPhoneLink = document.getElementById('btnPortalVerifyPhoneLink');
    if (btnPortalVerifyPhoneLink) btnPortalVerifyPhoneLink.onclick = function () {
      const code = (document.getElementById('portalLinkPhoneCode') && document.getElementById('portalLinkPhoneCode').value || '').trim();
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.verifyPhoneLinkCode) window.AndroidBridge.verifyPhoneLinkCode(code);
    };
    const btnPortalUnlinkPhone = document.getElementById('btnPortalUnlinkPhone');
    if (btnPortalUnlinkPhone) btnPortalUnlinkPhone.onclick = function () {
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.unlinkProvider) window.AndroidBridge.unlinkProvider('phone');
    };
    document.querySelectorAll('[data-portal-auth-mode]').forEach(function (b) {
      b.onclick = function () {
        const em = document.getElementById('portalAuthEmail');
        if (em) state.portalAuthEmailVal = em.value || '';
        state.portalAuthMode = b.getAttribute('data-portal-auth-mode') === 'signup' ? 'signup' : 'signin';
        state.portalAuthError = ''; refreshAuthUi();
      };
    });
    const btnPortalAuthPwEye = document.getElementById('btnPortalAuthPwEye');
    if (btnPortalAuthPwEye) btnPortalAuthPwEye.onclick = function () {
      const inp = document.getElementById('portalAuthPassword');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btnPortalAuthPwEye.textContent = show ? fn.t('Hide', 'छिपाएँ') : fn.t('Show', 'दिखाएँ');
    };
    const btnPortalAuthSubmit = document.getElementById('btnPortalAuthSubmit');
    if (btnPortalAuthSubmit) btnPortalAuthSubmit.onclick = function () {
      if (!state.portalGuardianConsentChecked) { state.portalAuthError = fn.t('Please confirm 18+ / parent-guardian consent first.', 'कृपया पहले 18+ / अभिभावक अनुमति पर टिक करें।'); refreshAuthUi(); return; }
      const emEl = document.getElementById('portalAuthEmail');
      const pwEl = document.getElementById('portalAuthPassword');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      const pwVal = pwEl ? String(pwEl.value || '') : '';
      state.portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { state.portalAuthError = fn.t('Please enter a valid email address.', 'कृपया सही ईमेल डालें।'); refreshAuthUi(); return; }
      if (state.portalAuthMode === 'signup' && pwVal.length < 6) { state.portalAuthError = fn.t('Password must be at least 6 characters.', 'पासवर्ड कम से कम 6 अक्षर का होना चाहिए।'); refreshAuthUi(); return; }
      if (!pwVal) { state.portalAuthError = fn.t('Please enter your password.', 'कृपया अपना पासवर्ड डालें।'); refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; refreshAuthUi();
      const bridge = window.AndroidBridge || {};
      if (state.portalAuthMode === 'signup' && bridge.requestEmailPasswordSignUp) bridge.requestEmailPasswordSignUp(emailVal, pwVal);
      else if (bridge.requestEmailPasswordSignIn) bridge.requestEmailPasswordSignIn(emailVal, pwVal);
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Email sign-in is available inside the Android app.', 'ईमेल साइन इन Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };
    const btnPortalAuthForgot = document.getElementById('btnPortalAuthForgot');
    if (btnPortalAuthForgot) btnPortalAuthForgot.onclick = function () {
      const emEl = document.getElementById('portalAuthEmail');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      state.portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { state.portalAuthError = fn.t('Pehle email address dalo, phir Forgot Password dabao.', 'पहले ईमेल डालो, फिर Forgot Password दबाओ।'); state.portalAuthNotice = ''; refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.sendPasswordResetEmail) window.AndroidBridge.sendPasswordResetEmail(emailVal);
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Password reset is available inside the Android app.', 'पासवर्ड रीसेट Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };
    const portalPhoneSendHandler = function () {
      const phEl = document.getElementById('portalAuthPhone');
      const phoneVal = phEl ? String(phEl.value || '').trim() : '';
      state.portalPhoneNumberVal = phoneVal;
      const digits = phoneVal.replace(/[^0-9+]/g, '');
      if (digits.length < 10) { state.portalAuthError = fn.t('Sahi mobile number dalen — jaise +91 98765 43210.', 'सही मोबाइल नंबर डालें — जैसे +91 98765 43210।'); state.portalAuthNotice = ''; refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.requestPhoneSendCode) window.AndroidBridge.requestPhoneSendCode(phoneVal);
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Mobile OTP is available inside the Android app.', 'मोबाइल OTP Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };
    const btnPortalPhoneSend = document.getElementById('btnPortalPhoneSend');
    if (btnPortalPhoneSend) btnPortalPhoneSend.onclick = portalPhoneSendHandler;
    const btnPortalPhoneResend = document.getElementById('btnPortalPhoneResend');
    if (btnPortalPhoneResend) btnPortalPhoneResend.onclick = portalPhoneSendHandler;
    const btnPortalPhoneVerify = document.getElementById('btnPortalPhoneVerify');
    if (btnPortalPhoneVerify) btnPortalPhoneVerify.onclick = function () {
      const codeEl = document.getElementById('portalAuthPhoneCode');
      const codeVal = codeEl ? String(codeEl.value || '').trim() : '';
      if (codeVal.length < 4) { state.portalAuthError = fn.t('Sahi OTP dalen.', 'सही OTP डालें।'); state.portalAuthNotice = ''; refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.requestPhoneVerifyCode) window.AndroidBridge.requestPhoneVerifyCode(codeVal);
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Mobile OTP is available inside the Android app.', 'मोबाइल OTP Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };
    const btnPortalEmailLink = document.getElementById('btnPortalEmailLink');
    if (btnPortalEmailLink) btnPortalEmailLink.onclick = function () {
      const emEl = document.getElementById('portalAuthEmail');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      state.portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { state.portalAuthError = fn.t('Please enter a valid email address.', 'कृपया सही ईमेल डालें।'); state.portalAuthNotice = ''; refreshAuthUi(); return; }
      state.portalAuthBusy = true; state.portalAuthError = ''; state.portalAuthNotice = ''; refreshAuthUi();
      if (window.AndroidBridge && window.AndroidBridge.requestEmailLinkSignIn) window.AndroidBridge.requestEmailLinkSignIn(emailVal);
      else { state.portalAuthBusy = false; state.portalAuthError = fn.t('Email link is available inside the Android app.', 'ईमेल लिंक Android ऐप के अंदर उपलब्ध है।'); refreshAuthUi(); }
    };

    // Dual OTP handlers (Email OTP + WhatsApp Quick-Verify / Cloud API)
    document.querySelectorAll('[data-portal-dual-otp-tab]').forEach(function (btn) {
      btn.onclick = function () {
        state.portalDualOtpTab = this.getAttribute('data-portal-dual-otp-tab') || 'email';
        state.portalDualOtpStatus = '';
        refreshAuthUi();
      };
    });
    const btnDualEmailSend = document.getElementById('btnPortalDualSendEmailOtp');
    if (btnDualEmailSend) btnDualEmailSend.onclick = function () {
      const email = String((document.getElementById('inpPortalDualOtpEmail') && document.getElementById('inpPortalDualOtpEmail').value) || '').trim().toLowerCase();
      state.portalDualOtpEmailVal = email;
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        state.portalDualOtpStatus = fn.t('Enter a valid email address.', 'मान्य ईमेल पता डालें।');
        refreshAuthUi();
        return;
      }
      let code = '';
      for (let i = 0; i < 6; i++) code += String(portalCryptoRandomInt(10));
      const expiresAtMs = Date.now() + 10 * 60 * 1000;
      fn.sha256HexPortal(email + ':' + code).then(function (hash) {
        savePortalPendingOtp({ identifier: email, channel: 'email', codeHash: hash, expiresAtMs: expiresAtMs, attemptsLeft: 5 });
        state.portalDualOtpExpiresAt = expiresAtMs;
        state.portalDualOtpStatus = fn.t('📧 6-digit Email OTP prepared (valid 10 min). Opening mail app…', '📧 6-अंकीय Email OTP तैयार है (10 मिनट मान्य)। मेल ऐप खुल रहा है…');
        refreshAuthUi();
        try {
          const sub = encodeURIComponent('Your AbhyasOS verification code');
          const bod = encodeURIComponent(`Your AbhyasOS verification code is: ${code}. Valid for 10 minutes.`);
          window.location.href = `mailto:${email}?subject=${sub}&body=${bod}`;
        } catch (_e) {}
      });
    };
    const btnDualEmailLink = document.getElementById('btnPortalDualEmailLink');
    if (btnDualEmailLink) btnDualEmailLink.onclick = function () {
      const email = String((document.getElementById('inpPortalDualOtpEmail') && document.getElementById('inpPortalDualOtpEmail').value) || '').trim();
      state.portalDualOtpEmailVal = email;
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        state.portalDualOtpStatus = fn.t('Enter a valid email address.', 'मान्य ईमेल पता डालें।');
        refreshAuthUi();
        return;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.requestEmailLinkSignIn === 'function') {
        state.portalAuthBusy = true;
        window.AndroidBridge.requestEmailLinkSignIn(email);
        state.portalDualOtpStatus = fn.t('Verification email link requested…', 'सत्यापन ईमेल लिंक भेजा जा रहा है…');
      } else {
        state.portalDualOtpStatus = fn.t('Email link requires Android Firebase bridge.', 'ईमेल लिंक Android ऐप में उपलब्ध है।');
      }
      refreshAuthUi();
    };
    const btnDualEmailVerify = document.getElementById('btnPortalDualVerifyEmailOtp');
    if (btnDualEmailVerify) btnDualEmailVerify.onclick = function () {
      const email = String((document.getElementById('inpPortalDualOtpEmail') && document.getElementById('inpPortalDualOtpEmail').value) || '').trim().toLowerCase();
      const code = String((document.getElementById('inpPortalDualOtpCode') && document.getElementById('inpPortalDualOtpCode').value) || '').trim();
      verifyPortalPendingOtp(email, code).then(function (res) {
        if (res.ok) {
          try { localStorage.setItem('abhyasos.emailVerified.v1', '1'); } catch (_e) {}
          state.portalDualOtpExpiresAt = 0;
          state.portalDualOtpStatus = `✓ Email OTP verified: ${res.identifier}`;
          fn.showPortalToast(state.portalDualOtpStatus, 'ok');
        } else {
          state.portalDualOtpStatus = res.msg;
        }
        refreshAuthUi();
      });
    };
    const btnDualWaSend = document.getElementById('btnPortalDualSendWaOtp');
    if (btnDualWaSend) btnDualWaSend.onclick = function () {
      const rawPhone = String((document.getElementById('inpPortalDualOtpPhone') && document.getElementById('inpPortalDualOtpPhone').value) || '').trim();
      state.portalDualOtpPhoneVal = rawPhone;
      const digits = normalizePortalOtpPhone(rawPhone);
      if (digits.length < 11 || digits.length > 15) {
        state.portalDualOtpStatus = fn.t('Enter a valid 10-digit mobile number.', 'सही 10-अंकीय मोबाइल नंबर डालें।');
        refreshAuthUi();
        return;
      }
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let token = '';
      for (let i = 0; i < 8; i++) token += alphabet.charAt(portalCryptoRandomInt(alphabet.length));
      const expiresAtMs = Date.now() + 10 * 60 * 1000;
      fn.sha256HexPortal(digits + ':' + token).then(function (hash) {
        savePortalPendingOtp({ identifier: digits, channel: 'whatsapp', codeHash: hash, expiresAtMs: expiresAtMs, attemptsLeft: 5 });
        state.portalDualOtpExpiresAt = expiresAtMs;
        const waCfg = state.portalWaCloudConfig || {};
        const authCfg = state.portalAuthSettings || fn.DEFAULT_PORTAL_AUTH_SETTINGS;
        const deepLink = `https://wa.me/${digits}?text=${encodeURIComponent(`Your AbhyasOS verification token is: ${token}. Valid for 10 minutes.`)}`;
        if (authCfg.whatsappProvider === 'webhook' && authCfg.whatsappWebhookUrl) {
          fetch(authCfg.whatsappWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: digits, code: token, templateName: authCfg.whatsappTemplateName })
          }).then(function (r) {
            state.portalDualOtpStatus = r.ok
              ? fn.t('💬 WhatsApp OTP sent via Webhook (valid 10 min).', '💬 WhatsApp OTP भेज दिया गया है (10 मिनट मान्य)।')
              : fn.t('💬 Opening WhatsApp Quick-Verify…', '💬 WhatsApp Quick-Verify खुल रहा है…');
            if (!r.ok) try { window.open(deepLink, '_blank'); } catch (_e) {}
            refreshAuthUi();
          }).catch(function () {
            state.portalDualOtpStatus = fn.t('💬 Opening WhatsApp Quick-Verify…', '💬 WhatsApp Quick-Verify खुल रहा है…');
            try { window.open(deepLink, '_blank'); } catch (_e) {}
            refreshAuthUi();
          });
          return;
        }
        if (waCfg.enabled && waCfg.phoneNumberId && waCfg.accessToken) {
          fetch(`https://graph.facebook.com/v21.0/${waCfg.phoneNumberId}/messages`, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + waCfg.accessToken, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: digits,
              type: 'template',
              template: {
                name: waCfg.templateName || 'abhyasos_otp',
                language: { code: waCfg.languageCode || 'en_US' },
                components: [{ type: 'body', parameters: [{ type: 'text', text: token }] }]
              }
            })
          }).then(function (r) {
            state.portalDualOtpStatus = r.ok
              ? `💬 WhatsApp Cloud API sent token ${token} (10m valid).`
              : `💬 Quick-Verify fallback: send token ${token} via WhatsApp.`;
            if (!r.ok) try { window.open(deepLink, '_blank'); } catch (_e) {}
            refreshAuthUi();
          }).catch(function () {
            state.portalDualOtpStatus = `💬 Quick-Verify fallback: send token ${token} via WhatsApp.`;
            try { window.open(deepLink, '_blank'); } catch (_e) {}
            refreshAuthUi();
          });
          return;
        }
        state.portalDualOtpStatus = `💬 WhatsApp Quick-Verify opened — send & enter token ${token} (10m valid).`;
        try { window.open(deepLink, '_blank'); } catch (_e) {}
        refreshAuthUi();
      });
    };
    const btnDualWaVerify = document.getElementById('btnPortalDualVerifyWaOtp');
    if (btnDualWaVerify) btnDualWaVerify.onclick = function () {
      const rawPhone = String((document.getElementById('inpPortalDualOtpPhone') && document.getElementById('inpPortalDualOtpPhone').value) || '').trim();
      const digits = normalizePortalOtpPhone(rawPhone);
      const code = String((document.getElementById('inpPortalDualOtpWaCode') && document.getElementById('inpPortalDualOtpWaCode').value) || '').trim();
      verifyPortalPendingOtp(digits, code).then(function (res) {
        if (res.ok) {
          try { localStorage.setItem('abhyasos.verifiedPhone.v1', res.identifier); } catch (_e) {}
          state.portalDualOtpExpiresAt = 0;
          state.portalDualOtpStatus = `✓ WhatsApp verified: +${res.identifier}`;
          fn.showPortalToast(state.portalDualOtpStatus, 'ok');
        } else {
          state.portalDualOtpStatus = res.msg;
        }
        refreshAuthUi();
      });
    };
  }

  const api = {
    formatPortalLiveRemaining,
    dismissPortalLivePopup,
    maybeTriggerPortalLivePopup,
    requestPortalCommunitySync,
    requestPortalLeaderboard,
    openPortalLeaderboard,
    buildPortalLiveEventLaunchPayload,
    renderPortalLiveTestPopupHtml,
    renderPortalDualOtpCardHtml,
    renderPortalAuthModalHtml,
    normalizePortalOtpPhone,
    portalOtpSlotKey,
    portalCryptoRandomInt,
    savePortalPendingOtp,
    readPortalPendingOtp,
    verifyPortalPendingOtp,
    bindPortalAuthModalEvents,
  };
  ctx.registerFn(api);
  return api;
}
