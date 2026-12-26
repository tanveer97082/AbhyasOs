import type { QuestionReportStatus } from '@shared/utils/examPackUiShared';
import {
  clearEdgeContentCache,
  getContentCdnConfigSync,
  publishContentToCloudflare,
  saveContentCdnConfig,
  testCloudflareCdnHealth,
} from '@content-client/cloudflareContentService';
import { saveLeaderboardConfig } from '../../services/leaderboardConfigService';
import {
  deleteQuestionReport,
  formatFirestoreErrorForUser,
  saveDiagnosticConsentToMaster,
  updateQuestionReportStatus,
} from '../../services/masterFirebase';
import {
  exportVaultBackupJson,
  parseVaultBackupJson,
  pushVaultProgressNow,
  syncVaultDiagnosticConsent,
  type StudentVaultSnapshot,
} from '../../services/studentVaultService';
import type { FirebaseCloudEventsDeps } from './types';

export function bindAdminModerationAndVaultEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    loadAdminCrashReports,
    loadAdminDeletionRequests,
    loadAdminAuditLogs,
    buildCurrentVaultPushPayload,
    absorbRemoteVaultSnapshotIntoAppState,
    queueFirebaseVaultSync,
  } = deps;

  // Crash reports & Question reports triage
  document.getElementById('btnAdminRefreshCrashes')?.addEventListener('click', () => {
    void loadAdminCrashReports();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminCrashFilter;
      state.fb.adminCrashStatusFilter = v === 'open' || v === 'resolved' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminQreportFilter;
      state.fb.adminQuestionReportStatusFilter =
        v === 'open' || v === 'reviewing' || v === 'resolved' || v === 'dismissed' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportStatus || '';
      const next = btn.dataset.adminQreportNext as QuestionReportStatus | undefined;
      if (!id || !next || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await updateQuestionReportStatus(id, next);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).map((r) =>
            r.id === id ? { ...r, status: next } : r,
          );
          state.fb.adminToast = ui(
            `Question report marked as ${next}.`,
            `प्रश्न रिपोर्ट की स्थिति ${next} कर दी गई।`,
          );
        } else {
          state.fb.adminCrashError = ui(
            'Failed to update question report status.',
            'प्रश्न रिपोर्ट की स्थिति अपडेट नहीं हो सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await deleteQuestionReport(id);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).filter((r) => r.id !== id);
          state.fb.adminToast = ui('Question report deleted.', 'प्रश्न रिपोर्ट हटा दी गई।');
        } else {
          state.fb.adminCrashError = ui(
            'Failed to delete question report.',
            'प्रश्न रिपोर्ट हटाई नहीं जा सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.adminCrashToggle || '';
      state.fb.adminCrashExpandedId = state.fb.adminCrashExpandedId === id ? '' : id;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-resolve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashResolve || '';
      const nextResolved = btn.dataset.adminCrashNextResolved === 'true';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { markCrashReportResolvedAsAdmin } = await import('../../services/adminInspectorService');
        await markCrashReportResolvedAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
          resolved: nextResolved,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.map((r) =>
          r.id === id ? { ...r, status: nextResolved ? 'resolved' : 'open' } : r,
        );
        state.fb.adminToast = nextResolved
          ? ui('Crash report marked as Resolved.', 'क्रैश रिपोर्ट हल चिह्नित हो गई।')
          : ui('Crash report reopened.', 'क्रैश रिपोर्ट पुनः खोली गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to update crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { deleteCrashReportAsAdmin } = await import('../../services/adminInspectorService');
        await deleteCrashReportAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.filter((r) => r.id !== id);
        state.fb.adminToast = ui('Crash report deleted.', 'क्रैश रिपोर्ट हटा दी गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to delete crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });

  // Settings Central Progress Sync & Admin Cloudflare CDN controls
  document.getElementById('btnSettingsSyncProgressNow')?.addEventListener('click', async () => {
    if (!state.fb.profile) return;
    const payload = buildCurrentVaultPushPayload();
    if (payload) {
      await pushVaultProgressNow({
        ...payload,
        testsCompleted: payload.testHistory.length,
      });
      state.fb.vaultSyncToast = ui('Progress synced to AbhyasOS Cloud!', 'प्रगति AbhyasOS क्लाउड पर सिंक हो गई!');
      renderApp();
    }
  });
  document.getElementById('btnSaveLbConfig')?.addEventListener('click', async () => {
    const enabled = Boolean((document.getElementById('chkLbEnabled') as HTMLInputElement | null)?.checked);
    const allowGuestView = Boolean((document.getElementById('chkLbGuestView') as HTMLInputElement | null)?.checked);
    const showRank = Boolean((document.getElementById('chkLbShowRank') as HTMLInputElement | null)?.checked);
    const showScore = Boolean((document.getElementById('chkLbShowScore') as HTMLInputElement | null)?.checked);
    const showLocation = Boolean((document.getElementById('chkLbShowLocation') as HTMLInputElement | null)?.checked);
    const showStreak = Boolean((document.getElementById('chkLbShowStreak') as HTMLInputElement | null)?.checked);
    const showNotesButton = Boolean((document.getElementById('chkLbShowNotesBtn') as HTMLInputElement | null)?.checked);
    const headline = ((document.getElementById('inpLbHeadline') as HTMLInputElement | null)?.value || '').trim();
    const maxEntries = Number((document.getElementById('selLbMaxEntries') as HTMLSelectElement | null)?.value || 25);
    state.fb.leaderboardAdminStatus = ui('Saving leaderboard settings...', 'लीडरबोर्ड सेटिंग्स सेव हो रही हैं...');
    renderApp();
    try {
      const saved = await saveLeaderboardConfig({
        enabled,
        allowGuestView,
        showRank,
        showScore,
        showLocation,
        showStreak,
        showNotesButton,
        headline,
        maxEntries,
      });
      state.fb.leaderboardConfig = saved;
      state.fb.leaderboardAdminStatus = ui('✓ Leaderboard controls saved live!', '✓ लीडरबोर्ड नियंत्रण लाइव सेव हो गए!');
    } catch (err) {
      state.fb.leaderboardAdminStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSaveContentCdnConfig')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    const ttl = Number((document.getElementById('inpCdnCacheTtl') as HTMLInputElement | null)?.value || 168);
    const enabled = Boolean((document.getElementById('chkCdnEnabled') as HTMLInputElement | null)?.checked);
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = 'Saving to app_config/content_cdn...';
    renderApp();
    try {
      const saved = await saveContentCdnConfig({
        workerApiUrl: workerUrl,
        r2PublicUrl: r2Url,
        cacheTtlHours: ttl,
        enableEdgeCache: enabled,
      });
      state.fb.contentCdnConfig = saved;
      state.fb.contentCdnStatus = '✓ Saved to app_config/content_cdn!';
    } catch (err) {
      state.fb.contentCdnStatus = `Save failed: ${formatFirestoreErrorForUser(err, 'Unable to save CDN config.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnTestContentCdnHealth')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnHealth = 'Testing Cloudflare Worker & R2 endpoint...';
    renderApp();
    try {
      const res = await testCloudflareCdnHealth({ workerApiUrl: workerUrl, r2PublicUrl: r2Url });
      state.fb.contentCdnHealth = res.ok
        ? `✓ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`
        : `⚠️ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnClearLocalEdgeCache')?.addEventListener('click', async () => {
    await clearEdgeContentCache();
    state.fb.contentCdnStatus = '✓ Cleared local IndexedDB & CacheStorage edge content cache.';
    renderApp();
  });
  document.getElementById('btnAdminRefreshAudit')?.addEventListener('click', () => {
    void loadAdminAuditLogs();
  });
  document.getElementById('btnAdminRefreshDeletions')?.addEventListener('click', () => {
    void loadAdminDeletionRequests();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-process-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminProcessDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      const confirmed = window.confirm(
        ui(
          `Permanently delete all cloud data for ${targetUid} (vault, tests, progress, bookmarks, notes, profile)?`,
          `${targetUid} का सारा क्लाउड डेटा (वॉल्ट, टेस्ट, प्रगति, बुकमार्क, नोट्स, प्रोफ़ाइल) स्थायी रूप से हटाएं?`,
        ),
      );
      if (!confirmed) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { processDataDeletionRequest } = await import('../../services/adminInspectorService');
        const res = await processDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui(
          `✓ Deletion completed (${res.deletedDocs} docs removed).`,
          `✓ डेटा डिलीशन पूरा हुआ (${res.deletedDocs} दस्तावेज़ हटाए गए)।`,
        );
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Deletion failed — request kept in processing for retry.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-reject-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminRejectDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { rejectDataDeletionRequest } = await import('../../services/adminInspectorService');
        await rejectDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui('Request marked as rejected.', 'अनुरोध अस्वीकृत चिह्नित किया गया।');
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Failed to reject deletion request.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.getElementById('btnPublishContentToR2')?.addEventListener('click', async () => {
    const key = ((document.getElementById('inpCdnPublishKey') as HTMLInputElement | null)?.value || '').trim();
    const fileInput = document.getElementById('fileCdnPublishAsset') as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!key || !file) {
      state.fb.contentCdnStatus = 'Provide an R2 object key and select a PDF or JSON file.';
      renderApp();
      return;
    }
    const shouldBump = (document.getElementById('chkCdnBumpVersion') as HTMLInputElement | null)?.checked !== false;
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = `Publishing ${key} (${(file.size / 1024).toFixed(1)} KB)...`;
    renderApp();
    try {
      const out = await publishContentToCloudflare({
        path: key,
        content: file,
        contentType: file.type || (key.endsWith('.pdf') ? 'application/pdf' : 'application/json'),
      });
      let updatedCfg = getContentCdnConfigSync();
      if (shouldBump && updatedCfg.contentVersion) {
        updatedCfg = await saveContentCdnConfig({
          contentVersion: updatedCfg.contentVersion,
          lastPublishedKeys: updatedCfg.lastPublishedKeys,
        }).catch(() => updatedCfg);
      }
      state.fb.contentCdnConfig = updatedCfg;
      state.fb.contentCdnStatus = `✓ ${out.message} (${out.url})`;
    } catch (err) {
      state.fb.contentCdnStatus = `Publish failed: ${formatFirestoreErrorForUser(err, 'Publish failed.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('switchVaultDiagnosticConsent')?.addEventListener('change', async (ev) => {
    const profile = state.fb.profile;
    if (!profile) return;
    const checkbox = ev.currentTarget as HTMLInputElement;
    const granted = Boolean(checkbox.checked);
    checkbox.disabled = true;
    try {
      await saveDiagnosticConsentToMaster(profile.uid, granted);
      await syncVaultDiagnosticConsent(profile.uid, granted).catch(() => false);
      if (state.fb.profile && state.fb.profile.uid === profile.uid) {
        state.fb.profile = {
          ...state.fb.profile,
          diagnosticConsent: granted,
          diagnosticConsentUpdatedAt: new Date().toISOString(),
        };
      }
      state.fb.vaultSyncToast = granted
        ? ui('Diagnostic support consent enabled for verified admins.', 'एडमिन सपोर्ट डायग्नोस्टिक अनुमति सक्रिय हो गई।')
        : ui('Diagnostic support consent turned off — vault data is anonymized.', 'डायग्नोस्टिक अनुमति बंद — वॉल्ट डेटा अब गुमनाम है।');
    } catch (err) {
      checkbox.checked = !granted;
      state.fb.vaultSyncToast = err instanceof Error ? err.message : String(err);
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSettingsExportVaultJson')?.addEventListener('click', () => {
    const payload = buildCurrentVaultPushPayload();
    const snap: StudentVaultSnapshot = payload
      ? {
          storageMode: payload.storageMode,
          projectId: state.fb.profile?.personalFirebaseConfig?.projectId || state.fb.profile?.vaultProjectId || null,
          connected: true,
          lastSyncedAt: new Date().toISOString(),
          streakDays: payload.streakDays,
          avgScorePct: payload.avgScorePct,
          testsCompleted: payload.testHistory.length,
          dailyGoalQ: payload.dailyGoalQ,
          completedChapters: payload.completedChapters,
          testHistory: payload.testHistory,
          focusLogs: payload.focusLogs,
          bookmarks: payload.bookmarks,
        }
      : state.fb.vaultSnapshot;
    const json = exportVaultBackupJson(snap);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bseb-study-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    state.fb.vaultSyncToast = ui('Vault backup JSON exported!', 'वॉल्ट बैकअप JSON डाउनलोड हो गया!');
    renderApp();
  });
  const hiddenImport = document.getElementById('hiddenVaultBackupImportInput') as HTMLInputElement | null;
  document.getElementById('btnSettingsImportVaultJson')?.addEventListener('click', () => {
    hiddenImport?.click();
  });
  hiddenImport?.addEventListener('change', async () => {
    const file = hiddenImport.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVaultBackupJson(text);
      absorbRemoteVaultSnapshotIntoAppState({ ...parsed, storageMode: 'cloud_sync' });
      queueFirebaseVaultSync();
      state.fb.vaultSyncToast = ui('Study vault backup restored & synced!', 'स्टडी वॉल्ट बैकअप रिस्टोर व सिंक हुआ!');
    } catch {
      state.fb.vaultSyncToast = ui('Invalid study vault backup file.', 'अमान्य स्टडी वॉल्ट बैकअप फ़ाइल।');
    } finally {
      hiddenImport.value = '';
      renderApp();
    }
  });
}
