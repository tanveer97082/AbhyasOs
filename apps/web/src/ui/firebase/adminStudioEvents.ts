import { esc } from '@shared/utils/mathSanitizer';
import { formatFirestoreErrorForUser, type UserRole } from '../../services/masterFirebase';
import type { FirebaseCloudEventsDeps } from './types';

export function bindAdminStudioEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    renderApp,
    loadAdminUsersPageAt,
    closeVaultInspectorCleanly,
  } = deps;

  // Pan-India Admin Dashboard & Live Student Vault Inspector controls
  const closeAdminAll = async () => {
    await closeVaultInspectorCleanly();
    state.fb.adminModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseAdminDashboard')?.addEventListener('click', () => {
    void closeAdminAll();
  });
  document.getElementById('adminDashBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      void closeAdminAll();
    }
  });
  const inpAdminEmail = document.getElementById('inpAdminEmailSearch') as HTMLInputElement | null;
  inpAdminEmail?.addEventListener('input', () => {
    state.fb.adminEmailFilter = inpAdminEmail.value;
  });
  const selAdminDist = document.getElementById('selAdminDistrict') as HTMLSelectElement | null;
  selAdminDist?.addEventListener('change', () => {
    state.fb.adminDistrictFilter = selAdminDist.value;
  });
  const selAdminRole = document.getElementById('selAdminRole') as HTMLSelectElement | null;
  selAdminRole?.addEventListener('change', () => {
    state.fb.adminRoleFilter = selAdminRole.value as UserRole | 'all';
  });
  document.getElementById('btnAdminApplyFilters')?.addEventListener('click', () => {
    state.fb.adminCursorStack = [null];
    void loadAdminUsersPageAt(0);
  });
  document.getElementById('btnAdminRetryUsers')?.addEventListener('click', () => {
    void loadAdminUsersPageAt(state.fb.adminPageIndex || 0);
  });
  document.getElementById('btnGenUninstallApproval')?.addEventListener('click', async () => {
    const out = document.getElementById('adminApprovalOut');
    const uid =
      (document.getElementById('inpAdminApprovalUid') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!out) return;
    if (!uid) {
      out.textContent = 'Student UID daalo pehle.';
      return;
    }
    const { deriveUninstallApprovalCode } = await import('../../services/uninstallProtectionService');
    const code = await deriveUninstallApprovalCode(uid);
    out.textContent = `🔑 Approval code for ${uid}: ${code} (aaj valid)`;
  });

  // --- Firebase Studio: rules editor/deploy, DB explorer, health monitor ---
  const studioLog = (line: string) => {
    const el = document.getElementById('firebaseDeployLog') as HTMLPreElement | null;
    if (el) el.textContent = `${el.textContent || ''}${new Date().toLocaleTimeString()}  ${line}\n`;
  };
  const applyRulesTemplate = async () => {
    const key =
      (document.getElementById('selRulesTemplate') as HTMLSelectElement | null)?.value || 'strict';
    const svc = await import('../../services/firebaseStudioService');
    const tpl = svc.RULES_TEMPLATES[key];
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    if (tpl && ta) ta.value = tpl;
  };
  document.getElementById('selRulesTemplate')?.addEventListener('change', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnApplyRulesTemplate')?.addEventListener('click', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnSaveDeployRules')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    const text = ta?.value || '';
    if (!text.trim()) {
      if (st) st.textContent = 'Rules text khaali hai.';
      return;
    }
    const svc = await import('../../services/firebaseStudioService');
    const hash = svc.simpleTextHash(text);
    const cmd = `npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID || '<project-id>'}`;
    studioLog(`$ save rules draft (hash ${hash}, ${text.length} chars)`);
    studioLog('$ npm run deploy:rules   # firebase deploy --only firestore:rules');
    try {
      await svc.updateFirebaseDeployStatus(state.fb.profile, {
        status: 'deploy_requested',
        rulesHash: hash,
        rulesText: text,
        command: cmd,
      });
      studioLog('✓ Draft saved to Firestore system_config/firebase_status (status=deploy_requested)');
      studioLog(`$ ${cmd}`);
      studioLog('ℹ Terminal se deploy karo (repo root par) — WebView se direct CLI deploy possible nahi hai, isliye command copy karo.');
      if (st) st.textContent = `✓ Draft saved (hash ${hash}). Terminal command console me ready hai.`;
    } catch {
      studioLog('✖ Firestore status update failed — admin sign-in/network check karo.');
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnCopyDeployCommand')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const svc = await import('../../services/firebaseStudioService');
    const cmd = `npm run deploy:rules  # or: npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID}`;
    try {
      await navigator.clipboard.writeText(cmd);
      studioLog(`$ copy: ${cmd}`);
      if (st) st.textContent = '✓ Deploy command copied.';
    } catch {
      studioLog(`$ ${cmd}`);
      if (st) st.textContent = 'Clipboard unavailable — command console me dikh raha hai.';
    }
  });
  let studioDocsCache: Array<{ id: string; data: Record<string, unknown> }> = [];
  const renderStudioDocs = (filter: string) => {
    const listEl = document.getElementById('studioDocsList');
    if (!listEl) return;
    const q = filter.trim().toLowerCase();
    const rows = studioDocsCache.filter(
      (r) =>
        !q ||
        r.id.toLowerCase().includes(q) ||
        JSON.stringify(r.data).toLowerCase().includes(q),
    );
    listEl.innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<div class="focus-shield-paused-row"><span><strong>${esc(r.id)}</strong> <span class="fb-cell-sub">${esc(JSON.stringify(r.data).slice(0, 140))}</span></span><span style="display:flex;gap:6px;"><button type="button" class="btn btn-sm" data-studio-edit="${esc(r.id)}">✏️ Edit</button><button type="button" class="btn btn-sm settings-danger-btn" data-studio-delete="${esc(r.id)}">🗑️</button></span></div>`,
          )
          .join('')
      : `<div class="fb-cell-sub">Koi document nahi mila.</div>`;
  };
  const studioStatusEl = () => document.getElementById('studioStatus');
  const loadStudioDocs = async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('../../services/firebaseStudioService');
      studioDocsCache = await svc.listStudioDocuments(coll, 25);
      renderStudioDocs(
        (document.getElementById('inpStudioSearch') as HTMLInputElement | null)?.value || '',
      );
      if (st) st.textContent = `✓ ${coll}: ${studioDocsCache.length} document(s) loaded.`;
    } catch {
      if (st) st.textContent = 'Load failed — permissions/network check karo.';
    }
  };
  document.getElementById('btnStudioList')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('btnStudioSync')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('inpStudioSearch')?.addEventListener('input', (ev) => {
    renderStudioDocs((ev.currentTarget as HTMLInputElement).value);
  });
  document.getElementById('studioDocsList')?.addEventListener('click', async (ev) => {
    const target = ev.target as HTMLElement;
    const editBtn = target.closest('[data-studio-edit]') as HTMLElement | null;
    const delBtn = target.closest('[data-studio-delete]') as HTMLElement | null;
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    if (editBtn) {
      const id = editBtn.dataset.studioEdit || '';
      const row = studioDocsCache.find((r) => r.id === id);
      const idInput = document.getElementById('inpStudioDocId') as HTMLInputElement | null;
      const jsonTa = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
      if (idInput) idInput.value = id;
      if (jsonTa && row) jsonTa.value = JSON.stringify(row.data, null, 2);
      return;
    }
    if (delBtn) {
      const id = delBtn.dataset.studioDelete || '';
      const st = studioStatusEl();
      try {
        const svc = await import('../../services/firebaseStudioService');
        await svc.deleteStudioDocument(coll, id);
        if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      } catch {
        if (st) st.textContent = 'Delete failed — permissions check karo.';
      }
      void loadStudioDocs();
    }
  });
  document.getElementById('btnStudioSaveDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('object required');
      }
      const svc = await import('../../services/firebaseStudioService');
      await svc.saveStudioDocument(coll, id, data);
      if (st) st.textContent = `✓ Saved ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Save failed — valid JSON object + doc id chahiye.';
    }
  });
  document.getElementById('btnStudioDeleteDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!id) {
      if (st) st.textContent = 'Doc ID dalo pehle.';
      return;
    }
    try {
      const svc = await import('../../services/firebaseStudioService');
      await svc.deleteStudioDocument(coll, id);
      if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Delete failed — permissions check karo.';
    }
  });
  document.getElementById('btnStudioExport')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('../../services/firebaseStudioService');
      const qb = await import('../../services/questionBankService');
      const text = await svc.exportStudioCollection(coll);
      qb.downloadTextFile(`abhyasos_${coll}_export.json`, text, 'application/json');
      if (st) st.textContent = `✓ ${coll} export download ho gaya.`;
    } catch {
      if (st) st.textContent = 'Export failed — permissions/network check karo.';
    }
  });
  document.getElementById('fileStudioSeed')?.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    const txt = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
    if (file && txt) txt.value = await file.text();
  });
  document.getElementById('btnStudioSeed')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const svc = await import('../../services/firebaseStudioService');
      const count = await svc.seedStudioCollection(coll, text);
      if (st) st.textContent = `✓ Seed complete: ${count} document(s) into ${coll}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Seed failed — valid JSON array/map chahiye.';
    }
  });
  const studioHealthEl = document.getElementById('studioHealth');
  if (studioHealthEl && !studioHealthEl.dataset.loaded) {
    studioHealthEl.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../../services/firebaseStudioService');
        const ping = await svc.pingFirestore();
        const storage = await svc.getStorageEstimate();
        const authSvc = await import('../../services/authConfigService');
        const auth = await authSvc.loadAuthSettings();
        studioHealthEl.textContent = `🔥 Project: ${svc.FIREBASE_PROJECT_ID || '—'} · Firestore ping: ${ping.ok ? `${ping.latencyMs}ms ✓` : `FAILED ${ping.error || ''}`} · Google: ${auth.googleAuthEnabled ? 'ON' : 'OFF'} · Email: ${auth.emailAuthEnabled ? 'ON' : 'OFF'} · WhatsApp OTP: ${auth.whatsappOtpEnabled ? 'ON' : 'OFF'}${storage ? ` · Storage: ${Math.round(storage.usageBytes / 1024)}KB / ${Math.max(1, Math.round(storage.quotaBytes / 1024 / 1024))}MB (${storage.usagePercent}%)` : ''}`;
      } catch {
        studioHealthEl.textContent = 'Health check failed.';
      }
    })();
  }
  // --- Role & Permission Architect + View-As delegation ---
  document.getElementById('btnCreateCustomRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const permissions = {} as Record<string, boolean>;
    document
      .querySelectorAll<HTMLInputElement>('input[name="rolePerm"]:checked')
      .forEach((el) => {
        permissions[el.value] = true;
      });
    try {
      const svc = await import('../../services/roleBuilderService');
      const roleId = await svc.createCustomRole(state.fb.profile, {
        name: val('inpNewRoleName'),
        icon: val('inpNewRoleIcon') || '🎭',
        color: val('selNewRoleColor') || '#7C3AED',
        trackScope: val('selNewRoleTrack') || 'All',
        permissions: permissions as never,
      });
      if (st) st.textContent = `✓ Custom role created: ${roleId}`;
      renderApp();
    } catch (err) {
      if (st) {
        st.textContent = formatFirestoreErrorForUser(
          err,
          'Role create failed — admin sign-in check karo.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      }
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-delete-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const st = document.getElementById('roleBuilderStatus');
      try {
        const svc = await import('../../services/roleBuilderService');
        await svc.deleteCustomRole(state.fb.profile, btn.dataset.deleteRole || '');
        if (st) st.textContent = '✓ Custom role deleted.';
        renderApp();
      } catch {
        if (st) st.textContent = 'Delete failed — admin rights check karo.';
      }
    });
  });
  document.getElementById('btnAssignRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const uid =
      (document.getElementById('inpAssignUid') as HTMLInputElement | null)?.value.trim() || '';
    const selected =
      (document.getElementById('selAssignRole') as HTMLSelectElement | null)?.value || '';
    const roleId = selected.startsWith('custom:') ? selected.slice('custom:'.length) : selected;
    try {
      const svc = await import('../../services/roleBuilderService');
      await svc.assignRoleToUser(state.fb.profile, uid, roleId);
      if (st) st.textContent = `✓ Role "${roleId}" assigned to ${uid}.`;
    } catch {
      if (st) st.textContent = 'Assign failed — UID/existence aur admin rights check karo.';
    }
  });
  document.getElementById('btnSaveViewAsPolicy')?.addEventListener('click', async () => {
    const st = document.getElementById('rolePolicyStatus');
    const gather = (attr: string) =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(`input[${attr}]:checked`),
      ).map((el) => el.value);
    try {
      const svc = await import('../../services/roleBuilderService');
      await svc.saveViewAsPolicy(state.fb.profile, {
        ownerOnlyRoles: ['owner'],
        adminAllowedViewAs: gather('data-viewas-admin'),
        testerAllowedViewAs: gather('data-viewas-tester'),
      });
      if (st) st.textContent = '✓ View-As delegation saved (app_config/view_as_policy).';
    } catch {
      if (st) st.textContent = 'Save failed — sirf Owner (bootstrap admin) ye badal sakta hai.';
    }
  });
  const policyFirstBox = document.querySelector<HTMLInputElement>('[data-viewas-admin]');
  if (policyFirstBox && !policyFirstBox.dataset.loaded) {
    policyFirstBox.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../../services/roleBuilderService');
        const policy = await svc.loadViewAsPolicy();
        const applyChecked = (attr: string, allowed: string[]) => {
          document
            .querySelectorAll<HTMLInputElement>(`input[${attr}]`)
            .forEach((el) => {
              el.checked = allowed.includes(el.value);
            });
        };
        applyChecked('data-viewas-admin', policy.adminAllowedViewAs);
        applyChecked('data-viewas-tester', policy.testerAllowedViewAs);
      } catch {
        // leave checkboxes at rendered defaults
      }
    })();
  }
}
