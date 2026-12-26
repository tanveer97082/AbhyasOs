import type { FeatureGrantMap } from '@shared/utils/featureEntitlementsShared';
import { APP_FEATURES_CATALOG, type AppFeatureId } from '../../services/featureControlService';
import { formatFirestoreErrorForUser, type UserRole } from '../../services/masterFirebase';
import * as vaultAndAuthSyncMod from '../../services/vaultAndAuthSync';
import type { FirebaseCloudEventsDeps } from './types';

export function bindAdminContentAndUsersEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    loadAdminUsersPageAt,
    closeVaultInspectorCleanly,
  } = deps;

  // --- Admin Workspace panels: Questions / Mega Test / Alerts / AI Generator ---
  type QBValid = Awaited<
    ReturnType<typeof import('../../services/questionBankService').validateQuestions>
  >['valid'];
  let pendingBankQuestions: QBValid | null = null;
  const qbStatusEl = (id: string) => document.getElementById(id);
  const qbSelectValue = (id: string) =>
    (document.getElementById(id) as HTMLSelectElement | null)?.value || '';
  const runBankValidation = async (text: string, statusId: string, publishBtnId: string) => {
    const st = qbStatusEl(statusId);
    const btn = document.getElementById(publishBtnId) as HTMLButtonElement | null;
    const qb = await import('../../services/questionBankService');
    const trimmed = text.trim();
    const result =
      trimmed.startsWith('[') || trimmed.startsWith('{')
        ? (() => {
            try {
              return qb.validateQuestions(JSON.parse(trimmed));
            } catch {
              return { valid: [] as QBValid, errors: ['JSON parse failed — brackets/quotes check karo.'] };
            }
          })()
        : qb.validateCsvQuestions(trimmed);
    pendingBankQuestions = result.valid.length ? result.valid : null;
    if (btn) btn.disabled = !pendingBankQuestions;
    if (st) {
      st.textContent = result.errors.length
        ? `✓ ${result.valid.length} valid · ✖ ${result.errors.length} error(s): ${result.errors.slice(0, 4).join(' | ')}`
        : `✓ All ${result.valid.length} question(s) valid — publish karne ke liye ready.`;
    }
    return result;
  };
  const publishPendingBank = async (statusId: string, publishBtnId: string, kindLabel: string) => {
    if (!pendingBankQuestions?.length) return;
    const qb = await import('../../services/questionBankService');
    const total = qb.publishImportedQuestions(pendingBankQuestions);
    const st = qbStatusEl(statusId);
    if (st) st.textContent = `✓ Published ${pendingBankQuestions.length} ${kindLabel}. Bank total: ${total}.`;
    pendingBankQuestions = null;
    const btn = document.getElementById(publishBtnId) as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
  };
  const bindBankFileInput = (fileId: string, txtId: string) => {
    document.getElementById(fileId)?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      const txt = document.getElementById(txtId) as HTMLTextAreaElement | null;
      if (file && txt) txt.value = await file.text();
    });
  };
  bindBankFileInput('fileQbImport', 'txtQbImport');
  bindBankFileInput('fileAiImport', 'txtAiImport');

  const downloadSampleBank = async (format: 'json' | 'csv') => {
    const qb = await import('../../services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'Biology';
    const track = qbSelectValue('selQbTrack') || 'Class 12';
    const qs = qb.buildSampleQuestions(
      subjectSel === 'All' ? 'Biology' : subjectSel,
      track === 'All' ? 'Class 12' : track,
    );
    qb.downloadTextFile(
      `abhyasos_sample_${subjectSel.toLowerCase()}.${format}`,
      format === 'json' ? qb.questionsToJson(qs) : qb.questionsToCsv(qs),
      format === 'json' ? 'application/json' : 'text/csv',
    );
  };
  document.getElementById('btnQbSampleJson')?.addEventListener('click', () => {
    void downloadSampleBank('json');
  });
  document.getElementById('btnQbSampleCsv')?.addEventListener('click', () => {
    void downloadSampleBank('csv');
  });
  document.getElementById('btnQbExport')?.addEventListener('click', async () => {
    const qb = await import('../../services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'All';
    const track = qbSelectValue('selQbTrack') || 'All';
    const filtered = qb
      .loadImportedQuestions()
      .filter(
        (q) =>
          (subjectSel === 'All' || !q.subject || q.subject === subjectSel) &&
          (track === 'All' || !q.track || q.track === track),
      );
    const st = qbStatusEl('qbImportStatus');
    if (st) {
      st.textContent = filtered.length
        ? `Exporting ${filtered.length} filtered question(s)...`
        : 'Filtered bank khaali hai — pehle kuch questions publish karo.';
    }
    if (filtered.length) {
      qb.downloadTextFile('abhyasos_question_bank_export.json', qb.questionsToJson(filtered), 'application/json');
    }
  });
  document.getElementById('btnQbValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtQbImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'qbImportStatus', 'btnQbPublish');
  });
  document.getElementById('btnQbPublish')?.addEventListener('click', () => {
    void publishPendingBank('qbImportStatus', 'btnQbPublish', 'question(s)');
  });
  document.getElementById('btnCopyKaggleScript')?.addEventListener('click', async () => {
    const script = document.getElementById('kaggleScript')?.textContent || '';
    const st = qbStatusEl('aiImportStatus');
    try {
      await navigator.clipboard.writeText(script);
      if (st) st.textContent = '✓ Kaggle/Colab script copied — GPU notebook cell me paste karo.';
    } catch {
      if (st) st.textContent = 'Clipboard copy nahi hua — script ko manually select karke copy karo.';
    }
  });
  document.getElementById('btnAiValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtAiImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'aiImportStatus', 'btnAiPublish');
  });
  document.getElementById('btnAiPublish')?.addEventListener('click', () => {
    void publishPendingBank('aiImportStatus', 'btnAiPublish', 'generated question(s)');
  });
  document.getElementById('btnMtSave')?.addEventListener('click', () => {
    const st = qbStatusEl('mtStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const subjects = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[name="mtSubject"]:checked'),
    ).map((i) => i.value);
    const config = {
      title: val('mtTitle'),
      track: val('mtTrack'),
      classLevel: val('mtClass'),
      subjects,
      questionCount: Number(val('mtCount')) || 0,
      scheme: val('mtScheme'),
      attemptCap: Number(val('mtAttempts')) || 1,
      durationMinutes: Number(val('mtDuration')) || 0,
      start: val('mtStart'),
      end: val('mtEnd'),
      proctoring: (document.getElementById('mtProctor') as HTMLInputElement | null)?.checked || false,
      liveLeaderboard:
        (document.getElementById('mtLeaderboard') as HTMLInputElement | null)?.checked || false,
      savedAt: new Date().toISOString(),
    };
    if (!config.title || !config.questionCount || !config.durationMinutes || subjects.length === 0) {
      if (st) st.textContent = 'Title, kam-se-kam 1 subject, question count aur duration zaroori hain.';
      return;
    }
    try {
      localStorage.setItem('abhyasos.megaTest.config.v1', JSON.stringify(config));
    } catch {
      // storage unavailable
    }
    if (st) {
      st.textContent = `✓ Saved: ${config.title} · ${config.track} · ${config.questionCount} Q · ${config.scheme} · ${config.subjects.join(', ')}${config.proctoring ? ' · Proctored/OMR' : ''}${config.liveLeaderboard ? ' · Live leaderboard' : ''}`;
    }
  });
  document.getElementById('btnAlertSend')?.addEventListener('click', () => {
    const st = qbStatusEl('alertStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)
        ?.value || '';
    const message = val('txtAlertMessage').trim();
    if (!message) {
      if (st) st.textContent = 'Alert message likho pehle.';
      return;
    }
    const audience = val('selAlertAudience');
    const mode = val('selAlertMode');
    const record = {
      id: `alert_${Date.now()}`,
      audience,
      audienceDetail:
        audience === 'Specific Class'
          ? val('inpAlertClass')
          : audience === 'Specific Exam Track'
            ? val('selAlertTrack')
            : '',
      type: val('selAlertType'),
      message,
      deeplink: val('inpAlertDeeplink'),
      mode,
      scheduledAt: mode === 'scheduled' ? val('inpAlertScheduleAt') : '',
      createdAt: Date.now(),
    };
    let list: unknown[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
    list.push(record);
    try {
      localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(list));
    } catch {
      // storage unavailable
    }
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-alert-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.alertDelete || -1);
      try {
        const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
        if (Array.isArray(parsed) && idx >= 0 && idx < parsed.length) {
          parsed.splice(idx, 1);
          localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(parsed));
        }
      } catch {
        // storage unavailable
      }
      renderApp();
    });
  });

  // Admin Users Pagination, Role Save & Live Student Vault Inspector
  document.getElementById('btnAdminPrevPage')?.addEventListener('click', () => {
    if (state.fb.adminPageIndex > 0) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex - 1);
    }
  });
  document.getElementById('btnAdminNextPage')?.addEventListener('click', () => {
    if (state.fb.adminHasMore) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex + 1);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-save-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminSaveRole || '';
      const target = state.fb.adminUsers.find((u) => u.uid === targetUid);
      const sel = document.querySelector<HTMLSelectElement>(`[data-admin-role-select="${targetUid}"]`);
      if (!target || !sel || !state.fb.profile) return;
      const nextRole = sel.value as Exclude<UserRole, 'admin'>;
      state.fb.adminRoleSavingUid = targetUid;
      state.fb.adminToast = '';
      state.fb.adminError = '';
      renderApp();
      try {
        const { updateUserRoleAsAdmin } = await import('../../services/adminInspectorService');
        await updateUserRoleAsAdmin({
          callerProfile: state.fb.profile,
          targetUser: target,
          nextRole,
        });
        target.role = nextRole;
        state.fb.adminToast = ui(
          `Updated ${target.name} to ${nextRole.toUpperCase()}.`,
          `${target.name} को ${nextRole.toUpperCase()} बनाया गया।`,
        );
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to update user role.');
      } finally {
        state.fb.adminRoleSavingUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-inspect-uid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminInspectUid || '';
      const student = state.fb.adminUsers.find((u) => u.uid === targetUid);
      if (!student || !state.fb.profile) return;
      await closeVaultInspectorCleanly();
      state.fb.inspectorOpen = true;
      state.fb.inspectorLoading = true;
      state.fb.inspectorData = null;
      renderApp();
      try {
        const [{ inspectStudentPersonalVault }, { loadFeatureGrants }] = await Promise.all([
          import('../../services/adminInspectorService'),
          import('../../services/userEntitlementsService'),
        ]);
        const [res, grants] = await Promise.all([
          inspectStudentPersonalVault({
            callerProfile: state.fb.profile,
            student,
          }),
          loadFeatureGrants(student.uid).catch(() => ({} as FeatureGrantMap)),
        ]);
        state.fb.inspectorData = res.data;
        state.fb.adminInspectGrants = grants;
        const draft: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
        for (const ft of APP_FEATURES_CATALOG) {
          const g = grants[ft.id];
          draft[ft.id] = g ? (g.enabled ? 'on' : 'off') : 'default';
        }
        state.fb.adminInspectGrantsDraft = draft;
        state.fb.adminInspectGrantsStatus = '';
        vaultAndAuthSyncMod.setActiveVaultInspectorCleanup(res.cleanup);
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to inspect student vault.');
        state.fb.inspectorOpen = false;
      } finally {
        state.fb.inspectorLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnCloseVaultInspector')?.addEventListener('click', () => {
    void closeVaultInspectorCleanly().then(() => renderApp()).catch(() => renderApp());
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-grant-feat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fid = btn.dataset.adminGrantFeat as AppFeatureId | undefined;
      const val = btn.dataset.adminGrantVal as 'default' | 'on' | 'off' | undefined;
      if (!fid || !val) return;
      state.fb.adminInspectGrantsDraft = {
        ...state.fb.adminInspectGrantsDraft,
        [fid]: val,
      };
      renderApp();
    });
  });
  const applyGrantPreset = (mode: 'on' | 'default') => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = mode;
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  };
  document.getElementById('btnAdminPresetFullAccess')?.addEventListener('click', () => {
    applyGrantPreset('on');
  });
  document.getElementById('btnAdminPresetStudentDefault')?.addEventListener('click', () => {
    applyGrantPreset('default');
  });
  document.getElementById('btnAdminPresetClearAll')?.addEventListener('click', () => {
    applyGrantPreset('default');
  });
  document.getElementById('btnAdminSaveUserGrants')?.addEventListener('click', async () => {
    const targetUid = state.fb.inspectorData?.student?.uid;
    if (!targetUid || !state.fb.profile || state.fb.profile.role !== 'admin') return;
    state.fb.adminInspectGrantsBusy = true;
    state.fb.adminInspectGrantsStatus = ui('Saving per-user feature grants...', 'फ़ीचर अनुदान सहेजे जा रहे हैं...');
    renderApp();
    try {
      const { setFeatureGrant, clearFeatureGrant, loadFeatureGrants } = await import(
        '../../services/userEntitlementsService'
      );
      const current = state.fb.adminInspectGrants || {};
      const draft = state.fb.adminInspectGrantsDraft || {};
      for (const ft of APP_FEATURES_CATALOG) {
        const desired = draft[ft.id] || 'default';
        const existing = current[ft.id];
        if (desired === 'default') {
          if (existing) {
            await clearFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
            });
          }
        } else {
          const wantBool = desired === 'on';
          if (!existing || existing.enabled !== wantBool) {
            await setFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
              enabled: wantBool,
            });
          }
        }
      }
      const fresh = await loadFeatureGrants(targetUid);
      state.fb.adminInspectGrants = fresh;
      if (state.fb.profile.uid === targetUid) {
        state.fb.userFeatureGrants = fresh;
        state.fb.userFeatureGrantsUid = targetUid;
      }
      state.fb.adminInspectGrantsStatus = ui('✓ Per-user feature access saved.', '✓ प्रति-यूज़र फ़ीचर एक्सेस सहेजा गया।');
    } catch (err) {
      state.fb.adminInspectGrantsStatus = formatFirestoreErrorForUser(err, 'Failed to save feature grants.');
    } finally {
      state.fb.adminInspectGrantsBusy = false;
      renderApp();
    }
  });
}
