import type { AppState } from '../main';
import {
  PROFILE_CLASSES,
  PROFILE_BOARDS,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  getTracksForProfile,
  isOfficialNoticeAutofetchEligible,
} from '@shared/utils/profileBuilderShared';
import { classSubjectSuffix } from '@shared/utils/subjectScopeShared';
import { BIHAR_DISTRICTS } from '@shared/data/communitySync';
import { hasLocalGuardianConsent } from '../services/masterFirebase';
import { renderAbhyasOsLogoHtml } from './abhyasBrand';
import { renderStudentAvatarSvg } from './studentAvatars';
import { esc } from '@shared/utils/mathSanitizer';

export function renderGuardianConsentPromptModalHtml(
  state: Pick<AppState, 'fb'>,
  ui: (_en: string, _hi: string) => string,
): string {
  const p = state.fb.profile;
  if (!p || !p.uid || p.guardianConsentAt || hasLocalGuardianConsent(p.uid)) return '';
  if (typeof window !== 'undefined' && (window as unknown as { AndroidBridge?: unknown }).AndroidBridge) return '';
  if (p.uid === 'e2e-student' || p.uid.startsWith('e2e-')) return '';
  const checked = state.fb.guardianConsentChecked === true;
  return `
    <div class="modal-backdrop open no-print" id="guardianConsentBackdrop" style="z-index:1750;">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(ui('Age & Parental Consent', 'आयु व अभिभावक अनुमति'))}" style="max-width:440px;">
        <div class="modal-head">
          <h3>🛡️ ${ui('One-Time Cloud Sync Consent', 'एक-बार क्लाउड सिंक सहमति')}</h3>
        </div>
        <div class="modal-body" style="padding:14px 16px;">
          <p style="font-size:13px;line-height:1.5;margin:0 0 12px;">
            ${ui(
              'To continue using AbhyasOS cloud sync, please confirm that you are 18+ or have parent/guardian permission.',
              'AbhyasOS क्लाउड सिंक जारी रखने के लिए कृपया पुष्टि करें कि आप 18+ हैं या आपके पास माता-पिता/अभिभावक की अनुमति है।',
            )}
          </p>
          <label style="display:flex;align-items:flex-start;gap:8px;font-size:12.5px;line-height:1.45;padding:10px;border-radius:10px;border:1px solid var(--border);cursor:pointer;">
            <input type="checkbox" id="chkExistingGuardianConsent" ${checked ? 'checked' : ''} style="margin-top:2px;flex-shrink:0;" />
            <span>${ui('I am 18 or older, or I have parent/guardian permission to use cloud sync', 'मेरी उम्र 18 वर्ष या अधिक है, या मुझे क्लाउड सिंक उपयोग करने के लिए माता-पिता/अभिभावक की अनुमति है')}</span>
          </label>
          ${state.fb.guardianPromptError ? `<div class="fb-inline-err" style="margin-top:8px;">${esc(state.fb.guardianPromptError)}</div>` : ''}
          <button type="button" class="btn btn-primary" id="btnConfirmExistingGuardianConsent" ${!checked || state.fb.guardianPromptSaving ? 'disabled' : ''} style="width:100%;margin-top:12px;">
            ${state.fb.guardianPromptSaving ? ui('Saving…', 'सहेजा जा रहा है…') : ui('Confirm & Continue', 'पुष्टि करें और जारी रखें')}
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderOnboardingWizardModalHtml(
  state: Pick<AppState, 'onboardingOpen' | 'guestPreview' | 'fb' | 'onboardingStep' | 'onboardingDraft' | 'onboardingStepDir'>,
): string {
  if (!state.onboardingOpen) return '';
  if (state.guestPreview && !state.fb.profile) return '';
  const step = state.onboardingStep;
  const draft = state.onboardingDraft;
  const isEn = draft.studyMedium === 'en';
  const t = (en: string, hi: string) => (isEn ? en : hi);
  const totalSteps = 3;
  const progressPct = Math.round((step / totalSteps) * 100);
  const stageDirCls = state.onboardingStepDir === 'prev' ? 'dir-prev' : 'dir-next';

  const normGoal = normalizeProfileGoalCategory(draft.goalCategory);
  const normBoard = normalizeProfileBoard(draft.board);
  const normClass = normalizeProfileClassLevel(draft.classLevel);
  const obSfx = classSubjectSuffix(normClass, normBoard === 'BSEB' ? 'BSEB' : 'CBSE');
  const subjectOptions = [
    { id: `physics${obSfx}`, label: t('⚛️ Physics', '⚛️ भौतिकी'), sub: 'PCMB' },
    { id: `chemistry${obSfx}`, label: t('⚗️ Chemistry', '⚗️ रसायन विज्ञान'), sub: 'PCMB' },
    { id: `mathematics${obSfx}`, label: t('📐 Mathematics', '📐 गणित'), sub: 'Maths' },
    { id: `biology${obSfx}`, label: t('🧬 Biology', '🧬 जीव विज्ञान'), sub: 'Bio' },
    { id: `english${obSfx}`, label: t('📘 English', '📘 अंग्रेज़ी'), sub: 'Lang' },
    { id: `hindi${obSfx}`, label: t('📙 Hindi', '📙 हिंदी'), sub: 'Lang' },
    { id: `urdu${obSfx}`, label: t('📗 Urdu (اردو)', '📗 उर्दू (اردو)'), sub: 'Lang' },
  ];
  const filteredTracks = getTracksForProfile(normGoal, normClass, normBoard);
  const noticeAutofetchOn = isOfficialNoticeAutofetchEligible({
    classLevel: normClass,
    board: normBoard,
    goalCategory: normGoal,
    targetTrackId: draft.targetTrackId,
  });

  const qGoal = Math.max(10, Math.min(60, draft.dailyTargetGoal || 10));
  const cGoal = Math.max(5, Math.min(40, draft.cardsGoal || 5));
  const chGoal = Math.max(1, Math.min(3, draft.chaptersGoal || 1));
  const estMins = Math.round(qGoal * 1.1 + cGoal * 0.5 + chGoal * 15);
  const tierLabel =
    qGoal >= 50
      ? t('🏆 Rank-1 Sprint', '🏆 रैंक-1 स्प्रिंट')
      : qGoal >= 35
        ? t('🔥 Topper 90%+', '🔥 टॉपर 90%+')
        : qGoal >= 20
          ? t('🎯 Board 85%+', '🎯 बोर्ड 85%+')
          : t('🌱 Gentle Starter', '🌱 हल्की शुरुआत');

  let stepContent = '';
  if (step === 1) {
    stepContent = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
        ${renderStudentAvatarSvg(draft.studentAvatar || 'scholar')}
        <div style="min-width:0;">
          <div class="onboarding-title" style="margin-bottom:2px;">${t('Welcome to AbhyasOS! Profile Builder', 'AbhyasOS में स्वागत है! प्रोफ़ाइल बनाएँ')}</div>
          <div class="onboarding-sub" style="margin-bottom:0;">${t('Set your name, district, study medium & language.', 'अपना नाम, ज़िला, अध्ययन माध्यम व भाषा चुनें।')}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <div>
          <label style="display:block;font-size:11.2px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Full Name', 'पूरा नाम')}</label>
          <input
            type="text"
            id="inputOnboardingName"
            maxlength="48"
            value="${esc(draft.studentName)}"
            placeholder="${t('Your full name', 'आपका पूरा नाम')}"
            style="width:100%;min-height:40px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--brand);background:var(--bg);color:var(--ink);font:inherit;font-size:14px;font-weight:700;"
          />
        </div>
        <div>
          <label style="display:block;font-size:11.2px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('District (Leaderboard)', 'ज़िला (रैंक सूची)')}</label>
          <select id="selectOnboardingDistrict" style="width:100%;min-height:40px;padding:8px 8px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;font-weight:700;">
            ${BIHAR_DISTRICTS.map((dist) => `<option value="${esc(dist)}" ${(draft.studentDistrict || 'Patna') === dist ? 'selected' : ''}>📍 ${esc(dist)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="font-size:11.2px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Study Medium & Language', 'अध्ययन माध्यम व भाषा')}</div>
      <div class="onboarding-choice-grid">
        <button type="button" class="onboarding-choice-btn ${draft.studyMedium === 'en' ? 'active' : ''}" data-ob-medium="en">
          <div style="font-size:13.5px;font-weight:900;">English Medium</div>
          <div style="font-size:10.5px;color:var(--muted);margin-top:2px;">NCERT Science &amp; Entrance Notes</div>
        </button>
        <button type="button" class="onboarding-choice-btn ${draft.studyMedium === 'hi' ? 'active' : ''}" data-ob-medium="hi">
          <div style="font-size:13.5px;font-weight:900;">हिंदी माध्यम</div>
          <div style="font-size:10.5px;color:var(--muted);margin-top:2px;">हिंदी साइंस नोट्स व PYQ</div>
        </button>
        <button type="button" class="onboarding-choice-btn ${draft.activeLanguageSubject !== 'urdu' ? 'active' : ''}" data-ob-lang="hindi">
          <div style="font-size:13px;font-weight:800;">📙 Hindi (हिंदी)</div>
        </button>
        <button type="button" class="onboarding-choice-btn ${draft.activeLanguageSubject === 'urdu' ? 'active' : ''}" data-ob-lang="urdu">
          <div style="font-size:13px;font-weight:800;">📗 Urdu (اردو)</div>
        </button>
      </div>
    `;
  } else if (step === 2) {
    stepContent = `
      <div class="onboarding-title">🎯 ${t('Class, Board, Track & Stream', 'कक्षा, बोर्ड, ट्रैक व स्ट्रीम')}</div>
      <div class="onboarding-sub">${t('Tailors subjects, tests & official notices to your exact level.', 'आपकी कक्षा, बोर्ड और प्रतियोगी परीक्षा के अनुसार पूरा ऐप सेट होता है।')}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;">
        <button type="button" class="onboarding-choice-btn ${normGoal === 'board' ? 'active' : ''}" data-ob-goal-category="board">
          <div style="font-size:12.5px;font-weight:900;">🏫 ${t('School Board', 'स्कूल बोर्ड')}</div>
          <div style="font-size:10px;color:var(--muted);">Class 6–12</div>
        </button>
        <button type="button" class="onboarding-choice-btn ${normGoal === 'entrance' ? 'active' : ''}" data-ob-goal-category="entrance">
          <div style="font-size:12.5px;font-weight:900;">🏛️ ${t('Under-10 Exam', 'अंडर-10 परीक्षा')}</div>
          <div style="font-size:10px;color:var(--muted);">JNVST · Sainik · NMMS</div>
        </button>
        <button type="button" class="onboarding-choice-btn ${normGoal === 'competitive' ? 'active' : ''}" data-ob-goal-category="competitive">
          <div style="font-size:12.5px;font-weight:900;">🔬 ${t('NEET / JEE', 'NEET / JEE')}</div>
          <div style="font-size:10px;color:var(--muted);">NTA · IAT · Olympiad</div>
        </button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px;">
        <label style="display:block;">
          <span style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Board', 'बोर्ड')}</span>
          <select id="selObBoard" style="width:100%;min-height:38px;padding:6px 8px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;">
            ${PROFILE_BOARDS.map((b) => `<option value="${esc(b)}" ${normBoard === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
          </select>
        </label>
        <label style="display:block;">
          <span style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Class', 'कक्षा')}</span>
          <select id="selObClass" style="width:100%;min-height:38px;padding:6px 8px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;">
            ${PROFILE_CLASSES.map((c) => `<option value="${c}" ${normClass === c ? 'selected' : ''}>Class ${c}</option>`).join('')}
          </select>
        </label>
        <label style="display:block;">
          <span style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Stream', 'स्ट्रीम')}</span>
          <select id="selObStream" style="width:100%;min-height:38px;padding:6px 8px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;">
            ${(['pcmb', 'pcm', 'pcb', 'custom'] as const).map((st) => `<option value="${st}" ${draft.stream === st ? 'selected' : ''}>${st.toUpperCase()}</option>`).join('')}
          </select>
        </label>
      </div>
      <label style="display:block;margin-bottom:8px;">
        <span style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Target Exam Track', 'लक्ष्य परीक्षा ट्रैक')}</span>
        <select id="selObTrack" style="width:100%;min-height:38px;padding:6px 8px;border-radius:9px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12.5px;font-weight:700;">
          ${filteredTracks.map((tr) => `<option value="${esc(tr.id)}" ${draft.targetTrackId === tr.id ? 'selected' : ''}>${esc(tr.badge)} ${esc(tr.name)} — ${esc(isEn ? tr.focusEn : tr.focusHi)}</option>`).join('')}
        </select>
      </label>
      <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">⚛️ ${t(`Class ${normClass} (${normBoard}) Active Subjects`, `कक्षा ${normClass} (${normBoard}) सक्रिय विषय`)}</div>
      <div class="onboarding-choice-grid" style="grid-template-columns:repeat(auto-fill,minmax(125px,1fr));margin-bottom:8px;">
        ${subjectOptions
          .map((so) => {
            const on = draft.enabledSubjects.includes(so.id);
            return `
              <button type="button" class="onboarding-choice-btn ${on ? 'active' : ''}" data-ob-sub="${so.id}" style="padding:7px 8px;">
                <div style="font-weight:800;font-size:12px;">${on ? '✓ ' : ''}${esc(so.label)}</div>
              </button>`;
          })
          .join('')}
      </div>
      <div style="font-size:11px;padding:6px 9px;border-radius:8px;border:1px solid var(--border);color:${noticeAutofetchOn ? 'var(--brand)' : 'var(--muted)'};">
        ${noticeAutofetchOn
          ? `🔔 ${t('Official Notices Auto-Fetch ON (Class 9–12, CBSE, BSEB & Competition)', 'आधिकारिक सूचना ऑटो-फ़ेच चालू (कक्षा 9–12, CBSE, BSEB व प्रतियोगी)')}`
          : `🔕 ${t('Official Notices Auto-Fetch OFF for regular Class 6–8', 'नियमित कक्षा 6–8 के लिए आधिकारिक सूचना ऑटो-फ़ेच बंद')}`}
      </div>
    `;
  } else {
    stepContent = `
      <div class="onboarding-title">🌱 ${t('Target Score & Daily Goal', 'परीक्षा लक्ष्य व दैनिक अभ्यास')}</div>
      <div class="onboarding-sub">${t('Pick your target exam percentage and daily study pace.', 'अपना लक्ष्य प्रतिशत और दैनिक अध्ययन गति चुनें।')}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;">
        ${[75, 85, 90, 95].map((sc) => `<button type="button" class="btn btn-sm ${draft.targetBoardScore === sc ? 'btn-primary' : ''}" data-ob-score="${sc}">${sc}%+</button>`).join('')}
      </div>
      <div class="ob-slider-card">
        <div class="ob-tier-banner" id="obTierBanner">
          <span id="obTierLabel">${esc(tierLabel)}</span>
          <span id="obEstTime">⏱ ~${estMins} ${t('min / day', 'मिनट / दिन')}</span>
        </div>
        <div class="ob-slider-group">
          <div class="ob-slider-head">
            <span>🎯 ${t('Daily Practice Questions', 'दैनिक अभ्यास प्रश्न')}</span>
            <span class="ob-slider-val" id="obValQuestions">${qGoal} Qs</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderObQuestions" min="10" max="60" step="5" value="${qGoal}" />
        </div>
        <div class="ob-slider-group">
          <div class="ob-slider-head">
            <span>🃏 ${t('Daily Revision Flashcards', 'दैनिक रिवीज़न कार्ड')}</span>
            <span class="ob-slider-val" id="obValCards">${cGoal} ${t('cards', 'कार्ड')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderObCards" min="5" max="40" step="5" value="${cGoal}" />
        </div>
        <div class="ob-slider-group">
          <div class="ob-slider-head">
            <span>📖 ${t('Unread Chapters / Day', 'नए अध्याय / दिन')}</span>
            <span class="ob-slider-val" id="obValChapters">${chGoal} Ch</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderObChapters" min="1" max="3" step="1" value="${chGoal}" />
        </div>
      </div>
    `;
  }

  return `
    <div class="onboarding-backdrop no-print" id="onboardingWizardBackdrop" role="dialog" aria-modal="true" aria-label="${t('Quick Personalization Setup', 'त्वरित पर्सनलाइजेशन सेटअप')}">
      <div class="onboarding-modal">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
          ${renderAbhyasOsLogoHtml({ size: 32, showWordmark: true, showTagline: true })}
          <button type="button" class="btn btn-sm" id="btnOnboardingSkip" style="padding:8px 16px;min-height:36px;font-size:12.5px;font-weight:700;">${t('Skip →', 'छोड़ें →')}</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:11.4px;font-weight:900;color:var(--brand);letter-spacing:0.03em;">${t(`Step ${step} of ${totalSteps}`, `चरण ${step} / ${totalSteps}`)} · ${progressPct}%</span>
        </div>
        <div class="onboarding-progress-track">
          <div class="onboarding-progress-fill" style="width:${progressPct}%;"></div>
        </div>
        <div class="onboarding-step-stage ${stageDirCls}">
          ${stepContent}
        </div>
        <div class="onboarding-footer">
          ${step > 1 ? `<button type="button" class="btn btn-sm" id="btnOnboardingPrev">← ${t('Back', 'पीछे')}</button>` : '<span></span>'}
          <div style="display:flex;gap:8px;align-items:center;">
            ${
              step < totalSteps
                ? `<button type="button" class="btn btn-primary btn-sm" id="btnOnboardingNext">${t('Continue →', 'आगे बढ़ें →')}</button>`
                : `<button type="button" class="btn btn-primary btn-sm" id="btnOnboardingFinish">✓ ${t('Start Studying', 'पढ़ाई शुरू करें')}</button>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}
