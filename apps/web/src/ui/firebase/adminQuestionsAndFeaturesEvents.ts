import { THEME_PRESETS } from '@shared/utils/themeRegistry';
import { loadContentCdnConfig } from '@content-client/cloudflareContentService';
import type { AdminQuestionType } from '../../services/adminQuestionSyncService';
import {
  APP_FEATURES_CATALOG,
  DEFAULT_FEATURE_CONTROLS,
  writeCachedFeatureControls,
  type AppFeatureId,
  type FeatureControlsConfig,
} from '../../services/featureControlService';
import type { FirebaseCloudEventsDeps } from './types';

export function bindAdminQuestionsAndFeaturesEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    loadAdminCrashReports,
    loadAdminTeamRooms,
    loadAdminDeletionRequests,
    loadAdminAuditLogs,
    enforceAllowedThemeIfNeeded,
  } = deps;

  // Admin Console Tab Switcher, Full Question Sync, Feature Controls
  const runAdminFullQuestionSync = async () => {
    if (state.fb.adminQSyncing) return;
    state.fb.adminQSyncing = true;
    state.fb.adminQSyncStatus = ui('Syncing all Class 6–12 subjects, practice banks, exam packs & cloud overrides...', 'कक्षा 6–12, प्रैक्टिस बैंक व क्लाउड प्रश्न सिंक हो रहे हैं...');
    renderApp();
    try {
      const svc = await import('../../services/adminQuestionSyncService');
      const res = await svc.syncAllQuestionBanks({
        onProgress: (_done, _total, label) => {
          state.fb.adminQSyncStatus = label;
        },
      });
      state.fb.adminQSubjects = res.subjects;
      state.fb.adminQItems = res.questions;
      state.fb.adminQCountsByClass = res.countsByClass;
      state.fb.adminQPage = 0;
      state.fb.adminQSyncStatus = ui(
        `✓ Synced ${res.questions.length} questions across ${res.subjects.length} subjects + Exam Packs (${res.overridesCount} cloud overrides).`,
        `✓ कुल ${res.questions.length} प्रश्न (${res.subjects.length} विषय + Exam Packs + ${res.overridesCount} क्लाउड ओवरराइड) सिंक हुए।`,
      );
    } catch (err) {
      state.fb.adminQSyncStatus = `Sync error: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      state.fb.adminQSyncing = false;
      renderApp();
    }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const validTabs = ['users', 'questions', 'features', 'leaderboard', 'megatest', 'alerts', 'aigen', 'uninstall', 'cloudotp', 'studio', 'roles', 'crashes', 'teamrooms', 'contentcdn', 'audit', 'deletions'];
      const nextTab = (
        validTabs.includes(btn.dataset.adminTab || '') ? btn.dataset.adminTab : 'users'
      ) as typeof state.fb.adminTab;
      state.fb.adminTab = nextTab;
      state.fb.adminToast = '';
      renderApp();
      if (nextTab === 'deletions') {
        void loadAdminDeletionRequests();
      }
      if (nextTab === 'audit') {
        void loadAdminAuditLogs();
      }
      if (nextTab === 'contentcdn') {
        void loadContentCdnConfig().then((cfg) => {
          state.fb.contentCdnConfig = cfg;
          renderApp();
        }).catch(() => undefined);
      }
      if (nextTab === 'crashes' && state.fb.adminCrashReports.length === 0 && !state.fb.adminCrashLoading) {
        void loadAdminCrashReports();
      }
      if (nextTab === 'teamrooms') {
        void loadAdminTeamRooms();
      }
      if (nextTab === 'questions' && (!state.fb.adminQItems || state.fb.adminQItems.length === 0) && !state.fb.adminQSyncing) {
        void runAdminFullQuestionSync();
      }
      if (nextTab === 'features') {
        void import('../../services/featureControlService').then((svc) => svc.loadFeatureControls()).then((cfg) => {
          state.featureControls = cfg;
          state.fb.adminFeatureControls = cfg;
          renderApp();
        }).catch(() => undefined);
      }
    });
  });

  document.getElementById('btnAdminSyncFullBank')?.addEventListener('click', () => {
    void runAdminFullQuestionSync();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fb.adminQClassFilter = btn.dataset.adminQClass || 'all';
      state.fb.adminQSubjectFilter = 'all';
      state.fb.adminQChapterFilter = 'all';
      state.fb.adminQPage = 0;
      renderApp();
    });
  });
  document.getElementById('selAdminQSubject')?.addEventListener('change', (ev) => {
    state.fb.adminQSubjectFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQChapterFilter = 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQChapter')?.addEventListener('change', (ev) => {
    state.fb.adminQChapterFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQSource')?.addEventListener('change', (ev) => {
    state.fb.adminQSourceFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQType')?.addEventListener('change', (ev) => {
    const val = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQTypeFilter = (
      val === 'mcq' || val === 'short' || val === 'long' || val === 'edited' ? val : 'all'
    );
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('inpAdminQSearch')?.addEventListener('input', (ev) => {
    state.fb.adminQSearch = (ev.currentTarget as HTMLInputElement).value || '';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('btnAdminQPrevPage')?.addEventListener('click', () => {
    if ((state.fb.adminQPage || 0) > 0) {
      state.fb.adminQPage = (state.fb.adminQPage || 0) - 1;
      renderApp();
    }
  });
  document.getElementById('btnAdminQNextPage')?.addEventListener('click', () => {
    state.fb.adminQPage = (state.fb.adminQPage || 0) + 1;
    renderApp();
  });
  document.getElementById('btnAdminNewQOpen')?.addEventListener('click', () => {
    const defSub = state.fb.adminQSubjectFilter && state.fb.adminQSubjectFilter !== 'all' ? state.fb.adminQSubjectFilter : 'biology';
    state.fb.adminQEditItem = {
      subjectId: defSub,
      id: `custom-${Date.now()}`,
      chapterId: Number(state.fb.adminQChapterFilter) || 1,
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      qtype: 'mcq',
      isEdited: false,
      isCustom: true,
    };
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-edit-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQEditUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      const qtype: AdminQuestionType = found.qtype || 'mcq';
      state.fb.adminQEditItem = {
        subjectId: found.subjectId,
        bankKey: found.bankKey,
        id: found.id,
        chapterId: found.chapterId,
        question: found.question,
        options: qtype === 'mcq' ? [...found.options] : [],
        correctIndex: qtype === 'mcq' ? Math.max(0, found.correctIndex) : -1,
        explanation: found.explanation,
        qtype,
        isEdited: Boolean(found.isEdited),
        isCustom: Boolean(found.isCustom),
      };
      renderApp();
    });
  });
  const revertAdminQuestionOverride = async (subjectId: string, qId: string, bankKey?: string) => {
    const targetNs = bankKey || subjectId;
    try {
      const svc = await import('../../services/adminQuestionSyncService');
      await svc.deleteAdminQuestionOverride(state.fb.profile, targetNs, qId, bankKey ? subjectId : undefined);
      if (state.fb.adminQEditItem && state.fb.adminQEditItem.id === qId) {
        state.fb.adminQEditItem = null;
      }
      state.fb.adminQSyncStatus = ui(
        `↩ Reverted/deleted override for ${qId}. Re-syncing bank...`,
        `↩ ${qId} का ओवरराइड हटा दिया गया। पुनः सिंक हो रहा है...`,
      );
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Revert failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-revert-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQRevertUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      void revertAdminQuestionOverride(found.subjectId, found.id, found.bankKey);
    });
  });
  document.getElementById('selAdminQEditType')?.addEventListener('change', (ev) => {
    if (!state.fb.adminQEditItem) return;
    const nextType = ((ev.currentTarget as HTMLSelectElement).value || 'mcq') as AdminQuestionType;
    const curSub = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.subjectId).trim();
    const curId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.id).trim();
    const curCh = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.chapterId) || 1;
    const curText = (document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value ?? state.fb.adminQEditItem.question;
    const curExp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value) ?? state.fb.adminQEditItem.explanation;
    const curOpts =
      state.fb.adminQEditItem.qtype === 'mcq' || !state.fb.adminQEditItem.qtype
        ? [0, 1, 2, 3].map((i) => (document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value ?? state.fb.adminQEditItem?.options[i] ?? '')
        : ['', '', '', ''];
    const curAns = Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value ?? state.fb.adminQEditItem.correctIndex) || 0;
    state.fb.adminQEditItem = {
      ...state.fb.adminQEditItem,
      subjectId: curSub,
      id: curId,
      chapterId: curCh,
      question: curText,
      explanation: curExp,
      qtype: nextType,
      options: nextType === 'mcq' ? curOpts : [],
      correctIndex: nextType === 'mcq' ? Math.max(0, curAns) : -1,
    };
    renderApp();
  });
  document.getElementById('btnAdminQEditCancel')?.addEventListener('click', () => {
    state.fb.adminQEditItem = null;
    renderApp();
  });
  document.getElementById('btnAdminQEditRevert')?.addEventListener('click', () => {
    const ed = state.fb.adminQEditItem;
    if (!ed) return;
    void revertAdminQuestionOverride(ed.subjectId, ed.id, ed.bankKey);
  });
  document.getElementById('btnAdminQEditSave')?.addEventListener('click', async () => {
    const ed = state.fb.adminQEditItem;
    const subId = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || '').trim();
    const qId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || '').trim();
    const chId = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || 1) || 1;
    const qtype = (((document.getElementById('selAdminQEditType') as HTMLSelectElement | null)?.value || ed?.qtype || 'mcq')) as AdminQuestionType;
    const isSubj = qtype === 'short' || qtype === 'long';
    const ans = isSubj ? -1 : Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value || 0) || 0;
    const qText = ((document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value || '').trim();
    const opts = isSubj ? [] : [0, 1, 2, 3].map((i) => ((document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value || '').trim());
    const exp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value || '').trim();
    if (!subId || !qId || !qText) {
      state.fb.adminQSyncStatus = 'Subject ID, Question ID, and question text are required.';
      renderApp();
      return;
    }
    const saveNamespace = ed?.bankKey && subId === ed.subjectId ? ed.bankKey : subId;
    try {
      const svc = await import('../../services/adminQuestionSyncService');
      await svc.saveAdminQuestionOverride(state.fb.profile, {
        subjectId: saveNamespace,
        questionId: qId,
        chapterId: chId,
        question: qText,
        options: opts,
        correctIndex: ans,
        explanation: exp,
        qtype,
        isCustom: Boolean(ed?.isCustom),
      });
      state.fb.adminQEditItem = null;
      state.fb.adminQSyncStatus = ui(`✓ Saved & synced ${qId} to Cloud & App.`, `✓ ${qId} क्लाउड व ऐप में सेव हो गया।`);
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  });

  // Feature Controls Matrix handlers
  const commitFeatureControls = (nextCfg: FeatureControlsConfig) => {
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  };

  document.getElementById('selAdminFeatureScope')?.addEventListener('change', (ev) => {
    state.fb.adminFeatureScopeId = (ev.currentTarget as HTMLSelectElement).value || 'class_6';
    state.fb.adminFeatureStatus = '';
    renderApp();
  });
  document.querySelectorAll<HTMLInputElement>('[data-feature-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const featId = cb.dataset.featureToggle as AppFeatureId | undefined;
      if (!featId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      if (cb.checked) {
        delete curScope[featId];
      } else {
        curScope[featId] = false;
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      commitFeatureControls(nextCfg);
    });
  });
  document.getElementById('btnFeatureEnableAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    delete nextCfg.scopes[scopeId];
    commitFeatureControls(nextCfg);
  });
  document.getElementById('btnFeatureRestrictAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    const restrictedMap: Partial<Record<AppFeatureId, boolean>> = {};
    for (const f of APP_FEATURES_CATALOG) {
      if (f.id !== 'notes_reader' && f.id !== 'revision_flashcards' && f.id !== 'practice_tests') {
        restrictedMap[f.id] = false;
      }
    }
    nextCfg.scopes[scopeId] = restrictedMap;
    commitFeatureControls(nextCfg);
  });
  document.querySelectorAll<HTMLInputElement>('[data-global-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.globalThemeAllow || '';
      if (!themeId) return;
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const prev = Array.isArray(state.fb.adminFeatureControls.allowedThemes) && state.fb.adminFeatureControls.allowedThemes.length > 0
        ? [...state.fb.adminFeatureControls.allowedThemes]
        : [...allIds];
      const set = new Set(prev);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) set.add('abhyas-dark');
      const nextList = set.size === allIds.length ? [] : allIds.filter((id) => set.has(id));
      commitFeatureControls({
        ...state.fb.adminFeatureControls,
        allowedThemes: nextList,
      });
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-scope-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.scopeThemeAllow || '';
      if (!themeId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      const set = new Set(Array.isArray(curScope.allowedThemes) ? curScope.allowedThemes : []);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) {
        delete curScope.allowedThemes;
      } else {
        curScope.allowedThemes = allIds.filter((id) => set.has(id));
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      commitFeatureControls(nextCfg);
    });
  });
  document.getElementById('btnResetAllowedThemes')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      allowedThemes: [],
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    if (nextCfg.scopes[scopeId]) {
      const curScope = { ...nextCfg.scopes[scopeId] };
      delete curScope.allowedThemes;
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
    }
    commitFeatureControls(nextCfg);
  });
  document.getElementById('btnSaveFeatureControls')?.addEventListener('click', async () => {
    const msgEn = (document.getElementById('inpFeatureMsgEn') as HTMLInputElement | null)?.value?.trim();
    const msgHi = (document.getElementById('inpFeatureMsgHi') as HTMLInputElement | null)?.value?.trim();
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      restrictionMessageEn: msgEn || DEFAULT_FEATURE_CONTROLS.restrictionMessageEn,
      restrictionMessageHi: msgHi || DEFAULT_FEATURE_CONTROLS.restrictionMessageHi,
    };
    state.fb.adminFeatureSaving = true;
    state.fb.adminFeatureStatus = '';
    renderApp();
    try {
      const svc = await import('../../services/featureControlService');
      const saved = await svc.saveFeatureControls(state.fb.profile, nextCfg);
      state.fb.adminFeatureControls = saved;
      state.featureControls = saved;
      enforceAllowedThemeIfNeeded();
      try {
        const adminSvc = await import('../../services/adminInspectorService');
        const scopeId = state.fb.adminFeatureScopeId || 'class_6';
        await adminSvc.writeAdminAuditLog({
          callerProfile: state.fb.profile,
          action: 'theme_allowlist',
          target: `app_config/feature_controls#${scopeId}`,
          before: `global=${(nextCfg.allowedThemes || []).join(',') || 'all'}`,
          after: `global=${(saved.allowedThemes || []).join(',') || 'all'}; scope=${(saved.scopes?.[scopeId]?.allowedThemes || []).join(',') || 'inherit'}`,
        });
      } catch {
        // non-blocking audit
      }
      state.fb.adminFeatureStatus = ui(
        '✓ Saved & synced to app_config/feature_controls for all student devices!',
        '✓ सभी डिवाइस के लिए फ़ीचर नियंत्रण सेव व सिंक हो गया!',
      );
    } catch (err) {
      state.fb.adminFeatureStatus = `Saved locally (Cloud sync error: ${err instanceof Error ? err.message : String(err)})`;
    } finally {
      state.fb.adminFeatureSaving = false;
      renderApp();
    }
  });
  document.getElementById('btnResetAllFeatureControls')?.addEventListener('click', async () => {
    const resetCfg: FeatureControlsConfig = { ...DEFAULT_FEATURE_CONTROLS, scopes: {} };
    state.fb.adminFeatureControls = resetCfg;
    state.featureControls = resetCfg;
    writeCachedFeatureControls(resetCfg);
    try {
      const svc = await import('../../services/featureControlService');
      await svc.saveFeatureControls(state.fb.profile, resetCfg);
      state.fb.adminFeatureStatus = ui('✓ All features unlocked across all classes & exams.', '✓ सभी स्तरों पर सभी फ़ीचर अनलॉक हो गए।');
    } catch {
      state.fb.adminFeatureStatus = ui('✓ Reset locally.', '✓ लोकल स्तर पर रीसेट हो गया।');
    }
    renderApp();
  });
}
