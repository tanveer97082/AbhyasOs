import type { FirebaseCloudEventsDeps } from './types';

export function bindAdminAuthOtpEvents(deps: FirebaseCloudEventsDeps): void {
  const { state, renderApp } = deps;

  document.getElementById('btnSaveWaCloudConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('waCloudStatus');
    const { setWhatsAppCloudApiConfig } = await import('../../services/otpVerificationService');
    const saved = setWhatsAppCloudApiConfig({
      enabled:
        (document.getElementById('chkWaCloudEnabled') as HTMLInputElement | null)?.checked ??
        false,
      phoneNumberId:
        (document.getElementById('inpWaPhoneNumberId') as HTMLInputElement | null)?.value.trim() ||
        '',
      accessToken:
        (document.getElementById('inpWaAccessToken') as HTMLInputElement | null)?.value.trim() ||
        '',
      templateName:
        (document.getElementById('inpWaTemplateName') as HTMLInputElement | null)?.value.trim() ||
        'abhyasos_otp',
    });
    if (st) {
      st.textContent = saved.enabled
        ? '✓ WhatsApp Cloud API ON — OTP templates ab directly fire honge (config is device par saved).'
        : 'WhatsApp Cloud API OFF — zero-cost wa.me deep-link active hai.';
    }
  });
  // --- Uninstall Control queue actions + Cloud OTP config (Firestore) ---
  const runUninstallAdminAction = async (
    uid: string,
    status: 'approved' | 'disapproved' | 'admin_released',
  ) => {
    const caller = state.fb.profile;
    if (!caller || !uid) return;
    const message =
      (document.getElementById('inpUninstallAdminMsg') as HTMLInputElement | null)?.value.trim() ||
      '';
    const svc = await import('../../services/uninstallCloudService');
    try {
      await svc.setUninstallLockStatusAsAdmin(caller, uid, status, message);
      state.fb.adminToast =
        status === 'disapproved'
          ? `Uninstall request disapproved for ${uid}.`
          : `Uninstall lock ${status} for ${uid} — student device par popup jayega.`;
    } catch {
      state.fb.adminToast = 'Action failed — network/admin rights check karo.';
    }
    renderApp();
  };
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallApprove || '', 'approved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-disapprove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallDisapprove || '', 'disapproved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-release]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallRelease || '', 'admin_released');
    });
  });
  document.getElementById('btnBulkReleaseUninstall')?.addEventListener('click', async () => {
    const caller = state.fb.profile;
    if (!caller) return;
    const svc = await import('../../services/uninstallCloudService');
    const uids = state.fb.adminUsers.map((u) => u.uid);
    const released = await svc.bulkReleaseUninstallLocksAsAdmin(caller, uids);
    state.fb.adminToast = `✓ Bulk release: ${released}/${uids.length} student(s) ka lock hata diya.`;
    renderApp();
  });
  document.getElementById('btnSaveCloudOtpConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('cloudOtpStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | null)?.value.trim() || '';
    try {
      const svc = await import('../../services/otpService');
      await svc.saveWhatsAppCloudConfig(state.fb.profile, {
        enabled: (document.getElementById('chkCloudEnabled') as HTMLInputElement | null)?.checked ?? false,
        phoneNumberId: val('inpCloudPhoneNumberId'),
        whatsappBusinessAccountId: val('inpCloudWabaId'),
        accessToken: val('inpCloudAccessToken'),
        templateName: val('inpCloudTemplateName') || 'abhyasos_otp',
        languageCode: 'en_US',
      });
      if (st) st.textContent = '✓ Saved to Firestore system_config/whatsapp_cloud — sab students par lagu.';
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  // --- Auth & OTP Gateway (app_config/auth_settings, realtime) ---
  const readAuthGatewayForm = () => ({
    whatsappOtpEnabled:
      (document.getElementById('chkAuthWhatsappEnabled') as HTMLInputElement | null)?.checked ??
      false,
    emailAuthEnabled:
      (document.getElementById('chkAuthEmailEnabled') as HTMLInputElement | null)?.checked ??
      true,
    googleAuthEnabled:
      (document.getElementById('chkAuthGoogleEnabled') as HTMLInputElement | null)?.checked ??
      true,
    whatsappProvider: (
      (document.getElementById('selAuthWaProvider') as HTMLSelectElement | null)?.value ===
      'webhook'
        ? 'webhook'
        : 'meta_cloud_api'
    ) as 'meta_cloud_api' | 'webhook',
    whatsappPhoneNumberId:
      (document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null)?.value.trim() ||
      '',
    whatsappTemplateName:
      (document.getElementById('inpAuthWaTemplate') as HTMLInputElement | null)?.value.trim() ||
      'abhyasos_otp_verify',
    whatsappWebhookUrl:
      (document.getElementById('inpAuthWaWebhook') as HTMLInputElement | null)?.value.trim() ||
      '',
  });
  document.getElementById('btnSaveAuthSettings')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    try {
      const svc = await import('../../services/authConfigService');
      await svc.saveAuthSettings(state.fb.profile, readAuthGatewayForm());
      if (st) {
        st.textContent =
          '✓ Saved to app_config/auth_settings — sab student devices par live sync hoga (WhatsApp card auto show/hide).';
      }
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnTestWhatsAppOtp')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    const phone =
      (document.getElementById('inpTestWaPhone') as HTMLInputElement | null)?.value.trim() || '';
    if (!st) return;
    if (!phone) {
      st.textContent = 'Test phone number dalo pehle.';
      return;
    }
    const testCode = String(Math.floor(100000 + Math.random() * 900000));
    const form = readAuthGatewayForm();
    const authSvc = await import('../../services/authConfigService');
    const gateway = await authSvc.deliverWhatsAppOtpViaGateway(
      { ...form, whatsappOtpEnabled: true },
      phone,
      testCode,
    );
    if (gateway.ok) {
      st.textContent = `✓ Test WhatsApp OTP bhej diya — code ${testCode}`;
      return;
    }
    // 10s timeout via AbortController so the test doesn't hang indefinitely
    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 10_000);
    const otpSvc = await import('../../services/otpVerificationService');
    let cloud: Awaited<ReturnType<typeof import('../../services/otpService')['loadWhatsAppCloudConfig']>> = null;
    let workerSent: { ok: boolean; reason?: string } | null = null;
    try {
      const { loadWhatsAppCloudConfig, sendWhatsAppOtpViaWorker } = await import('../../services/otpService');
      cloud = await loadWhatsAppCloudConfig();
      workerSent = await sendWhatsAppOtpViaWorker(phone, testCode, {
        phoneNumberId: form.whatsappPhoneNumberId || cloud?.phoneNumberId,
        templateName: form.whatsappTemplateName || cloud?.templateName,
      });
      if (workerSent.ok) {
        st.textContent = `✓ Test OTP Worker (META_WHATSAPP_TOKEN) se bhej diya — code ${testCode}`;
        return;
      }
    } catch {
      // timeout or fetch error — wa.me fallback active
    } finally {
      clearTimeout(timeoutId);
    }
    const cfg = cloud
      ? {
          enabled: true,
          phoneNumberId: cloud.phoneNumberId,
          accessToken: cloud.accessToken,
          templateName: form.whatsappTemplateName || cloud.templateName,
        }
      : otpSvc.getWhatsAppCloudApiConfig();
    const sent = await otpSvc.deliverViaWhatsAppCloudApi(phone, testCode, cfg);
    st.textContent = sent.ok
      ? `✓ Test OTP Cloud API se bhej diya — code ${testCode}`
      : `✖ Test bhej nahi paye: ${gateway.reason || ''} ${workerSent?.reason || ''} ${sent.reason || ''} — wa.me fallback student UI me active rahega.`;
  });

  const setInputVal = (id: string, value: string) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.value = value;
  };
  const setInputChecked = (id: string, value: boolean) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.checked = value;
  };

  const authPhoneInput = document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null;
  if (authPhoneInput && !authPhoneInput.dataset.loaded) {
    authPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../../services/authConfigService');
        const cfg = await svc.loadAuthSettings();
        setInputChecked('chkAuthWhatsappEnabled', cfg.whatsappOtpEnabled);
        setInputChecked('chkAuthEmailEnabled', cfg.emailAuthEnabled);
        setInputChecked('chkAuthGoogleEnabled', cfg.googleAuthEnabled);
        setInputVal('inpAuthWaPhoneId', cfg.whatsappPhoneNumberId);
        setInputVal('inpAuthWaTemplate', cfg.whatsappTemplateName);
        setInputVal('inpAuthWaWebhook', cfg.whatsappWebhookUrl);
        const providerEl = document.getElementById('selAuthWaProvider') as HTMLSelectElement | null;
        if (providerEl) providerEl.value = cfg.whatsappProvider;
      } catch {
        // leave form at defaults — Email/Google defaults remain active
      }
    })();
  }
  const cloudPhoneInput = document.getElementById('inpCloudPhoneNumberId') as HTMLInputElement | null;
  if (cloudPhoneInput && !cloudPhoneInput.dataset.loaded) {
    cloudPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../../services/otpService');
        const cfg = await svc.loadWhatsAppCloudConfig();
        if (!cfg) return;
        cloudPhoneInput.value = cfg.phoneNumberId;
        setInputVal('inpCloudWabaId', cfg.whatsappBusinessAccountId);
        setInputVal('inpCloudAccessToken', cfg.accessToken);
        setInputVal('inpCloudTemplateName', cfg.templateName);
        setInputChecked('chkCloudEnabled', cfg.enabled);
      } catch {
        // leave form blank — fallback deep-link remains active
      }
    })();
  }
}
