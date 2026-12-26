import type { CrashReportRecord } from '../services/crashReporterService';
import type { UserRole } from '../services/masterFirebase';
import { DEFAULT_CONTENT_CDN_CONFIG } from '@content-client/cloudflareContentService';
import { BIHAR_DISTRICTS } from '@shared/data/communitySync';
import {
  APP_FEATURES_CATALOG,
  DEFAULT_FEATURE_CONTROLS,
  FEATURE_CONTROL_SCOPES,
  type AppFeatureId,
} from '../services/featureControlService';
import {
  BANK_SUBJECTS,
  BANK_TRACKS,
  loadImportedQuestions,
} from '../services/questionBankService';
import { getWhatsAppCloudApiConfig } from '../services/otpVerificationService';
import { STUDIO_COLLECTIONS } from '../services/firebaseStudioService';
import firestoreRulesText from '../../../../services/firebase/firestore.rules?raw';
import { renderAbhyasOsLogoHtml } from './abhyasBrand';
import { THEME_PRESETS } from '@shared/utils/themeRegistry';
import {
  roleBadgeMeta,
  type FirebaseUiContext,
} from './firebaseCloudPanels';
// Admin Workspace CSS ships with this lazy chunk (not the first-paint stylesheet).
import '../styles/11-admin-workspace.css';

function t(isEn: boolean, en: string, hi: string): string {
  return isEn ? en : hi;
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveEffectiveRole(ctx: FirebaseUiContext): UserRole | null {
  if (!ctx.profile) return null;
  if ((ctx.profile.role === 'admin' || ctx.profile.role === 'tester') && ctx.viewAsRole) return ctx.viewAsRole;
  return ctx.profile.role;
}

export function renderTopperLoungeModalHtml(ctx: FirebaseUiContext): string {
  if (!ctx.topperModalOpen) return '';
  const p = ctx.profile;
  const effRole = resolveEffectiveRole(ctx);
  const isVip = effRole === 'topper' || effRole === 'admin';
  const r = ctx.roadToTopper;

  return `
    <div class="modal-backdrop open no-print" id="topperLoungeBackdrop">
      <div class="modal-card fb-lounge-modal" role="dialog" aria-modal="true" aria-label="${escHtml(t(ctx.isEn, 'All-India Topper Lounge', 'ऑल-इंडिया टॉपर लाउंज'))}">
        <div class="fb-modal-head fb-lounge-head">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="fb-gold-crest">🏅</span>
            <div>
              <h3 style="margin:0;font-size:16px;font-weight:900;">${escHtml(t(ctx.isEn, 'All-India Topper Lounge', 'ऑल-इंडिया टॉपर लाउंज'))}</h3>
              <div style="font-size:11.5px;color:var(--muted);">
                ${
                  isVip
                    ? escHtml(t(ctx.isEn, 'Verified Gold Topper Access · Zero Master DB Notes Hosting', 'वेरिफ़ाइड गोल्ड टॉपर एक्सेस · ज़ीरो मास्टर DB नोट्स होस्टिंग'))
                    : escHtml(t(ctx.isEn, 'Read Topper Strategies & track your Road to Topper Badge', 'टॉपर रणनीति पढ़ें और अपना टॉपर बैज अनलॉक करें'))
                }
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseTopperLounge">✕</button>
        </div>

        <div class="fb-tab-strip">
          <button type="button" class="fb-tab-btn ${ctx.topperTab === 'leaderboard' ? 'active' : ''}" data-topper-tab="leaderboard">🏆 ${escHtml(t(ctx.isEn, 'Topper Leaderboard', 'टॉपर लीडरबोर्ड'))}</button>
          <button type="button" class="fb-tab-btn ${ctx.topperTab === 'hard_mock' ? 'active' : ''}" data-topper-tab="hard_mock">🔥 ${escHtml(t(ctx.isEn, 'Hard-Mode Mocks', 'हार्ड-मोड मॉक'))}</button>
          <button type="button" class="fb-tab-btn ${ctx.topperTab === 'notes' ? 'active' : ''}" data-topper-tab="notes">✍️ ${escHtml(t(ctx.isEn, 'Strategy Notes', 'रणनीति नोट्स'))}</button>
        </div>

        <div class="fb-modal-body">
          ${
            !isVip
              ? `
            <div class="fb-road-banner-compact">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                <strong>🎯 ${escHtml(t(ctx.isEn, 'Your Road to Topper Badge', 'टॉपर बैज की आपकी प्रगति'))}</strong>
                <span>${r.overallPct}%</span>
              </div>
              <div class="fb-road-track"><div class="fb-road-fill" style="width:${r.overallPct}%;"></div></div>
              <div class="fb-road-milestones" style="margin-top:6px;">
                <span class="fb-road-chip ${r.accuracyDone ? 'done' : ''}">${r.accuracyPct}%/${r.targetAccuracyPct}% ${escHtml(t(ctx.isEn, 'Accuracy', 'सटीकता'))}</span>
                <span class="fb-road-chip ${r.streakDone ? 'done' : ''}">${r.streakDays}/${r.targetStreakDays}d ${escHtml(t(ctx.isEn, 'Streak', 'स्ट्रीक'))}</span>
                <span class="fb-road-chip ${r.testsDone ? 'done' : ''}">${r.testsCompleted}/${r.targetTests} ${escHtml(t(ctx.isEn, 'Tests', 'टेस्ट'))}</span>
              </div>
            </div>
          `
              : ''
          }

          ${
            ctx.topperTab === 'leaderboard'
              ? (() => {
                  const lb = ctx.leaderboardConfig || {
                    enabled: true,
                    allowGuestView: true,
                    showRank: true,
                    showScore: true,
                    showLocation: true,
                    showStreak: true,
                    showNotesButton: true,
                    maxEntries: 25,
                    headline: 'Verified Gold Toppers across India (Zero-PII Showcase)',
                  };
                  if (!lb.enabled) {
                    return `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Leaderboard is currently hidden by the Administrator.', 'लीडरबोर्ड अभी एडमिन द्वारा छिपाया गया है।'))}</div>`;
                  }
                  const rows = ctx.topperLeaderboard.slice(0, lb.maxEntries || 25);
                  return `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
              <span style="font-size:12px;font-weight:700;color:var(--muted);">${escHtml(lb.headline || t(ctx.isEn, 'Verified Gold Toppers across India (Zero-PII Showcase)', 'भारत भर के वेरिफ़ाइड गोल्ड टॉपर्स'))}</span>
              <button type="button" class="btn btn-sm" id="btnRefreshTopperLb">🔄 ${escHtml(t(ctx.isEn, 'Refresh', 'रीफ़्रेश'))}</button>
            </div>
            ${
              !p && !lb.allowGuestView
                ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Sign in with Google to view the live All-India Topper Leaderboard.', 'लाइव ऑल-इंडिया टॉपर लीडरबोर्ड देखने के लिए Google से साइन इन करें।'))}</div>`
                : ctx.topperLoading
                  ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Loading verified toppers...', 'वेरिफ़ाइड टॉपर्स लोड हो रहे हैं...'))}</div>`
                  : rows.length === 0
                    ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No verified toppers listed yet. Reach 85%+ accuracy & 7-day streak or get promoted by Admin!', 'अभी कोई वेरिफ़ाइड टॉपर सूचीबद्ध नहीं है। 85%+ सटीकता व 7-दिन की स्ट्रीक हासिल करें!'))}</div>`
                    : `<div class="fb-table-list">
                        <div class="fb-topper-header">
                          ${lb.showRank ? `<div class="fb-topper-rank">${escHtml(t(ctx.isEn, 'Rank', 'रैंक'))}</div>` : ''}
                          <div class="fb-topper-name-col">${escHtml(t(ctx.isEn, 'Name', 'नाम'))}</div>
                          ${lb.showScore ? `<div class="fb-topper-meta-col">${escHtml(t(ctx.isEn, 'Score', 'स्कोर'))}</div>` : ''}
                          ${lb.showStreak ? `<div class="fb-topper-meta-col">${escHtml(t(ctx.isEn, 'Streak', 'स्ट्रीक'))}</div>` : ''}
                          ${lb.showLocation ? `<div class="fb-topper-meta-col">${escHtml(t(ctx.isEn, 'Location', 'स्थान'))}</div>` : ''}
                          ${lb.showNotesButton ? `<div class="fb-topper-notes-col">${escHtml(t(ctx.isEn, 'Notes', 'नोट्स'))}</div>` : ''}
                        </div>
                        ${rows
                          .map((tp, i) => {
                            const metaParts: string[] = [];
                            if (lb.showLocation) metaParts.push(`📍 ${escHtml(tp.district)}, ${escHtml(tp.state)}`);
                            if (lb.showStreak) metaParts.push(`🔥 ${tp.streakDays}d`);
                            if (lb.showScore) metaParts.push(`🎯 ${tp.avgScore}%`);
                            return `
                          <div class="fb-topper-row">
                            ${lb.showRank ? `<div class="fb-topper-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}</div>` : ''}
                            <div style="min-width:0;flex:1;">
                              <div class="fb-topper-name">${escHtml(tp.name)} <span class="fb-gold-mini">🏅 ${escHtml(t(ctx.isEn, 'Topper', 'टॉपर'))}</span></div>
                              ${metaParts.length ? `<div class="fb-topper-meta">${metaParts.join(' · ')}</div>` : ''}
                            </div>
                            ${lb.showNotesButton ? `<button type="button" class="btn btn-sm" data-read-topper-notes="${escHtml(tp.uid)}">📖 ${escHtml(t(ctx.isEn, `Notes (${tp.notesCount})`, `नोट्स (${tp.notesCount})`))}</button>` : ''}
                          </div>
                        `;
                          })
                          .join('')}
                      </div>`
            }
          `;
                })()
              : ctx.topperTab === 'hard_mock'
                ? `
            <div class="fb-hard-mock-intro">
              <strong>🔥 ${escHtml(t(ctx.isEn, 'Exclusive Hard-Mode BSEB Board Challenge', 'विशेष हार्ड-मोड BSEB बोर्ड चैलेंज'))}</strong>
              <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">
                ${escHtml(t(ctx.isEn, 'Strict 35-question, 30-minute timed CBT simulation with exam lock shield and instant accuracy analytics.', 'सख्त 35 प्रश्न, 30 मिनट का टाइम्ड CBT सिमुलेशन व सटीकता विश्लेषण।'))}
              </p>
            </div>
            <div class="fb-hard-mock-grid">
              ${[
                { id: 'physics', nameEn: 'Physics Hard-Mode 35', nameHi: 'भौतिकी हार्ड-मोड 35', ico: '⚛️' },
                { id: 'chemistry', nameEn: 'Chemistry Hard-Mode 35', nameHi: 'रसायन विज्ञान हार्ड-मोड 35', ico: '⚗️' },
                { id: 'mathematics', nameEn: 'Maths Hard-Mode 35', nameHi: 'गणित हार्ड-मोड 35', ico: '📐' },
                { id: 'biology', nameEn: 'Biology Hard-Mode 35', nameHi: 'जीव विज्ञान हार्ड-मोड 35', ico: '🧬' },
              ]
                .map(
                  (m) => `
                <div class="fb-hard-mock-card">
                  <div style="font-size:20px;">${m.ico}</div>
                  <div style="font-weight:800;font-size:13px;">${escHtml(t(ctx.isEn, m.nameEn, m.nameHi))}</div>
                  <div style="font-size:11px;color:var(--muted);">35 Qs · 30 min · Strict CBT</div>
                  <button type="button" class="btn btn-primary btn-sm" data-launch-hard-mock="${m.id}" ${!isVip && !r.qualified ? 'disabled title="Unlock Topper Badge (85% avg + 7d streak + 3 tests) to access"' : ''}>
                    ${isVip || r.qualified ? escHtml(t(ctx.isEn, 'Start Hard Mock →', 'हार्ड मॉक शुरू करें →')) : escHtml(t(ctx.isEn, '🔒 Unlock at Topper', '🔒 टॉपर पर अनलॉक'))}
                  </button>
                </div>
              `,
                )
                .join('')}
            </div>
          `
                : `
            ${
              isVip
                ? `
              <div class="fb-note-publisher">
                <div style="font-weight:800;font-size:13px;margin-bottom:6px;">✍️ ${escHtml(t(ctx.isEn, 'Publish Strategy Note (Hosted on YOUR Personal Firebase public_notes)', 'रणनीति नोट प्रकाशित करें (आपके पर्सनल Firebase public_notes पर होस्ट)'))}</div>
                <div class="fb-publisher-row">
                  <select id="selTopperNoteSubject" class="fb-input">
                    ${['physics', 'chemistry', 'mathematics', 'biology']
                      .map((s) => `<option value="${s}" ${ctx.noteSubjectDraft === s ? 'selected' : ''}>${s.toUpperCase()}</option>`)
                      .join('')}
                  </select>
                  <input type="text" id="inpTopperNoteTitle" class="fb-input" maxlength="120" placeholder="${escHtml(t(ctx.isEn, 'Strategy title (e.g. How to score 95+ in Biology Diagrams)', 'रणनीति शीर्षक'))}" value="${escHtml(ctx.noteTitleDraft)}" />
                </div>
                <textarea id="txtTopperNoteBody" class="fb-textarea" rows="3" maxlength="4000" placeholder="${escHtml(t(ctx.isEn, 'Write concise chapter priority, high-yield formulas, or exam hall tips...', 'अध्याय प्राथमिकता, महत्वपूर्ण सूत्र या परीक्षा हॉल टिप्स लिखें...'))}">${escHtml(ctx.noteBodyDraft)}</textarea>
                <div class="fb-publisher-row" style="margin-top:6px;">
                  <input type="text" id="inpTopperNoteTags" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Tags (comma separated, e.g. NCERT, 5M, Diagrams)', 'टैग्स (कॉमा से अलग)'))}" value="${escHtml(ctx.noteTagsDraft)}" />
                  <button type="button" class="btn btn-primary btn-sm" id="btnPublishTopperNote" ${ctx.notePublishing ? 'disabled' : ''}>
                    ${ctx.notePublishing ? escHtml(t(ctx.isEn, 'Publishing...', 'प्रकाशित...')) : escHtml(t(ctx.isEn, '🚀 Publish Note', '🚀 प्रकाशित करें'))}
                  </button>
                </div>
                ${ctx.noteStatusToast ? `<div style="margin-top:6px;font-size:11.5px;font-weight:700;color:var(--brand);">${escHtml(ctx.noteStatusToast)}</div>` : ''}
              </div>
            `
                : ''
            }

            <div style="margin-top:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong style="font-size:12.5px;">
                  ${
                    ctx.selectedTopperAuthor
                      ? `📖 ${escHtml(ctx.selectedTopperAuthor.name)} (${escHtml(ctx.selectedTopperAuthor.district)}) — ${escHtml(t(ctx.isEn, 'Personal Vault public_notes', 'पर्सनल वॉल्ट public_notes'))}`
                      : escHtml(t(ctx.isEn, 'Published Topper Strategy Notes (0 Master DB Load)', 'प्रकाशित टॉपर रणनीति नोट्स'))
                  }
                </strong>
                ${ctx.selectedTopperAuthor ? `<button type="button" class="btn btn-sm" id="btnClearTopperAuthor">✕ ${escHtml(t(ctx.isEn, 'My Notes', 'मेरे नोट्स'))}</button>` : ''}
              </div>
              ${
                ctx.topperNotesLoading
                  ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Connecting directly to Topper personal Firebase...', 'टॉपर के पर्सनल Firebase से सीधे जुड़ रहे हैं...'))}</div>`
                  : ctx.topperNotes.length === 0
                    ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Select any verified Topper from the Leaderboard tab to read their public_notes, or publish your own if you are a Topper.', 'लीडरबोर्ड टैब से किसी टॉपर को चुनकर उनके नोट्स पढ़ें।'))}</div>`
                    : ctx.topperNotes
                        .map(
                          (n) => `
                        <article class="fb-note-card">
                          <div class="fb-note-card-head">
                            <strong>${escHtml(n.title)}</strong>
                            <span class="fb-tag-pill">${escHtml(n.subjectId.toUpperCase())}</span>
                          </div>
                          <div class="fb-note-card-meta">🏅 ${escHtml(n.authorName)} · 📍 ${escHtml(n.authorDistrict)} · ${n.source === 'personal_firebase' ? '☁️ Direct Personal Vault' : '🔒 Local'}</div>
                          <p class="fb-note-card-body">${escHtml(n.body)}</p>
                          ${
                            n.tags.length
                              ? `<div class="fb-note-tags">${n.tags.map((tg) => `<span class="fb-tag-pill">#${escHtml(tg)}</span>`).join('')}</div>`
                              : ''
                          }
                        </article>
                      `,
                        )
                        .join('')
              }
            </div>
          `
          }
        </div>
      </div>
    </div>
  `;
}

export function renderMentorHubModalHtml(ctx: FirebaseUiContext): string {
  if (!ctx.mentorModalOpen) return '';
  const p = ctx.profile;
  if (!p || (p.role !== 'mentor' && p.role !== 'admin')) return '';

  return `
    <div class="modal-backdrop open no-print" id="mentorHubBackdrop">
      <div class="modal-card fb-admin-modal" role="dialog" aria-modal="true" aria-label="${escHtml(t(ctx.isEn, 'Mentor District Hub', 'मेंटर ज़िला हब'))}">
        <div class="fb-modal-head">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:900;">🧭 ${escHtml(t(ctx.isEn, 'Mentor District Progress Hub', 'मेंटर ज़िला प्रगति हब'))}</h3>
            <div style="font-size:11.5px;color:var(--muted);">
              ${escHtml(t(ctx.isEn, `Zero-PII student progress summaries scoped to ${p.role === 'admin' ? ctx.mentorDistrictFilter : p.district}`, `${p.role === 'admin' ? ctx.mentorDistrictFilter : p.district} ज़िले के छात्रों की प्रगति`))}
            </div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseMentorHub">✕</button>
        </div>

        <div class="fb-filter-bar">
          ${
            p.role === 'admin'
              ? `
            <select id="selMentorDistrict" class="fb-input">
              <option value="all" ${ctx.mentorDistrictFilter === 'all' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'All Districts', 'सभी ज़िले'))}</option>
              ${BIHAR_DISTRICTS.map((d) => `<option value="${escHtml(d)}" ${ctx.mentorDistrictFilter === d ? 'selected' : ''}>${escHtml(d)}</option>`).join('')}
            </select>
          `
              : `<span class="fb-tag-pill">📍 ${escHtml(p.district)} (${escHtml(t(ctx.isEn, 'Assigned District', 'नियुक्त ज़िला'))})</span>`
          }
          <button type="button" class="btn btn-primary btn-sm" id="btnRefreshMentorRoster">🔄 ${escHtml(t(ctx.isEn, 'Refresh Roster', 'रीफ़्रेश करें'))}</button>
        </div>

        <div class="fb-modal-body">
          ${ctx.mentorError ? `<div class="fb-inline-err">${escHtml(ctx.mentorError)}</div>` : ''}
          ${
            ctx.mentorLoading
              ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Loading district student summaries...', 'ज़िला छात्र प्रगति लोड हो रही है...'))}</div>`
              : ctx.mentorStudents.length === 0
                ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No students found in this district yet.', 'इस ज़िले में अभी कोई छात्र नहीं मिला।'))}</div>`
                : `
              <div class="fb-admin-table-wrap">
                <table class="fb-admin-table">
                  <thead>
                    <tr>
                      <th>${escHtml(t(ctx.isEn, 'Student', 'छात्र'))}</th>
                      <th>${escHtml(t(ctx.isEn, 'Role', 'भूमिका'))}</th>
                      <th>${escHtml(t(ctx.isEn, 'Avg Score', 'औसत अंक'))}</th>
                      <th>${escHtml(t(ctx.isEn, 'Streak', 'स्ट्रीक'))}</th>
                      <th>${escHtml(t(ctx.isEn, 'Chapters', 'अध्याय'))}</th>
                      <th>${escHtml(t(ctx.isEn, 'Tests', 'टेस्ट'))}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${ctx.mentorStudents
                      .map(
                        (st) => `
                      <tr>
                        <td><strong>${escHtml(st.name)}</strong><div class="fb-cell-sub">📍 ${escHtml(st.district)}</div>${st.dualProgress ? `<div class="fb-cell-sub">🎯 Board ${st.dualProgress.boardPct}% \u00b7 NEET ${st.dualProgress.neetPct}% \u00b7 JEE ${st.dualProgress.jeePct}%${st.dualProgress.weakest && st.dualProgress.weakest[0] ? ` \u00b7 \u26a0 ${escHtml(st.dualProgress.weakest[0].chapter)} ${st.dualProgress.weakest[0].acc}%` : ''}</div>` : ''}</td>
                        <td><span class="fb-role-pill role-${escHtml(st.role)}">${escHtml(st.role.toUpperCase())}</span></td>
                        <td><strong>${st.avgScore}%</strong></td>
                        <td>🔥 ${st.streakDays}d</td>
                        <td>${st.completedChapters}</td>
                        <td>${st.testsCount}</td>
                      </tr>
                    `,
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
          }
        </div>
      </div>
    </div>
  `;
}

export function renderAdminDashboardModalHtml(ctx: FirebaseUiContext): string {
  if (!ctx.adminModalOpen) return '';
  const p = ctx.profile;
  // Strict client guard (mirrored by Firestore rules)
  if (!p || p.role !== 'admin') return '';

  const openCrashCount = ctx.adminCrashReports.filter((r) => r.status === 'open').length;

  const activePreviewRole = ctx.viewAsRole || 'admin';
  const viewAsRoles: UserRole[] = ['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'];
  const tabBtn = (id: string, icon: string, en: string, hi: string, badgeHtml = '') =>
    `<button type="button" role="tab" class="fb-admin-tab-btn ${ctx.adminTab === id ? 'active' : ''}" data-admin-tab="${id}">${icon} <span>${escHtml(t(ctx.isEn, en, hi))}</span>${badgeHtml}</button>`;
  const crashBadge = openCrashCount > 0 ? `<span class="fb-crash-count-badge">${openCrashCount}</span>` : '';

  return `
    <div class="modal-backdrop open no-print" id="adminDashBackdrop">
      <div class="modal-card fb-admin-modal" role="dialog" aria-modal="true" aria-label="${escHtml(t(ctx.isEn, 'AbhyasOS Owner Admin Console', 'AbhyasOS ओनर एडमिन कंसोल'))}">
        <div class="fb-modal-head fb-admin-head">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
            ${renderAbhyasOsLogoHtml({ size: 32, showWordmark: false })}
            <div style="min-width:0;">
              <h3 style="margin:0;font-size:15.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">👑 ${escHtml(t(ctx.isEn, 'AbhyasOS — Owner Admin Console', 'AbhyasOS — ओनर एडमिन कंसोल'))}</h3>
              <div class="fb-admin-head-sub">
                ${escHtml(t(ctx.isEn, 'Master Directory · RBAC · Vault Inspector · Triage', 'मास्टर डायरेक्टरी · RBAC · वॉल्ट इंस्पेक्टर · रिपोर्ट्स'))}
              </div>
            </div>
          </div>
          <div class="fb-admin-head-actions">
            <label class="fb-admin-viewas-inline">
              <span>👁️ ${escHtml(t(ctx.isEn, 'View As:', 'रोल:'))}</span>
              <select id="selAdminViewAsRole" class="fb-input fb-admin-viewas-select" aria-label="${escHtml(t(ctx.isEn, 'View As Role', 'रोल प्रीव्यू'))}">
                ${viewAsRoles
                  .map((r) => {
                    const m = roleBadgeMeta(r);
                    return `<option value="${r}" ${activePreviewRole === r ? 'selected' : ''}>${m.icon} ${escHtml(t(ctx.isEn, m.labelEn, m.labelHi))}</option>`;
                  })
                  .join('')}
              </select>
            </label>
            <button type="button" class="btn btn-sm" id="btnCloseAdminDashboard" aria-label="${escHtml(t(ctx.isEn, 'Close Admin Console', 'एडमिन कंसोल बंद करें'))}">✕</button>
          </div>
        </div>

        ${
          ctx.inspectorOpen
            ? renderStudentVaultInspectorPanelHtml(ctx)
            : `
          <div class="fb-admin-workspace">
            <aside class="fb-admin-sidebar" role="tablist" aria-label="${escHtml(t(ctx.isEn, 'Admin Sections', 'एडमिन अनुभाग'))}">
              <div class="fb-admin-nav-group">
                <div class="fb-admin-nav-label">${escHtml(t(ctx.isEn, 'Users & RBAC', 'उपयोगकर्ता व RBAC'))}</div>
                ${tabBtn('users', '👥', 'User Directory & Roles', 'उपयोगकर्ता व भूमिकाएँ')}
                ${tabBtn('roles', '🎭', 'Role Architect', 'Role Architect')}
                ${tabBtn('teamrooms', '🏁', 'Team Test Rooms', 'टीम टेस्ट रूम्स')}
              </div>
              <div class="fb-admin-nav-group">
                <div class="fb-admin-nav-label">${escHtml(t(ctx.isEn, 'Content & Tests', 'कंटेंट व टेस्ट'))}</div>
                ${tabBtn('questions', '📚', 'Question Sync & Bank', 'पूर्ण प्रश्न सिंक व बैंक')}
                ${tabBtn('megatest', '🧪', 'Mega Test Config', 'मेगा टेस्ट कॉन्फ़िग')}
                ${tabBtn('leaderboard', '🏆', 'Leaderboard Controls', 'लीडरबोर्ड नियंत्रण')}
                ${tabBtn('aigen', '🤖', 'AI Batch Generator', 'AI बैच जेनरेटर')}
              </div>
              <div class="fb-admin-nav-group">
                <div class="fb-admin-nav-label">${escHtml(t(ctx.isEn, 'Gateways & Config', 'गेटवे व कॉन्फ़िग'))}</div>
                ${tabBtn('features', '🎛️', 'Feature Controls', 'फ़ीचर नियंत्रण')}
                ${tabBtn('cloudotp', '🔐', 'Auth & OTP Gateway', 'Auth & OTP Gateway')}
                ${tabBtn('contentcdn', '☁️', 'Cloudflare R2 & CDN', 'Cloudflare R2 व CDN')}
                ${tabBtn('alerts', '📣', 'Broadcast Center', 'ब्रॉडकास्ट सेंटर')}
                ${tabBtn('studio', '🔥', 'Firebase Studio', 'Firebase Studio')}
              </div>
              <div class="fb-admin-nav-group">
                <div class="fb-admin-nav-label">${escHtml(t(ctx.isEn, 'Logs & Safety', 'लॉग व सुरक्षा'))}</div>
                ${tabBtn('crashes', '🐞', 'Crash & Glitch Reports', 'क्रैश व ग्लिच रिपोर्ट्स', crashBadge)}
                ${tabBtn('uninstall', '🔒', 'Uninstall Control', 'अनइंस्टॉल कंट्रोल')}
                ${tabBtn('audit', '📜', 'Audit Log', 'ऑडिट लॉग')}
                ${tabBtn('deletions', '🗑️', 'Deletion Requests', 'डेटा डिलीट अनुरोध')}
              </div>
            </aside>
            <div class="fb-admin-main">

          ${
            ctx.adminTab === 'deletions'
              ? renderAdminDeletionRequestsPanelHtml(ctx)
              : ctx.adminTab === 'audit'
              ? renderAdminAuditLogPanelHtml(ctx)
              : ctx.adminTab === 'contentcdn'
              ? renderAdminContentCdnPanelHtml(ctx)
              : ctx.adminTab === 'teamrooms'
              ? renderAdminTeamRoomsPanelHtml(ctx)
              : ctx.adminTab === 'crashes'
              ? renderAdminCrashReportsPanelHtml(ctx)
              : ctx.adminTab === 'questions'
                ? renderAdminQuestionsPanelHtml(ctx)
                : ctx.adminTab === 'features'
                  ? renderAdminFeaturesPanelHtml(ctx)
                  : ctx.adminTab === 'leaderboard'
                    ? renderAdminLeaderboardPanelHtml(ctx)
                  : ctx.adminTab === 'megatest'
                  ? renderAdminMegaTestPanelHtml(ctx)
                  : ctx.adminTab === 'alerts'
                    ? renderAdminAlertsPanelHtml(ctx)
                    : ctx.adminTab === 'aigen'
                      ? renderAdminAiGeneratorPanelHtml(ctx)
                      : ctx.adminTab === 'studio'
                        ? renderAdminFirebaseStudioPanelHtml(ctx)
                        : ctx.adminTab === 'roles'
                          ? renderAdminRolesPanelHtml(ctx)
                          : ctx.adminTab === 'uninstall'
                        ? renderAdminUninstallPanelHtml(ctx)
                        : ctx.adminTab === 'cloudotp'
                          ? renderAdminCloudOtpPanelHtml(ctx)
                          : `
          <div class="fb-filter-bar">
            <input type="search" id="inpAdminEmailSearch" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Search email prefix...', 'ईमेल से खोजें...'))}" value="${escHtml(ctx.adminEmailFilter)}" />
            <select id="selAdminDistrict" class="fb-input">
              <option value="all" ${ctx.adminDistrictFilter === 'all' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'All Districts', 'सभी ज़िले'))}</option>
              ${BIHAR_DISTRICTS.map((d) => `<option value="${escHtml(d)}" ${ctx.adminDistrictFilter === d ? 'selected' : ''}>${escHtml(d)}</option>`).join('')}
            </select>
            <select id="selAdminRole" class="fb-input">
              <option value="all" ${ctx.adminRoleFilter === 'all' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'All Roles', 'सभी भूमिकाएँ'))}</option>
              <option value="student" ${ctx.adminRoleFilter === 'student' ? 'selected' : ''}>Student</option>
              <option value="topper" ${ctx.adminRoleFilter === 'topper' ? 'selected' : ''}>Topper</option>
              <option value="mentor" ${ctx.adminRoleFilter === 'mentor' ? 'selected' : ''}>Mentor</option>
              <option value="tutor" ${ctx.adminRoleFilter === 'tutor' ? 'selected' : ''}>👨‍🏫 Tutor</option>
              <option value="tester" ${ctx.adminRoleFilter === 'tester' ? 'selected' : ''}>🧪 Tester</option>
              <option value="admin" ${ctx.adminRoleFilter === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" id="btnAdminApplyFilters">🔍 ${escHtml(t(ctx.isEn, 'Filter', 'फ़िल्टर'))}</button>
          </div>

          <div class="fb-modal-body">
            ${ctx.adminError ? `<div class="fb-inline-err" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;"><span>${escHtml(ctx.adminError)}</span><button type="button" class="btn btn-sm" id="btnAdminRetryUsers">🔄 ${escHtml(t(ctx.isEn, 'Retry', 'पुनः प्रयास करें'))}</button></div>` : ''}
            ${ctx.adminToast ? `<div class="fb-inline-ok">${escHtml(ctx.adminToast)}</div>` : ''}

            ${
              ctx.adminLoading
                ? `<div class="fb-skeleton-wrap">
                     <div class="fb-skeleton-head">⏳ ${escHtml(t(ctx.isEn, 'Loading users...', 'उपयोगकर्ता लोड हो रहे हैं...'))}</div>
                     <div class="fb-admin-table-wrap">
                       <table class="fb-admin-table fb-skeleton-table">
                         <thead><tr><th>${escHtml(t(ctx.isEn, 'User & Location', 'उपयोगकर्ता व ज़िला'))}</th><th>${escHtml(t(ctx.isEn, 'Storage Vault', 'स्टोरेज वॉल्ट'))}</th><th>${escHtml(t(ctx.isEn, 'Stats', 'आँकड़े'))}</th><th>${escHtml(t(ctx.isEn, 'Role Control', 'भूमिका नियंत्रण'))}</th><th>${escHtml(t(ctx.isEn, 'Vault Inspector', 'वॉल्ट इंस्पेक्टर'))}</th></tr></thead>
                         <tbody>
                           ${[1, 2, 3, 4, 5].map(() => `<tr><td><div class="fb-skel-line w-70"></div><div class="fb-skel-line w-50"></div></td><td><div class="fb-skel-pill"></div></td><td><div class="fb-skel-line w-60"></div></td><td><div class="fb-skel-pill"></div></td><td><div class="fb-skel-pill"></div></td></tr>`).join('')}
                         </tbody>
                       </table>
                     </div>
                   </div>`
                : ctx.adminUsers.length === 0
                  ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No users match the active filters.', 'चयनित फ़िल्टर से कोई उपयोगकर्ता नहीं मिला।'))}</div>`
                  : `
                <div class="fb-admin-table-wrap">
                  <table class="fb-admin-table">
                    <thead>
                      <tr>
                        <th>${escHtml(t(ctx.isEn, 'User & Location', 'उपयोगकर्ता व ज़िला'))}</th>
                        <th>${escHtml(t(ctx.isEn, 'Storage Vault', 'स्टोरेज वॉल्ट'))}</th>
                        <th>${escHtml(t(ctx.isEn, 'Stats', 'आँकड़े'))}</th>
                        <th>${escHtml(t(ctx.isEn, 'Role Control', 'भूमिका नियंत्रण'))}</th>
                        <th>${escHtml(t(ctx.isEn, 'Vault Inspector', 'वॉल्ट इंस्पेक्टर'))}</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${ctx.adminUsers
                        .map((u) => {
                          const isSelfAdmin = u.role === 'admin';
                          const saving = ctx.adminRoleSavingUid === u.uid;
                          return `
                          <tr>
                            <td>
                              <strong>${escHtml(u.name)}</strong>
                              <div class="fb-cell-sub">${escHtml(u.email)}</div>
                              <div class="fb-cell-sub">${u.storageMode === 'cloud_sync' || u.storageMode === 'personal_firebase' ? '✓ Cloud sync' : '🔒 Local only'} · ${u.diagnosticConsent ? '🔓 Support consent ON' : '🕵️ Anonymized'}</div>
                              <div class="fb-cell-sub">📍 ${escHtml(u.district)}, ${escHtml(u.state)}</div>
                            </td>
                            <td>
                              <span class="fb-vault-tag ${u.storageMode === 'cloud_sync' || u.storageMode === 'personal_firebase' ? 'cloud' : 'local'}">
                                ${u.storageMode === 'cloud_sync' || u.storageMode === 'personal_firebase' ? '☁️ Cloud Sync' : '🔒 Local'}
                              </span>
                            </td>
                            <td>
                              <div>🎯 ${u.topperStats.avgScore}%</div>
                              <div class="fb-cell-sub">🔥 ${u.topperStats.streakDays}d</div>
                            </td>
                            <td>
                              ${
                                isSelfAdmin
                                  ? `<span class="fb-role-pill role-admin">👑 ADMIN</span>`
                                  : `
                                <div class="fb-role-action-row">
                                  <select class="fb-input fb-role-select" data-admin-role-select="${escHtml(u.uid)}" ${saving ? 'disabled' : ''}>
                                    <option value="student" ${u.role === 'student' ? 'selected' : ''}>🎓 Student</option>
                                    <option value="topper" ${u.role === 'topper' ? 'selected' : ''}>🏅 Topper / Educator</option>
                                    <option value="mentor" ${u.role === 'mentor' ? 'selected' : ''}>🧭 Mentor</option>
                                    <option value="tutor" ${u.role === 'tutor' ? 'selected' : ''}>👨‍🏫 Tutor</option>
                                    <option value="tester" ${u.role === 'tester' ? 'selected' : ''}>🧪 QA Tester</option>
                                  </select>
                                  <button type="button" class="btn btn-sm" data-admin-save-role="${escHtml(u.uid)}" ${saving ? 'disabled' : ''}>${saving ? '...' : '✓'}</button>
                                </div>
                              `
                              }
                            </td>
                            <td>
                              <button type="button" class="btn btn-sm" data-admin-inspect-uid="${escHtml(u.uid)}">🔍 ${escHtml(t(ctx.isEn, 'Inspect', 'जाँचें'))}</button>
                              ${u.role !== 'admin' ? `<button type="button" class="btn btn-sm" data-uninstall-release="${escHtml(u.uid)}">🔓 ${escHtml(t(ctx.isEn, 'Release Lock', 'लॉक हटाएँ'))}</button>` : ''}
                            </td>
                          </tr>
                        `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>

                <div class="fb-pagination-bar">
                  <button type="button" class="btn btn-sm" id="btnAdminPrevPage" ${ctx.adminPageIndex <= 0 || ctx.adminLoading ? 'disabled' : ''}>← ${escHtml(t(ctx.isEn, 'Prev 20', 'पिछले 20'))}</button>
                  <span style="font-size:12px;font-weight:700;">${escHtml(t(ctx.isEn, `Page ${ctx.adminPageIndex + 1} · Showing ${ctx.adminUsers.length} users`, `पृष्ठ ${ctx.adminPageIndex + 1} · ${ctx.adminUsers.length} छात्र`))}</span>
                  <button type="button" class="btn btn-sm" id="btnAdminNextPage" ${!ctx.adminHasMore || ctx.adminLoading ? 'disabled' : ''}>${escHtml(t(ctx.isEn, 'Next 20', 'अगले 20'))} →</button>
                </div>
              `
            }
          </div>
        `
          }
            </div>
          </div>
        `
        }
      </div>
    </div>
  `;
}

function formatCrashTimestamp(ts: CrashReportRecord['createdAt']): string {
  try {
    if (ts && typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    // ignore
  }
  return 'Just now';
}

function renderAdminCrashReportsPanelHtml(ctx: FirebaseUiContext): string {
  const openCount = ctx.adminCrashReports.filter((r) => r.status === 'open').length;
  const resolvedCount = ctx.adminCrashReports.length - openCount;
  const crashFilter = ctx.adminCrashStatusFilter || 'all';
  const filteredCrashes = ctx.adminCrashReports.filter((r) => {
    if (crashFilter === 'all') return true;
    return r.status === crashFilter;
  });

  const allQReports = ctx.adminQuestionReports || [];
  const qrStatus = (r: { status?: string }) =>
    r.status === 'reviewing' || r.status === 'resolved' || r.status === 'dismissed' ? r.status : 'open';
  const qrCounts = {
    all: allQReports.length,
    open: allQReports.filter((r) => qrStatus(r) === 'open').length,
    reviewing: allQReports.filter((r) => qrStatus(r) === 'reviewing').length,
    resolved: allQReports.filter((r) => qrStatus(r) === 'resolved').length,
    dismissed: allQReports.filter((r) => qrStatus(r) === 'dismissed').length,
  };
  const qrFilter = ctx.adminQuestionReportStatusFilter || 'all';
  const filteredQReports = allQReports.filter((r) => qrFilter === 'all' || qrStatus(r) === qrFilter);
  const qrBusyId = ctx.adminQuestionReportBusyId || '';

  return `
    <div class="fb-filter-bar" style="justify-content:space-between;align-items:center;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-sm ${crashFilter === 'all' ? 'btn-primary' : ''}" data-admin-crash-filter="all">${escHtml(t(ctx.isEn, 'All', 'सभी'))} (${ctx.adminCrashReports.length})</button>
        <button type="button" class="btn btn-sm ${crashFilter === 'open' ? 'btn-primary' : ''}" data-admin-crash-filter="open">🔴 ${escHtml(t(ctx.isEn, 'Open', 'खुले'))} (${openCount})</button>
        <button type="button" class="btn btn-sm ${crashFilter === 'resolved' ? 'btn-primary' : ''}" data-admin-crash-filter="resolved">✅ ${escHtml(t(ctx.isEn, 'Resolved', 'हल'))} (${resolvedCount})</button>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="btnAdminRefreshCrashes" ${ctx.adminCrashLoading ? 'disabled' : ''}>
        🔄 ${escHtml(t(ctx.isEn, 'Refresh Reports', 'रीफ़्रेश करें'))}
      </button>
    </div>

    <div class="fb-modal-body">
      ${ctx.adminCrashError ? `<div class="fb-inline-err">${escHtml(ctx.adminCrashError)}</div>` : ''}
      ${ctx.adminToast ? `<div class="fb-inline-ok">${escHtml(ctx.adminToast)}</div>` : ''}

      ${
        ctx.adminCrashLoading
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Loading crash & glitch reports from Master Firestore...', 'मास्टर Firestore से क्रैश रिपोर्ट्स लोड हो रही हैं...'))}</div>`
          : ctx.adminCrashReports.length === 0
            ? `<div class="fb-empty-box">🎉 ${escHtml(t(ctx.isEn, 'Zero crash or glitch reports! Everything is running smoothly.', 'कोई क्रैश या ग्लिच रिपोर्ट नहीं! ऐप सुचारु रूप से चल रहा है।'))}</div>`
            : filteredCrashes.length === 0
              ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No crash reports match the selected status filter.', 'चयनित स्थिति फ़िल्टर से कोई क्रैश रिपोर्ट नहीं मिली।'))}</div>`
              : `
          <div class="fb-crash-list">
            ${filteredCrashes
              .map((r) => {
                const isResolved = r.status === 'resolved';
                const expanded = ctx.adminCrashExpandedId === r.id;
                const busy = ctx.adminCrashActionBusyId === r.id;
                const sourceLabel =
                  r.source === 'android_native'
                    ? '📱 Android Native'
                    : r.source === 'manual'
                      ? '📝 Manual Glitch'
                      : r.source === 'promise_rejection'
                        ? '⚡ Async Error'
                        : '🌐 JS Runtime';
                return `
                  <article class="fb-crash-card ${isResolved ? 'is-resolved' : 'is-open'}">
                    <div class="fb-crash-card-head">
                      <div style="min-width:0;flex:1;">
                        <div class="fb-crash-badges">
                          <span class="fb-crash-status-pill ${isResolved ? 'resolved' : 'open'}">${isResolved ? '✓ Resolved' : '● Open'}</span>
                          <span class="fb-tag-pill">${escHtml(sourceLabel)}</span>
                          <span class="fb-tag-pill">📍 ${escHtml(r.screen || 'unknown')}</span>
                          <span class="fb-cell-sub">${escHtml(formatCrashTimestamp(r.createdAt))}</span>
                        </div>
                        <h4 class="fb-crash-msg">${escHtml(r.message)}</h4>
                        ${r.userNote ? `<p class="fb-crash-note">💬 "${escHtml(r.userNote)}"</p>` : ''}
                        <div class="fb-cell-sub" style="margin-top:4px;">
                          👤 ${escHtml(r.userName)} (${escHtml(r.userEmail)}) · ${escHtml(r.appVersion)} · ${escHtml(r.platform)}
                        </div>
                      </div>
                    </div>

                    <div class="fb-crash-actions">
                      <button type="button" class="btn btn-sm" data-admin-crash-toggle="${escHtml(r.id)}">
                        ${expanded ? '▲ ' + escHtml(t(ctx.isEn, 'Hide Stack & Device', 'विवरण छिपाएँ')) : '▼ ' + escHtml(t(ctx.isEn, 'Inspect Stack Trace', 'स्टैक ट्रेस देखें'))}
                      </button>
                      <button type="button" class="btn btn-sm ${isResolved ? '' : 'btn-primary'}" data-admin-crash-resolve="${escHtml(r.id)}" data-admin-crash-next-resolved="${isResolved ? 'false' : 'true'}" ${busy ? 'disabled' : ''}>
                        ${busy ? '...' : isResolved ? '↩ ' + escHtml(t(ctx.isEn, 'Reopen', 'फिर खोलें')) : '✓ ' + escHtml(t(ctx.isEn, 'Mark Resolved', 'हल चिह्नित करें'))}
                      </button>
                      <button type="button" class="btn btn-sm settings-danger-btn" data-admin-crash-delete="${escHtml(r.id)}" ${busy ? 'disabled' : ''}>
                        🗑️ ${escHtml(t(ctx.isEn, 'Delete', 'हटाएँ'))}
                      </button>
                    </div>

                    ${
                      expanded
                        ? `
                      <div class="fb-crash-stack-wrap">
                        <div class="fb-cell-sub" style="margin-bottom:4px;"><strong>Device:</strong> ${escHtml(r.deviceInfo || 'Unknown')}</div>
                        <pre class="fb-crash-stack">${escHtml(r.stackTrace || r.message)}</pre>
                      </div>
                    `
                        : ''
                    }
                  </article>
                `;
              })
              .join('')}
          </div>
        `
      }
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:16px 0 8px;">
        <h4 style="margin:0;font-size:14px;font-weight:900;">🚩 ${escHtml(t(ctx.isEn, 'Question Reports', 'प्रश्न रिपोर्ट्स'))} (${allQReports.length})</h4>
        <div style="display:flex;gap:6px;flex-wrap:wrap;" role="group" aria-label="${escHtml(t(ctx.isEn, 'Question report status filter', 'प्रश्न रिपोर्ट स्थिति फ़िल्टर'))}">
          ${([
            ['all', t(ctx.isEn, 'All', 'सभी'), qrCounts.all],
            ['open', t(ctx.isEn, 'Open', 'खुले'), qrCounts.open],
            ['reviewing', t(ctx.isEn, 'Reviewing', 'समीक्षा में'), qrCounts.reviewing],
            ['resolved', t(ctx.isEn, 'Resolved', 'हल'), qrCounts.resolved],
            ['dismissed', t(ctx.isEn, 'Dismissed', 'खारिज'), qrCounts.dismissed],
          ] as const)
            .map(
              ([val, lbl, cnt]) =>
                `<button type="button" class="btn btn-sm ${qrFilter === val ? 'btn-primary' : ''}" data-admin-qreport-filter="${val}">${escHtml(lbl)} (${cnt})</button>`,
            )
            .join('')}
        </div>
      </div>
      ${allQReports.length === 0
        ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No question reports yet. Students can report any doubtful question from the 🚩 button on it.', 'अभी कोई प्रश्न रिपोर्ट नहीं। छात्र किसी भी संदिग्ध प्रश्न पर 🚩 बटन से रिपोर्ट कर सकते हैं।'))}</div>`
        : filteredQReports.length === 0
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No question reports match the selected status.', 'चयनित स्थिति के लिए कोई प्रश्न रिपोर्ट नहीं मिली।'))}</div>`
          : `<div class="fb-crash-list">${filteredQReports
              .map((r) => {
                const st = qrStatus(r);
                const isDone = st === 'resolved' || st === 'dismissed';
                const busy = qrBusyId === r.id;
                const statusLabel =
                  st === 'resolved'
                    ? '✓ Resolved'
                    : st === 'reviewing'
                      ? '🔎 Reviewing'
                      : st === 'dismissed'
                        ? '✕ Dismissed'
                        : '● Open';
                return `<article class="fb-crash-card ${isDone ? 'is-resolved' : 'is-open'}">
                  <div class="fb-crash-card-head">
                    <div style="min-width:0;flex:1;">
                      <div class="fb-crash-badges">
                        <span class="fb-crash-status-pill ${isDone ? 'resolved' : 'open'}">${escHtml(statusLabel)}</span>
                        <span class="fb-tag-pill">🚩 ${escHtml(r.reason)}</span>
                        <span class="fb-tag-pill">${escHtml(r.subject || '')}${r.chapter ? ' · ' + escHtml(r.chapter) : ''}</span>
                        <span class="fb-cell-sub">${escHtml(new Date(r.ts || 0).toLocaleString())}</span>
                      </div>
                      <h4 class="fb-crash-msg">${escHtml((r.questionText || '').slice(0, 160))}</h4>
                      <p class="fb-crash-note">💬 ${escHtml(r.details || '')}${r.expectedAnswer ? ` · ${escHtml(t(ctx.isEn, 'Expected', 'सही उत्तर'))}: ${escHtml(r.expectedAnswer)}` : ''}</p>
                      <div class="fb-cell-sub">👤 ${escHtml(r.reporterName || 'Student')}</div>
                    </div>
                  </div>
                  <div class="fb-crash-actions">
                    ${st !== 'reviewing' ? `<button type="button" class="btn btn-sm" data-admin-qreport-status="${escHtml(r.id)}" data-admin-qreport-next="reviewing" ${busy ? 'disabled' : ''}>🔎 ${escHtml(t(ctx.isEn, 'Reviewing', 'समीक्षा'))}</button>` : ''}
                    ${st !== 'resolved' ? `<button type="button" class="btn btn-sm btn-primary" data-admin-qreport-status="${escHtml(r.id)}" data-admin-qreport-next="resolved" ${busy ? 'disabled' : ''}>✓ ${escHtml(t(ctx.isEn, 'Resolve', 'हल'))}</button>` : ''}
                    ${st !== 'dismissed' ? `<button type="button" class="btn btn-sm" data-admin-qreport-status="${escHtml(r.id)}" data-admin-qreport-next="dismissed" ${busy ? 'disabled' : ''}>✕ ${escHtml(t(ctx.isEn, 'Dismiss', 'खारिज'))}</button>` : ''}
                    ${st !== 'open' ? `<button type="button" class="btn btn-sm" data-admin-qreport-status="${escHtml(r.id)}" data-admin-qreport-next="open" ${busy ? 'disabled' : ''}>↩ ${escHtml(t(ctx.isEn, 'Reopen', 'फिर खोलें'))}</button>` : ''}
                    <button type="button" class="btn btn-sm settings-danger-btn" data-admin-qreport-delete="${escHtml(r.id)}" ${busy ? 'disabled' : ''}>🗑️ ${escHtml(t(ctx.isEn, 'Delete', 'हटाएँ'))}</button>
                  </div>
                </article>`;
              })
              .join('')}</div>`}
    </div>
  `;
}

function renderAdminTeamRoomsPanelHtml(ctx: FirebaseUiContext): string {
  const rooms = ctx.adminTeamRooms || [];
  const liveCount = rooms.filter((r) => r.status === 'live' || r.status === 'lobby').length;
  return `
    <div class="fb-filter-bar" style="justify-content:space-between;align-items:center;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <span class="fb-tag-pill">👥 ${rooms.length} ${escHtml(t(ctx.isEn, 'Rooms', 'रूम्स'))}</span>
        <span class="fb-tag-pill">🟢 ${liveCount} ${escHtml(t(ctx.isEn, 'Lobby/Live', 'लॉबी/लाइव'))}</span>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="btnAdminRefreshRooms">🔄 ${escHtml(t(ctx.isEn, 'Refresh Rooms', 'रूम्स रीफ़्रेश करें'))}</button>
    </div>
    <div class="fb-modal-body">
      ${rooms.length === 0
        ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No team test rooms yet. Students create them from the Team Test hub (Dashboard / Tests).', 'अभी कोई टीम टेस्ट रूम नहीं। छात्र Team Test hub (Dashboard / Tests) से बनाते हैं।'))}</div>`
        : `<div class="fb-crash-list">${rooms
            .map((r) => {
              const members = Object.entries(r.members || {});
              const results = members.filter(([, m]) => m.result);
              const teamTotal = results.reduce((a, [, m]) => a + (m.result ? m.result.score : 0), 0);
              return `<article class="fb-crash-card ${r.status === 'live' ? 'is-open' : 'is-resolved'}">
                <div class="fb-crash-card-head"><div style="min-width:0;flex:1;">
                  <div class="fb-crash-badges">
                    <span class="fb-crash-status-pill ${r.status === 'live' ? 'resolved' : 'open'}">${escHtml(String(r.status || 'lobby').toUpperCase())}</span>
                    <span class="fb-tag-pill">👥 ${escHtml(r.code || '')}</span>
                    <span class="fb-tag-pill">🎯 ${escHtml(t(ctx.isEn, 'Team total', 'टीम कुल'))}: ${teamTotal}</span>
                  </div>
                  <h4 class="fb-crash-msg">${escHtml(r.exam || '')} · Class ${escHtml(r.classLevel || '')} · ${escHtml(r.subject || '')} · ${r.count || 0}Q · ${escHtml(r.level || 'all')}</h4>
                  <div class="fb-cell-sub">👤 ${escHtml(r.hostName || '')} · ${escHtml(new Date(r.createdAt || 0).toLocaleString())} · ${members.length}/${r.maxMembers || '?'} ${escHtml(t(ctx.isEn, 'joined', 'शामिल'))}</div>
                  ${members.map(([, m]) => `<div class="fb-cell-sub">• ${escHtml(m.name || '')}${m.result ? ` — ${m.result.score}/${(m.result.total || 0) * 4}` : ''}</div>`).join('')}
                </div></div>
                <div class="fb-crash-actions">
                  <button type="button" class="btn btn-sm settings-danger-btn" data-admin-room-delete="${escHtml(r.code || '')}">🗑️ ${escHtml(t(ctx.isEn, 'Delete Room', 'रूम हटाएँ'))}</button>
                </div>
              </article>`;
            })
            .join('')}</div>`}
    </div>
  `;
}

const KAGGLE_COLAB_SCRIPT = `# AbhyasOS AI Batch Generator - Kaggle / Google Colab GPU
# Run this in a GPU runtime cell. Generates batch MCQs in the exact
# AbhyasOS JSON/CSV schema with an open-weight LLM.
# !pip install -q transformers accelerate torch
import json, csv, re, torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_ID = 'Qwen/Qwen2.5-7B-Instruct'  # open-weight, free GPU on Kaggle/Colab
SUBJECT = 'Biology'
TRACK = 'Class 12'
COUNT = 20

tok = AutoTokenizer.from_pretrained(MODEL_ID)
model = AutoModelForCausalLM.from_pretrained(MODEL_ID, torch_dtype=torch.float16, device_map='auto')

prompt = (
    'Create ' + str(COUNT) + ' MCQs on ' + SUBJECT + ' for ' + TRACK + '. '
    'Reply ONLY with a JSON array. Each item must have: question (string), '
    'options (array of 4 strings), answer (0-3 index), chapter, explanation.'
)
messages = [{'role': 'user', 'content': prompt}]
text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
inputs = tok([text], return_tensors='pt').to(model.device)
out = model.generate(**inputs, max_new_tokens=2048, temperature=0.3, do_sample=True)
raw = tok.decode(out[0][inputs.input_ids.shape[1]:], skip_special_tokens=True)

match = re.search(r'\\[.*\\]', raw, re.S)
questions = json.loads(match.group(0)) if match else []
for q in questions:
    q['subject'] = SUBJECT
    q['track'] = TRACK
    q['class'] = '12'

with open('abhyas_questions.json', 'w') as f:
    json.dump(questions, f, ensure_ascii=False, indent=2)

with open('abhyas_questions.csv', 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['question', 'option_a', 'option_b', 'option_c', 'option_d', 'answer', 'subject', 'track', 'class', 'chapter', 'explanation'])
    for q in questions:
        w.writerow([q['question'], *q['options'], q['answer'], SUBJECT, TRACK, '12', q.get('chapter', ''), q.get('explanation', '')])

print('Generated', len(questions), 'questions -> abhyas_questions.json / abhyas_questions.csv')
# Next: copy the JSON, paste it in AbhyasOS Admin > AI Generator, Validate, Publish.`;

function renderAdminQuestionsPanelHtml(ctx: FirebaseUiContext): string {
  const importedCount = loadImportedQuestions().length;
  const allItems = ctx.adminQItems || [];
  const allSubjects = ctx.adminQSubjects || [];
  const clsFilter = ctx.adminQClassFilter || 'all';
  const subFilter = ctx.adminQSubjectFilter || 'all';
  const chFilter = ctx.adminQChapterFilter || 'all';
  const srcFilter = ctx.adminQSourceFilter || 'all';
  const typeFilter = ctx.adminQTypeFilter || 'all';
  const qSearch = (ctx.adminQSearch || '').trim().toLowerCase();
  const pageSize = 25;

  const visibleSubjects =
    clsFilter === 'all'
      ? allSubjects
      : allSubjects.filter((s) => s.classTag === clsFilter);
  const selectedSubMeta = visibleSubjects.find((s) => s.id === subFilter) || null;
  const visibleChapters = selectedSubMeta ? selectedSubMeta.chapters : [];

  const filtered = allItems.filter((item) => {
    const qtype = item.qtype || 'mcq';
    if (clsFilter !== 'all' && item.classTag !== clsFilter) return false;
    if (subFilter !== 'all' && item.subjectId !== subFilter) return false;
    if (chFilter !== 'all' && String(item.chapterId) !== chFilter) return false;
    if (srcFilter !== 'all' && item.source !== srcFilter) return false;
    if (typeFilter === 'edited' && !item.isEdited) return false;
    if ((typeFilter === 'mcq' || typeFilter === 'short' || typeFilter === 'long') && qtype !== typeFilter) return false;
    if (qSearch) {
      const hay = `${item.id} ${item.bankKey || ''} ${item.question} ${item.chapterTitle} ${item.subjectLabel} ${item.explanation}`.toLowerCase();
      if (!hay.includes(qSearch)) return false;
    }
    return true;
  });

  const editedCount = allItems.filter((i) => i.isEdited).length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const curPage = Math.max(0, Math.min(totalPages - 1, ctx.adminQPage || 0));
  const pageItems = filtered.slice(curPage * pageSize, (curPage + 1) * pageSize);
  const countsByClass = ctx.adminQCountsByClass || {};
  const classTagsOrder = ['6', '7', '8', '9', '10', '11', '12', 'Exam Pack'];
  const editQ = ctx.adminQEditItem || null;
  const editQType = editQ?.qtype || 'mcq';
  const editIsSubjective = editQType === 'short' || editQType === 'long';

  return `
    <div class="fb-modal-body">
      <div class="fb-filter-bar" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="fb-tag-pill">📚 ${escHtml(t(ctx.isEn, `Total Synced: ${allItems.length} Qs`, `कुल सिंक प्रश्न: ${allItems.length}`))}</span>
          <span class="fb-tag-pill">🗂️ ${allSubjects.length} ${escHtml(t(ctx.isEn, 'Subjects', 'विषय'))}</span>
          <span class="fb-tag-pill">✏️ ${editedCount} ${escHtml(t(ctx.isEn, 'Overrides', 'ओवरराइड'))}</span>
          <span class="fb-tag-pill">📥 ${importedCount} ${escHtml(t(ctx.isEn, 'Imported', 'इंपोर्टेड'))}</span>
          <span class="fb-tag-pill">🎯 NEET/JEE Bank: ${allItems.filter((i) => i.source === 'neet_jee_bank').length} Qs</span>
          <span class="fb-tag-pill">🏆 Competitive PYQ: ${allItems.filter((i) => i.source === 'competitive_pyq').length} Qs</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminSyncFullBank" ${ctx.adminQSyncing ? 'disabled' : ''}>
            ${ctx.adminQSyncing ? '⏳ ' + escHtml(t(ctx.isEn, 'Syncing All Banks...', 'सभी प्रश्न सिंक हो रहे...')) : '🔄 ' + escHtml(t(ctx.isEn, 'Sync All Questions (6–12 + Packs + Cloud)', 'पूरा प्रश्न बैंक सिंक करें'))}
          </button>
          <button type="button" class="btn btn-sm" id="btnAdminNewQOpen">➕ ${escHtml(t(ctx.isEn, 'Add Question', 'नया प्रश्न'))}</button>
        </div>
      </div>

      ${ctx.adminQSyncStatus ? `<div class="fb-inline-ok" style="margin:6px 0;">${escHtml(ctx.adminQSyncStatus)}</div>` : ''}

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;">
        <button type="button" class="btn btn-sm ${clsFilter === 'all' ? 'btn-primary' : ''}" data-admin-q-class="all">All (${allItems.length})</button>
        ${classTagsOrder
          .map((ct) => {
            const cnt = countsByClass[ct] || 0;
            const lbl = ct === 'Exam Pack' ? 'Exam Packs' : `Class ${ct}`;
            return `<button type="button" class="btn btn-sm ${clsFilter === ct ? 'btn-primary' : ''}" data-admin-q-class="${escHtml(ct)}">${escHtml(lbl)} (${cnt})</button>`;
          })
          .join('')}
      </div>

      <div class="fb-filter-bar" style="gap:6px;flex-wrap:wrap;">
        <select id="selAdminQSubject" class="fb-input" style="min-width:160px;">
          <option value="all">${escHtml(t(ctx.isEn, `All Subjects (${visibleSubjects.length})`, `सभी विषय (${visibleSubjects.length})`))}</option>
          ${visibleSubjects
            .map(
              (s) =>
                `<option value="${escHtml(s.id)}" ${subFilter === s.id ? 'selected' : ''}>${escHtml(s.nameEnglish)} (Cl ${escHtml(s.classTag)} ${escHtml(s.boardTag)})</option>`,
            )
            .join('')}
        </select>
        <select id="selAdminQChapter" class="fb-input" style="min-width:140px;">
          <option value="all">${escHtml(t(ctx.isEn, 'All Chapters', 'सभी अध्याय'))}</option>
          ${visibleChapters
            .map(
              (c) =>
                `<option value="${escHtml(String(c.id))}" ${chFilter === String(c.id) ? 'selected' : ''}>Ch ${c.id}: ${escHtml(c.title.slice(0, 32))}</option>`,
            )
            .join('')}
        </select>
        <select id="selAdminQSource" class="fb-input">
          <option value="all" ${srcFilter === 'all' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'All Sources', 'सभी स्रोत'))}</option>
          <option value="chapter_mcq" ${srcFilter === 'chapter_mcq' ? 'selected' : ''}>Chapter Bank</option>
          <option value="expected_2027" ${srcFilter === 'expected_2027' ? 'selected' : ''}>Expected / VVI</option>
          <option value="practice_bank" ${srcFilter === 'practice_bank' ? 'selected' : ''}>Practice Extra Bank</option>
          <option value="neet_jee_bank" ${srcFilter === 'neet_jee_bank' ? 'selected' : ''}>NEET/JEE Banks</option>
          <option value="competitive_pyq" ${srcFilter === 'competitive_pyq' ? 'selected' : ''}>NEET/JEE PYQ Sets</option>
          <option value="exam_pack" ${srcFilter === 'exam_pack' ? 'selected' : ''}>Competition Exam Packs</option>
          <option value="imported_local" ${srcFilter === 'imported_local' ? 'selected' : ''}>Imported Bank</option>
          <option value="cloud_bank" ${srcFilter === 'cloud_bank' ? 'selected' : ''}>Cloud / Edited</option>
        </select>
        <select id="selAdminQType" class="fb-input">
          <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'All Types', 'सभी प्रकार'))}</option>
          <option value="mcq" ${typeFilter === 'mcq' ? 'selected' : ''}>MCQ</option>
          <option value="short" ${typeFilter === 'short' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'Short (2M)', 'लघु (2M)'))}</option>
          <option value="long" ${typeFilter === 'long' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'Long (5M)', 'दीर्घ (5M)'))}</option>
          <option value="edited" ${typeFilter === 'edited' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'Edited / Overrides', 'संपादित / ओवरराइड'))}</option>
        </select>
        <input type="search" id="inpAdminQSearch" class="fb-input" style="flex:1;min-width:170px;" value="${escHtml(ctx.adminQSearch || '')}" placeholder="${escHtml(t(ctx.isEn, 'Search ID, question, topic...', 'ID, प्रश्न या अध्याय खोजें...'))}" />
      </div>

      ${
        editQ
          ? `
        <div class="fb-crash-card is-open" style="margin:8px 0;border-color:#2563EB;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
            <strong>✏️ ${escHtml(editQ.isCustom ? t(ctx.isEn, 'Add / Edit Custom Question', 'कस्टम प्रश्न जोड़ें / संपादित करें') : t(ctx.isEn, 'Edit & Sync Question', 'प्रश्न संपादित व सिंक करें'))}${editQ.bankKey ? ` <span class="fb-tag-pill">${escHtml(editQ.bankKey)}</span>` : ''}</strong>
            <button type="button" class="btn btn-sm" id="btnAdminQEditCancel">✕</button>
          </div>
          <div class="fb-admin-module-grid" style="margin-bottom:6px;">
            <label>Subject ID<input type="text" id="inpAdminQEditSub" class="fb-input" style="width:100%;" value="${escHtml(editQ.subjectId)}" ${editQ.isCustom ? '' : 'readonly'} /></label>
            <label>Question ID<input type="text" id="inpAdminQEditId" class="fb-input" style="width:100%;" value="${escHtml(editQ.id)}" ${editQ.isCustom ? '' : 'readonly'} /></label>
            <label>Chapter #<input type="number" id="inpAdminQEditCh" class="fb-input" style="width:100%;" min="1" value="${escHtml(String(editQ.chapterId || 1))}" /></label>
            <label>${escHtml(t(ctx.isEn, 'Question Type', 'प्रश्न प्रकार'))}
              <select id="selAdminQEditType" class="fb-input" style="width:100%;">
                <option value="mcq" ${editQType === 'mcq' ? 'selected' : ''}>MCQ</option>
                <option value="short" ${editQType === 'short' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'Short Answer (2M)', 'लघु उत्तर (2M)'))}</option>
                <option value="long" ${editQType === 'long' ? 'selected' : ''}>${escHtml(t(ctx.isEn, 'Long Answer (5M)', 'दीर्घ उत्तर (5M)'))}</option>
              </select>
            </label>
            ${
              editIsSubjective
                ? ''
                : `<label>Correct Option<select id="selAdminQEditAns" class="fb-input" style="width:100%;">${[0, 1, 2, 3].map((i) => `<option value="${i}" ${editQ.correctIndex === i ? 'selected' : ''}>Option ${String.fromCharCode(65 + i)}</option>`).join('')}</select></label>`
            }
          </div>
          <textarea id="txtAdminQEditText" class="fb-input fb-admin-module-textarea" rows="2" placeholder="${escHtml(t(ctx.isEn, 'Question text...', 'प्रश्न लिखें...'))}">${escHtml(editQ.question)}</textarea>
          ${
            editIsSubjective
              ? `
            <label style="display:block;margin-top:6px;font-size:12px;font-weight:700;">
              ${escHtml(t(ctx.isEn, 'Model Answer / Marking Points', 'मॉडल उत्तर / मुख्य बिंदु'))}
              <textarea id="inpAdminQEditExp" class="fb-input fb-admin-module-textarea" rows="4" style="width:100%;margin-top:4px;" placeholder="${escHtml(t(ctx.isEn, 'Write complete answer or key marking points...', 'पूर्ण उत्तर या मुख्य बिंदु लिखें...'))}">${escHtml(editQ.explanation || '')}</textarea>
            </label>
          `
              : `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;">
              ${[0, 1, 2, 3]
                .map(
                  (i) =>
                    `<input type="text" id="inpAdminQEditOpt_${i}" class="fb-input" value="${escHtml(editQ.options[i] || '')}" placeholder="Option ${String.fromCharCode(65 + i)}" />`,
                )
                .join('')}
            </div>
            <input type="text" id="inpAdminQEditExp" class="fb-input" style="width:100%;margin-top:6px;" value="${escHtml(editQ.explanation || '')}" placeholder="Explanation..." />
          `
          }
          <div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="btnAdminQEditSave">💾 ${escHtml(t(ctx.isEn, 'Save & Sync to Firestore + App', 'Firestore व ऐप में सेव करें'))}</button>
            ${
              editQ.isEdited
                ? `<button type="button" class="btn btn-sm settings-danger-btn" id="btnAdminQEditRevert">↩ ${escHtml(editQ.isCustom ? t(ctx.isEn, 'Delete Override', 'ओवरराइड हटाएँ') : t(ctx.isEn, 'Revert to Original', 'मूल प्रश्न वापस लाएँ'))}</button>`
                : ''
            }
          </div>
        </div>
      `
          : ''
      }

      ${
        allItems.length === 0
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Click "Sync All Questions" above to load all Class 6–12 subjects, practice banks, competition exam packs & cloud overrides.', 'कक्षा 6–12, प्रैक्टिस बैंक और प्रतियोगी परीक्षा के सभी प्रश्न देखने के लिए ऊपर "पूरा प्रश्न बैंक सिंक करें" दबाएँ।'))}</div>`
          : `
        <div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0;font-size:12px;">
          <span><strong>${filtered.length}</strong> ${escHtml(t(ctx.isEn, 'matching questions', 'मिलते प्रश्न'))} · ${escHtml(t(ctx.isEn, `Page ${curPage + 1} of ${totalPages}`, `पृष्ठ ${curPage + 1} / ${totalPages}`))}</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="btnAdminQPrevPage" ${curPage <= 0 ? 'disabled' : ''}>← Prev</button>
            <button type="button" class="btn btn-sm" id="btnAdminQNextPage" ${curPage >= totalPages - 1 ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
        <div style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
          ${pageItems
            .map((q) => {
              const qt = q.qtype || 'mcq';
              const isSubj = qt === 'short' || qt === 'long';
              const typeBadge = qt === 'long' ? 'Long 5M' : qt === 'short' ? 'Short 2M' : 'MCQ';
              const answerPreview = isSubj
                ? `📝 ${escHtml((q.explanation || 'No model answer yet').slice(0, 110))}`
                : `✓ ${escHtml(String.fromCharCode(65 + Math.max(0, Math.min(3, q.correctIndex))))}: ${escHtml((q.options[q.correctIndex] || '').slice(0, 80))}`;
              return `
            <div class="fb-crash-card" style="padding:8px 10px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div style="min-width:0;flex:1;">
                  <div class="fb-crash-badges">
                    <span class="fb-tag-pill">${escHtml(q.id)}</span>
                    <span class="fb-tag-pill">${escHtml(typeBadge)}</span>
                    <span class="fb-tag-pill">${escHtml(q.subjectLabel)}</span>
                    <span class="fb-tag-pill">Ch ${q.chapterId} · ${escHtml(q.source)}</span>
                    ${q.isEdited ? `<span class="fb-crash-status-pill resolved">✓ Cloud/Edited</span>` : ''}
                  </div>
                  <div style="font-size:12.5px;font-weight:700;margin-top:4px;line-height:1.35;">${escHtml(q.question.slice(0, 180))}${q.question.length > 180 ? '…' : ''}</div>
                  <div class="fb-cell-sub" style="margin-top:3px;">${answerPreview}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-sm" data-admin-q-edit-uid="${escHtml(q.uid)}">✏️ ${escHtml(t(ctx.isEn, 'Edit', 'संपादित'))}</button>
                  ${q.isEdited ? `<button type="button" class="btn btn-sm settings-danger-btn" data-admin-q-revert-uid="${escHtml(q.uid)}" title="${escHtml(q.isCustom ? t(ctx.isEn, 'Delete override', 'ओवरराइड हटाएँ') : t(ctx.isEn, 'Revert to original', 'मूल वापस लाएँ'))}">↩</button>` : ''}
                </div>
              </div>
            </div>
          `;
            })
            .join('') || `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No questions match the current filters.', 'चयनित फ़िल्टर से कोई प्रश्न नहीं मिला।'))}</div>`}
        </div>
      `
      }

      <hr style="margin:12px 0;opacity:.22;" />
      <details>
        <summary style="cursor:pointer;font-weight:800;font-size:12.5px;margin-bottom:8px;">📥 ${escHtml(t(ctx.isEn, 'Bulk Import / Sample JSON & CSV / Export Tools', 'बल्क इंपोर्ट / सैंपल JSON व CSV / एक्सपोर्ट'))}</summary>
        <div class="fb-filter-bar">
          <select id="selQbTrack" class="fb-input">
            <option value="All">${escHtml(t(ctx.isEn, 'All Tracks', 'सभी ट्रैक'))}</option>
            ${BANK_TRACKS.map((tr) => `<option value="${escHtml(tr)}">${escHtml(tr)}</option>`).join('')}
          </select>
          <select id="selQbSubject" class="fb-input">
            <option value="All">${escHtml(t(ctx.isEn, 'All Subjects', 'सभी विषय'))}</option>
            ${BANK_SUBJECTS.map((s) => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm" id="btnQbSampleJson">⬇ ${escHtml(t(ctx.isEn, 'Sample JSON', 'सैंपल JSON'))}</button>
          <button type="button" class="btn btn-sm" id="btnQbSampleCsv">⬇ ${escHtml(t(ctx.isEn, 'Sample CSV', 'सैंपल CSV'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnQbExport">⬇ ${escHtml(t(ctx.isEn, 'Export Imported', 'इंपोर्टेड एक्सपोर्ट'))}</button>
        </div>
        <textarea id="txtQbImport" class="fb-input fb-admin-module-textarea" placeholder="Paste JSON ([{...}]) or CSV here, or upload a file below..."></textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;">
          <input type="file" id="fileQbImport" accept=".json,.csv,text/csv,application/json" class="fb-input" />
          <button type="button" class="btn btn-sm" id="btnQbValidate">✓ ${escHtml(t(ctx.isEn, 'Validate Import', 'इंपोर्ट जाँचें'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnQbPublish" disabled>🚀 ${escHtml(t(ctx.isEn, 'Publish & Sync', 'प्रकाशित व सिंक करें'))}</button>
        </div>
        <div id="qbImportStatus" class="fb-cell-sub" style="margin-top:8px;" role="status"></div>
      </details>
    </div>
  `;
}

function renderAdminFeaturesPanelHtml(ctx: FirebaseUiContext): string {
  const cfg = ctx.adminFeatureControls || DEFAULT_FEATURE_CONTROLS;
  const activeScopeId = ctx.adminFeatureScopeId || 'class_6';
  const activeScopeMeta = FEATURE_CONTROL_SCOPES.find((s) => s.id === activeScopeId) || FEATURE_CONTROL_SCOPES[0];
  const scopeFlags = cfg.scopes[activeScopeId] || {};

  const restrictedSummary = Object.entries(cfg.scopes)
    .map(([sid, map]) => {
      const disabledIds = Object.entries(map)
        .filter(([, v]) => v === false)
        .map(([k]) => k);
      if (disabledIds.length === 0) return null;
      const sLabel = FEATURE_CONTROL_SCOPES.find((s) => s.id === sid)?.labelEn || sid;
      return `${sLabel}: ${disabledIds.length} restricted`;
    })
    .filter(Boolean);

  const globalAllowed = Array.isArray(cfg.allowedThemes) ? cfg.allowedThemes : [];
  const scopeAllowed = Array.isArray(scopeFlags.allowedThemes) ? scopeFlags.allowedThemes : [];
  const themeMetaList = [
    ...THEME_PRESETS.map((tp) => ({ id: tp.id, label: `${tp.icon} ${ctx.isEn ? tp.labelEn : tp.labelHi}` })),
    { id: 'system', label: `🌓 ${t(ctx.isEn, 'System Auto', 'सिस्टम ऑटो')}` },
  ];

  return `
    <div class="fb-modal-body">
      <div class="fb-inline-ok" style="margin-bottom:8px;">
        🎛️ ${escHtml(t(
          ctx.isEn,
          'Enable or restrict ANY app feature per Class (6–12), Board (CBSE/BSEB/ICSE/State), or Competition Level (Under-10 / NEET-JEE-IAT). Changes sync live to all student devices via app_config/feature_controls.',
          'प्रत्येक कक्षा (6–12), बोर्ड (CBSE/BSEB/ICSE/State) और प्रतियोगी परीक्षा स्तर के अनुसार ऐप के हर फ़ीचर को चालू या प्रतिबंधित करें। बदलाव सभी डिवाइस पर लाइव सिंक होते हैं।'
        ))}
      </div>

      <div class="fb-filter-bar" style="align-items:center;gap:8px;flex-wrap:wrap;">
        <label style="font-size:12px;font-weight:800;">
          ${escHtml(t(ctx.isEn, 'Target Class / Level Scope:', 'लक्ष्य कक्षा / स्तर चुनें:'))}
          <select id="selAdminFeatureScope" class="fb-input" style="min-width:250px;margin-left:6px;">
            <optgroup label="School Classes">
              ${FEATURE_CONTROL_SCOPES.filter((s) => s.group === 'class')
                .map((s) => `<option value="${escHtml(s.id)}" ${activeScopeId === s.id ? 'selected' : ''}>${escHtml(ctx.isEn ? s.labelEn : s.labelHi)}</option>`)
                .join('')}
            </optgroup>
            <optgroup label="Boards">
              ${FEATURE_CONTROL_SCOPES.filter((s) => s.group === 'board')
                .map((s) => `<option value="${escHtml(s.id)}" ${activeScopeId === s.id ? 'selected' : ''}>${escHtml(ctx.isEn ? s.labelEn : s.labelHi)}</option>`)
                .join('')}
            </optgroup>
            <optgroup label="Competition Exam Levels">
              ${FEATURE_CONTROL_SCOPES.filter((s) => s.group === 'competition')
                .map((s) => `<option value="${escHtml(s.id)}" ${activeScopeId === s.id ? 'selected' : ''}>${escHtml(ctx.isEn ? s.labelEn : s.labelHi)}</option>`)
                .join('')}
            </optgroup>
          </select>
        </label>
        <button type="button" class="btn btn-sm" id="btnFeatureEnableAllScope">✅ ${escHtml(t(ctx.isEn, 'Enable All Here', 'सभी चालू करें'))}</button>
        <button type="button" class="btn btn-sm" id="btnFeatureRestrictAllScope">🔒 ${escHtml(t(ctx.isEn, 'Restrict Non-Core Here', 'गैर-मुख्य प्रतिबंधित करें'))}</button>
      </div>

      <div style="font-size:12px;font-weight:800;margin:8px 0 6px;">
        ${escHtml(ctx.isEn ? `Feature Toggles for: ${activeScopeMeta.labelEn}` : `${activeScopeMeta.labelHi} के लिए फ़ीचर नियंत्रण`)}
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;margin-bottom:10px;">
        ${APP_FEATURES_CATALOG.map((feat) => {
          const isEnabled = scopeFlags[feat.id as AppFeatureId] !== false;
          return `
            <label class="fb-crash-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;cursor:pointer;border-color:${isEnabled ? 'var(--border)' : '#EF4444'};background:${isEnabled ? 'var(--bg)' : 'rgba(239,68,68,0.06)'};">
              <span style="font-size:12px;font-weight:700;">${feat.icon} ${escHtml(ctx.isEn ? feat.labelEn : feat.labelHi)}</span>
              <input type="checkbox" data-feature-toggle="${escHtml(feat.id)}" ${isEnabled ? 'checked' : ''} />
            </label>
          `;
        }).join('')}
      </div>

      <div class="fb-crash-card" style="padding:10px;margin-bottom:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="font-size:12px;">🎨 ${escHtml(t(ctx.isEn, 'Allowed Themes (empty = all allowed)', 'अनुमत थीम (खाली = सभी अनुमत)'))}</strong>
          <button type="button" class="btn btn-sm" id="btnResetAllowedThemes">↺ ${escHtml(t(ctx.isEn, 'Themes: all allowed', 'थीम: सभी अनुमत'))}</button>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${escHtml(t(ctx.isEn, 'Global Allowlist:', 'ग्लोबल अनुमति सूची:'))} ${globalAllowed.length === 0 ? escHtml(t(ctx.isEn, 'All themes', 'सभी थीम')) : escHtml(globalAllowed.join(', '))}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          ${themeMetaList.map((tm) => {
            const checked = globalAllowed.length === 0 || globalAllowed.includes(tm.id);
            return `<label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:4px 8px;border:1px solid var(--border);border-radius:8px;cursor:pointer;"><input type="checkbox" data-global-theme-allow="${escHtml(tm.id)}" ${checked ? 'checked' : ''} />${escHtml(tm.label)}</label>`;
          }).join('')}
        </div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${escHtml(t(ctx.isEn, `Scope Override (${activeScopeMeta.labelEn}):`, `स्कोप ओवरराइड (${activeScopeMeta.labelHi}):`))} ${scopeAllowed.length === 0 ? escHtml(t(ctx.isEn, 'Inherits Global', 'ग्लोबल के अनुसार')) : escHtml(scopeAllowed.join(', '))}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${themeMetaList.map((tm) => {
            const checked = scopeAllowed.includes(tm.id);
            return `<label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:4px 8px;border:1px solid var(--border);border-radius:8px;cursor:pointer;"><input type="checkbox" data-scope-theme-allow="${escHtml(tm.id)}" ${checked ? 'checked' : ''} />${escHtml(tm.label)}</label>`;
          }).join('')}
        </div>
      </div>

      <div class="fb-admin-module-grid" style="margin-bottom:10px;">
        <label>${escHtml(t(ctx.isEn, 'Restriction Banner Message (EN)', 'प्रतिबंध संदेश (EN)'))}
          <input type="text" id="inpFeatureMsgEn" class="fb-input" style="width:100%;" value="${escHtml(cfg.restrictionMessageEn)}" />
        </label>
        <label>${escHtml(t(ctx.isEn, 'Restriction Banner Message (HI)', 'प्रतिबंध संदेश (HI)'))}
          <input type="text" id="inpFeatureMsgHi" class="fb-input" style="width:100%;" value="${escHtml(cfg.restrictionMessageHi)}" />
        </label>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveFeatureControls" ${ctx.adminFeatureSaving ? 'disabled' : ''}>
          ${ctx.adminFeatureSaving ? '⏳ Saving...' : '💾 ' + escHtml(t(ctx.isEn, 'Save & Sync Feature Controls to All Devices', 'फ़ीचर नियंत्रण सेव व सिंक करें'))}
        </button>
        <button type="button" class="btn btn-sm" id="btnResetAllFeatureControls">↺ ${escHtml(t(ctx.isEn, 'Reset All Levels to Unlocked', 'सभी स्तर अनलॉक करें'))}</button>
        ${ctx.adminFeatureStatus ? `<span class="fb-cell-sub" role="status">${escHtml(ctx.adminFeatureStatus)}</span>` : ''}
      </div>

      <div class="fb-cell-sub" style="margin-top:10px;">
        <strong>${escHtml(t(ctx.isEn, 'Active Restrictions Overview:', 'सक्रिय प्रतिबंध सारांश:'))}</strong>
        ${restrictedSummary.length === 0 ? escHtml(t(ctx.isEn, 'All features are enabled across all classes & competition tracks.', 'अभी सभी कक्षाओं व प्रतियोगी ट्रैक पर सभी फ़ीचर चालू हैं।')) : escHtml(restrictedSummary.join(' · '))}
      </div>
    </div>
  `;
}

function renderAdminMegaTestPanelHtml(ctx: FirebaseUiContext): string {
  return `
    <div class="fb-modal-body">
      <div class="fb-admin-module-grid">
        <label>${escHtml(t(ctx.isEn, 'Test Title', 'टेस्ट शीर्षक'))}<input type="text" id="mtTitle" class="fb-input" placeholder="BSEB Class 12 Biology Mega Test" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Exam Track', 'परीक्षा ट्रैक'))}<select id="mtTrack" class="fb-input" style="width:100%;">${BANK_TRACKS.map((tr) => `<option value="${escHtml(tr)}">${escHtml(tr)}</option>`).join('')}</select></label>
        <label>${escHtml(t(ctx.isEn, 'Class', 'कक्षा'))}<input type="text" id="mtClass" class="fb-input" placeholder="12" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Question Count', 'प्रश्न संख्या'))}<input type="number" id="mtCount" class="fb-input" value="50" min="1" max="500" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Marking Scheme', 'अंक योजना'))}<select id="mtScheme" class="fb-input" style="width:100%;"><option value="+4/-1">+4 / -1 (NEET)</option><option value="+1/0">+1 / 0 (Board)</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Attempt Cap', 'प्रयास सीमा'))}<input type="number" id="mtAttempts" class="fb-input" value="1" min="1" max="10" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Duration (minutes)', 'अवधि (मिनट)'))}<input type="number" id="mtDuration" class="fb-input" value="60" min="1" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Schedule Start', 'शुरू समय'))}<input type="datetime-local" id="mtStart" class="fb-input" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Schedule End', 'समाप्ति समय'))}<input type="datetime-local" id="mtEnd" class="fb-input" style="width:100%;" /></label>
      </div>
      <div style="margin-top:10px;">
        <div style="font-size:12px;font-weight:800;margin-bottom:6px;">${escHtml(t(ctx.isEn, 'Subjects (multi-select)', 'विषय (बहु-चयन)'))}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${BANK_SUBJECTS.map((s) => `<label style="font-size:12px;"><input type="checkbox" name="mtSubject" value="${escHtml(s)}" ${s === 'Biology' ? 'checked' : ''} /> ${escHtml(s)}</label>`).join('')}
        </div>
      </div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px;font-size:12px;">
        <label><input type="checkbox" id="mtProctor" /> ${escHtml(t(ctx.isEn, 'Proctoring / OMR mode', 'प्रॉक्टरिंग / OMR मोड'))}</label>
        <label><input type="checkbox" id="mtLeaderboard" checked /> ${escHtml(t(ctx.isEn, 'Live leaderboard', 'लाइव लीडरबोर्ड'))}</label>
      </div>
      <div style="margin-top:10px;">
        <button type="button" class="btn btn-primary btn-sm" id="btnMtSave">💾 ${escHtml(t(ctx.isEn, 'Save Mega Test Config', 'मेगा टेस्ट सेव करें'))}</button>
      </div>
      <div id="mtStatus" class="fb-cell-sub" style="margin-top:8px;" role="status"></div>
    </div>
  `;
}

interface BroadcastAlertRecord {
  id: string;
  audience: string;
  audienceDetail: string;
  type: string;
  message: string;
  deeplink: string;
  mode: string;
  scheduledAt: string;
  createdAt: number;
}

function readBroadcastAlerts(): BroadcastAlertRecord[] {
  try {
    const raw = localStorage.getItem('abhyasos.broadcastAlerts.v1');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as BroadcastAlertRecord[]) : [];
  } catch {
    return [];
  }
}

function renderAdminAlertsPanelHtml(ctx: FirebaseUiContext): string {
  const alerts = readBroadcastAlerts();
  return `
    <div class="fb-modal-body">
      <div class="fb-admin-module-grid">
        <label>${escHtml(t(ctx.isEn, 'Target Audience', 'लक्ष्य समूह'))}<select id="selAlertAudience" class="fb-input" style="width:100%;"><option value="All">All</option><option value="Specific Class">Specific Class</option><option value="Specific Exam Track">Specific Exam Track</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Class (if specific)', 'कक्षा'))}<input type="text" id="inpAlertClass" class="fb-input" placeholder="12" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Exam Track (if specific)', 'ट्रैक'))}<select id="selAlertTrack" class="fb-input" style="width:100%;">${BANK_TRACKS.map((tr) => `<option value="${escHtml(tr)}">${escHtml(tr)}</option>`).join('')}</select></label>
        <label>${escHtml(t(ctx.isEn, 'Alert Type', 'अलर्ट प्रकार'))}<select id="selAlertType" class="fb-input" style="width:100%;"><option>Exam Alert</option><option>New Notes</option><option>Live Test</option><option>Maintenance</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Deep-Link Action', 'डीप-लिंक एक्शन'))}<input type="text" id="inpAlertDeeplink" class="fb-input" placeholder="abhyasos://tests/live" style="width:100%;" /></label>
        <label>${escHtml(t(ctx.isEn, 'Send', 'भेजें'))}<select id="selAlertMode" class="fb-input" style="width:100%;"><option value="instant">Instant</option><option value="scheduled">Scheduled</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Scheduled At', 'शेड्यूल समय'))}<input type="datetime-local" id="inpAlertScheduleAt" class="fb-input" style="width:100%;" /></label>
      </div>
      <textarea id="txtAlertMessage" class="fb-input fb-admin-module-textarea" style="margin-top:10px;" placeholder="${escHtml(t(ctx.isEn, 'Alert message for students...', 'विद्यार्थियों के लिए संदेश...'))}"></textarea>
      <div style="margin-top:8px;">
        <button type="button" class="btn btn-primary btn-sm" id="btnAlertSend">📣 ${escHtml(t(ctx.isEn, 'Send / Schedule Alert', 'अलर्ट भेजें / शेड्यूल करें'))}</button>
      </div>
      <div id="alertStatus" class="fb-cell-sub" style="margin-top:8px;" role="status"></div>
      <h4 style="margin:14px 0 6px;">${escHtml(t(ctx.isEn, 'Active Alerts', 'सक्रिय अलर्ट'))} (${alerts.length})</h4>
      ${
        alerts.length === 0
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No active alerts yet.', 'अभी कोई अलर्ट नहीं है।'))}</div>`
          : alerts
              .map(
                (a, i) => `
              <div class="fb-crash-card is-open" style="margin-bottom:8px;">
                <div class="fb-crash-badges"><span class="fb-tag-pill">${escHtml(a.type)}</span><span class="fb-tag-pill">${escHtml(a.audience)}${a.audienceDetail ? ' · ' + escHtml(a.audienceDetail) : ''}</span><span class="fb-tag-pill">${escHtml(a.mode === 'scheduled' ? 'Scheduled ' + a.scheduledAt : 'Instant')}</span></div>
                <p style="font-size:12.5px;margin:6px 0;">${escHtml(a.message)}</p>
                ${a.deeplink ? `<div class="fb-cell-sub">🔗 ${escHtml(a.deeplink)}</div>` : ''}
                <div class="fb-crash-actions"><button type="button" class="btn btn-sm settings-danger-btn" data-alert-delete="${i}">🗑️ ${escHtml(t(ctx.isEn, 'Delete', 'हटाएँ'))}</button></div>
              </div>`
              )
              .join('')
      }
    </div>
  `;
}

function renderAdminAiGeneratorPanelHtml(ctx: FirebaseUiContext): string {
  return `
    <div class="fb-modal-body">
      <div class="fb-inline-ok" style="margin-bottom:8px;">🤖 ${escHtml(t(ctx.isEn, '1-click Kaggle/Colab GPU script: generates batch MCQs + NCERT-style notes in exact AbhyasOS JSON/CSV format with an open-weight LLM (Qwen2.5-7B-Instruct). Copy it, run it on a free GPU, then paste/upload the output below.', 'Kaggle/Colab GPU स्क्रिप्ट कॉपी करें, चलाएँ, फिर आउटपुट नीचे पेस्ट करें।'))}</div>
      <pre id="kaggleScript" class="fb-crash-stack fb-admin-script">${escHtml(KAGGLE_COLAB_SCRIPT)}</pre>
      <button type="button" class="btn btn-primary btn-sm" id="btnCopyKaggleScript" style="margin-top:8px;">📋 ${escHtml(t(ctx.isEn, 'Copy Kaggle / Colab Script', 'स्क्रिप्ट कॉपी करें'))}</button>
      <textarea id="txtAiImport" class="fb-input fb-admin-module-textarea" style="margin-top:12px;" placeholder="Paste generated JSON ([{...}]) or CSV here..."></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;">
        <input type="file" id="fileAiImport" accept=".json,.csv,text/csv,application/json" class="fb-input" />
        <button type="button" class="btn btn-sm" id="btnAiValidate">✓ ${escHtml(t(ctx.isEn, 'Validate Generated JSON', 'बनाया JSON जाँचें'))}</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnAiPublish" disabled>🚀 ${escHtml(t(ctx.isEn, 'Publish to Question Bank', 'प्रश्न बैंक में डालें'))}</button>
      </div>
      <div id="aiImportStatus" class="fb-cell-sub" style="margin-top:8px;" role="status"></div>
    </div>
  `;
}

function renderAdminUninstallPanelHtml(ctx: FirebaseUiContext): string {
  const rows = ctx.uninstallRequests || [];
  return `
    <div class="fb-modal-body">
      <div class="fb-filter-bar" style="align-items:center;margin-bottom:10px;">
        <strong style="font-size:12px;">🔑 ${escHtml(t(ctx.isEn, 'Generate Uninstall Approval Code', 'Uninstall Approval Code बनाएँ'))}</strong>
        <input type="text" id="inpAdminApprovalUid" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Student UID', 'Student UID'))}" />
        <button type="button" class="btn btn-sm" id="btnGenUninstallApproval">${escHtml(t(ctx.isEn, 'Generate', 'बनाएँ'))}</button>
        <span id="adminApprovalOut" class="fb-cell-sub" role="status"></span>
      </div>
      <div class="fb-filter-bar" style="align-items:center;">
        <strong style="font-size:12px;">🔒 ${escHtml(t(ctx.isEn, 'Uninstall Control — Live Requests Queue', 'Uninstall Control — लाइव रिक्वेस्ट'))}</strong>
        <input type="text" id="inpUninstallAdminMsg" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Optional admin message (shown to student)', 'वैकल्पिक admin संदेश'))}" style="flex:1;min-width:200px;" />
        <button type="button" class="btn btn-primary btn-sm" id="btnBulkReleaseUninstall">🔓 ${escHtml(t(ctx.isEn, 'Bulk Release (This Page Students)', 'सब छात्रों का लॉक हटाएँ'))}</button>
      </div>
      ${
        rows.length === 0
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No uninstall requests yet. Student device se request aate hi yahan live dikhegi.', 'अभी कोई रिक्वेस्ट नहीं है।'))}</div>`
          : rows
              .map((r) => {
                const uid = String(r.uid || '');
                const status = String(r.status || 'requested');
                return `
              <article class="fb-crash-card ${status === 'requested' ? 'is-open' : 'is-resolved'}" style="margin-bottom:8px;">
                <div class="fb-crash-badges">
                  <span class="fb-tag-pill">${escHtml(status)}</span>
                  <span class="fb-tag-pill">🏫 ${escHtml(String(r.examTrack || '—'))}</span>
                  <span class="fb-tag-pill">📊 ${escHtml(String(r.progressPercent ?? '—'))}%</span>
                </div>
                <h4 class="fb-crash-msg">${escHtml(String(r.studentName || uid))}</h4>
                <div class="fb-cell-sub">${escHtml(uid)} · ${escHtml(String(r.email || ''))} · 🎯 ${escHtml(String(r.targetDate || '—'))}</div>
                ${r.reason ? `<p class="fb-crash-note">💬 "${escHtml(String(r.reason))}"</p>` : ''}
                <div class="fb-crash-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-uninstall-approve="${escHtml(uid)}">✅ ${escHtml(t(ctx.isEn, 'Approve & Unlock', 'Approve करें'))}</button>
                  <button type="button" class="btn btn-sm settings-danger-btn" data-uninstall-disapprove="${escHtml(uid)}">❌ ${escHtml(t(ctx.isEn, 'Disapprove', 'अस्वीकार करें'))}</button>
                  <button type="button" class="btn btn-sm" data-uninstall-release="${escHtml(uid)}">🔓 ${escHtml(t(ctx.isEn, 'Remove Lock (Target Completed)', 'लॉक हटाएँ (Target Complete)'))}</button>
                </div>
              </article>`;
              })
              .join('')
      }
    </div>
  `;
}

function renderAdminCloudOtpPanelHtml(ctx: FirebaseUiContext): string {
  const waCfg = getWhatsAppCloudApiConfig();
  const oemLabels: Record<string, string> = {
    vivo: 'Vivo / iQOO V-Appstore',
    xiaomi: 'Xiaomi / Redmi / POCO GetApps',
    samsung: 'Samsung Galaxy Store',
    oppo_realme_oneplus: 'Oppo / Realme / OnePlus App Market',
    indus: 'Indus Appstore',
  };
  return `
    <div class="fb-modal-body">
      <div class="fb-inline-ok" style="margin-bottom:8px;">🏪 ${escHtml(t(ctx.isEn, 'OEM Store & Update Router — stores hidden until Published. Publish karte hi matched-OEM students par badge auto-reveal hoga.', 'OEM Store & Update Router — Published store तक hidden।'))}</div>
      <label style="font-size:12px;display:block;margin-bottom:8px;"><input type="checkbox" id="chkOemRouterEnabled" /> ${escHtml(t(ctx.isEn, 'Enable OEM Store Update Routing (Live / Hidden)', 'OEM Store Routing चालू करें'))}</label>
      ${['vivo', 'xiaomi', 'samsung', 'oppo_realme_oneplus', 'indus']
        .map(
          (k) => `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
        <label style="font-size:12px;min-width:210px;"><input type="checkbox" data-oem-published="${escHtml(k)}" /> ${escHtml(oemLabels[k] || k)}</label>
        <input type="text" data-oem-pkg="${escHtml(k)}" class="fb-input" placeholder="Package (com.xxx)" style="width:190px;" />
        <input type="text" data-oem-url="${escHtml(k)}" class="fb-input" placeholder="market://details?id=com.abhyasos.prep" style="flex:1;min-width:220px;" />
        <span class="fb-tag-pill" data-oem-status="${escHtml(k)}">🔒 Hidden (Draft)</span>
      </div>`
        )
        .join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 4px;">
        <button type="button" class="btn btn-primary btn-sm" id="btnPublishOemRouter">🚀 ${escHtml(t(ctx.isEn, 'Publish & Sync to OTA', 'Publish & Sync करें'))}</button>
        <button type="button" class="btn btn-sm" id="btnDownloadOemRouterJson">📥 ${escHtml(t(ctx.isEn, 'Download update_router.json', 'update_router.json डाउनलोड करें'))}</button>
        <span id="oemRouterStatus" class="fb-cell-sub" role="status"></span>
      </div>
      <hr style="margin:12px 0;opacity:.25;" />
      <div class="fb-inline-ok" style="margin-bottom:8px;">🔐 ${escHtml(t(ctx.isEn, 'Auth & OTP Gateway — app_config/auth_settings live sync hota hai sab devices par, bina app update. WhatsApp OTP OFF = students ko sirf Google + Email dikhega.', 'Auth & OTP Gateway — live sync (app_config/auth_settings)।'))}</div>
      <div class="fb-admin-module-grid">
        <label style="font-size:12px;"><input type="checkbox" id="chkAuthWhatsappEnabled" /> ${escHtml(t(ctx.isEn, 'Enable WhatsApp OTP for Users (ON/OFF)', 'Users के लिए WhatsApp OTP चालू करें'))}</label>
        <label style="font-size:12px;"><input type="checkbox" id="chkAuthEmailEnabled" checked /> ${escHtml(t(ctx.isEn, 'Email Auth Enabled', 'Email Auth चालू'))}</label>
        <label style="font-size:12px;"><input type="checkbox" id="chkAuthGoogleEnabled" checked /> ${escHtml(t(ctx.isEn, 'Google Auth Enabled', 'Google Auth चालू'))}</label>
        <label>${escHtml(t(ctx.isEn, 'WhatsApp Provider', 'WhatsApp Provider'))}<select id="selAuthWaProvider" class="fb-input" style="width:100%;"><option value="meta_cloud_api">Meta Cloud API</option><option value="webhook">Webhook (token server-side)</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Phone Number ID', 'Phone Number ID'))}<input type="text" id="inpAuthWaPhoneId" class="fb-input" style="width:100%;" placeholder="WhatsApp Phone Number ID" /></label>
        <label>${escHtml(t(ctx.isEn, 'OTP Template Name', 'Template Name'))}<input type="text" id="inpAuthWaTemplate" class="fb-input" style="width:100%;" placeholder="abhyasos_otp_verify" /></label>
        <label>${escHtml(t(ctx.isEn, 'Webhook / Cloud Endpoint URL', 'Webhook URL'))}<input type="text" id="inpAuthWaWebhook" class="fb-input" style="width:100%;" placeholder="https://... Cloud Function / Apps Script" /></label>
        <label>${escHtml(t(ctx.isEn, 'Test Phone (+91...)', 'Test नंबर'))}<input type="text" id="inpTestWaPhone" class="fb-input" style="width:100%;" placeholder="10-digit test number" /></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveAuthSettings">💾 ${escHtml(t(ctx.isEn, 'Save Auth Settings', 'Auth Settings सहेजें'))}</button>
        <button type="button" class="btn btn-sm" id="btnTestWhatsAppOtp">🧪 ${escHtml(t(ctx.isEn, 'Send Test WhatsApp OTP', 'Test WhatsApp OTP भेजें'))}</button>
        <span id="authGatewayStatus" class="fb-cell-sub" role="status"></span>
      </div>
      <hr style="margin:14px 0;opacity:.25;" />
      <details style="margin-bottom:10px;">
        <summary style="cursor:pointer;font-size:12px;font-weight:800;">⚙️ ${escHtml(t(ctx.isEn, 'Local Device WhatsApp Cloud API Override (Legacy / Testing)', 'लोकल डिवाइस WhatsApp Cloud API ओवरराइड (टेस्टिंग)'))}</summary>
        <div class="fb-filter-bar" style="align-items:center;margin-top:8px;">
          <label style="font-size:11.5px;"><input type="checkbox" id="chkWaCloudEnabled" ${waCfg.enabled ? 'checked' : ''} /> ${escHtml(t(ctx.isEn, 'Enabled', 'चालू'))}</label>
          <input type="text" id="inpWaPhoneNumberId" class="fb-input" placeholder="Phone Number ID" value="${escHtml(waCfg.phoneNumberId)}" />
          <input type="password" id="inpWaAccessToken" class="fb-input" placeholder="Access Token" value="${escHtml(waCfg.accessToken)}" autocomplete="off" />
          <input type="text" id="inpWaTemplateName" class="fb-input" placeholder="Template (abhyasos_otp)" value="${escHtml(waCfg.templateName)}" />
          <button type="button" class="btn btn-sm" id="btnSaveWaCloudConfig">${escHtml(t(ctx.isEn, 'Save', 'सहेजें'))}</button>
          <span id="waCloudStatus" class="fb-cell-sub" role="status">${waCfg.enabled ? '✓ ON' : escHtml(t(ctx.isEn, 'OFF — zero-cost wa.me active', 'OFF — wa.me active'))}</span>
        </div>
      </details>
      <div class="fb-inline-ok" style="margin-bottom:8px;">☁️ ${escHtml(t(ctx.isEn, 'Config Firestore system_config/whatsapp_cloud me save hota hai (admin-only write). OFF/test mode me zero-cost Email OTP + wa.me deep-link fallback active rehta hai — dedicated cloud number par switch karne ke liye sirf yahan credentials bharo, code change nahi lagega.', 'Config Firestore में save होता है।'))}</div>
      <div class="fb-admin-module-grid">
        <label style="font-size:12px;"><input type="checkbox" id="chkCloudEnabled" /> ${escHtml(t(ctx.isEn, 'Enable WhatsApp Cloud API', 'WhatsApp Cloud API चालू करें'))}</label>
        <label>${escHtml(t(ctx.isEn, 'Phone Number ID', 'Phone Number ID'))}<input type="text" id="inpCloudPhoneNumberId" class="fb-input" style="width:100%;" placeholder="Meta Phone Number ID" /></label>
        <label>${escHtml(t(ctx.isEn, 'WhatsApp Business Account ID', 'Business Account ID'))}<input type="text" id="inpCloudWabaId" class="fb-input" style="width:100%;" placeholder="WABA ID" /></label>
        <label>${escHtml(t(ctx.isEn, 'Cloud Access Token', 'Access Token'))}<input type="password" id="inpCloudAccessToken" class="fb-input" style="width:100%;" placeholder="EAAB... token" autocomplete="off" /></label>
        <label>${escHtml(t(ctx.isEn, 'Authentication Template Name', 'Template Name'))}<input type="text" id="inpCloudTemplateName" class="fb-input" style="width:100%;" placeholder="abhyasos_otp" /></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveCloudOtpConfig">💾 ${escHtml(t(ctx.isEn, 'Save to Firestore', 'Firestore में सहेजें'))}</button>
        <span id="cloudOtpStatus" class="fb-cell-sub" role="status"></span>
      </div>
      <p class="fb-cell-sub" style="margin-top:8px;">${escHtml(t(ctx.isEn, 'Note: current client-side flow me token signed-in clients ko readable hai (system_config rules) — production hardening ke liye sending ko Cloud Function proxy par le jana recommended hai, interface same rahega.', 'Note: token अभी signed-in clients को readable है — future में Cloud Function proxy recommended है।'))}</p>
    </div>
  `;
}

function renderAdminContentCdnPanelHtml(ctx: FirebaseUiContext): string {
  const cfg = ctx.contentCdnConfig || DEFAULT_CONTENT_CDN_CONFIG;
  return `
    <div class="fb-modal-body">
      <div class="fb-admin-subcard">
        <div class="fb-admin-subhead">
          <div>
            <h4 style="margin:0;">☁️ ${escHtml(t(ctx.isEn, 'Cloudflare R2 & Content CDN Manager', 'Cloudflare R2 व कंटेंट CDN मैनेजर'))}</h4>
            <p class="fb-cell-sub" style="margin:4px 0 0;">
              ${escHtml(t(ctx.isEn, 'All heavy NCERT PDFs, chapter JSON notes, MCQ question banks, and OTA bundles are delivered on-demand from Cloudflare Edge (stored in app_config/content_cdn) so the core APK stays under 5 MB.', 'सभी भारी NCERT PDF, अध्याय नोट्स, प्रश्न बैंक व OTA बंडल Cloudflare Edge से ऑन-डिमांड लोड होते हैं ताकि ऐप 5 MB से कम रहे।'))}
            </p>
          </div>
          <span class="ai-model-status-pill ${cfg.enableEdgeCache ? 'active' : ''}">${cfg.enableEdgeCache ? 'EDGE CDN ON' : 'LOCAL ONLY'}</span>
        </div>

        <div class="settings-grid-2" style="margin-top:10px;">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;">
            <span>${escHtml(t(ctx.isEn, 'Cloudflare Worker API Endpoint', 'Cloudflare Worker API एंडपॉइंट'))}</span>
            <input type="url" id="inpCdnWorkerUrl" class="fb-input" value="${escHtml(cfg.workerApiUrl)}" placeholder="https://abhyasos.dpdns.org/api/content" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;">
            <span>${escHtml(t(ctx.isEn, 'R2 Bucket Public URL', 'R2 बकेट पब्लिक URL'))}</span>
            <input type="url" id="inpCdnR2Url" class="fb-input" value="${escHtml(cfg.r2PublicUrl)}" placeholder="https://abhyasos.dpdns.org/r2" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;">
            <span>${escHtml(t(ctx.isEn, 'Offline Cache TTL (Hours)', 'ऑफ़लाइन कैश TTL (घंटे)'))}</span>
            <input type="number" id="inpCdnCacheTtl" class="fb-input" min="1" max="720" value="${escHtml(String(cfg.cacheTtlHours))}" />
          </label>
        </div>

        <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px;font-weight:700;cursor:pointer;">
          <input type="checkbox" id="chkCdnEnabled" ${cfg.enableEdgeCache ? 'checked' : ''} />
          <span>${escHtml(t(ctx.isEn, 'Enable Cloudflare Edge Content Delivery (IndexedDB + CacheStorage)', 'Cloudflare Edge कंटेंट डिलीवरी चालू करें'))}</span>
        </label>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">
          <button type="button" class="btn btn-primary btn-sm" id="btnSaveContentCdnConfig" ${ctx.contentCdnBusy ? 'disabled' : ''}>💾 ${escHtml(t(ctx.isEn, 'Save to app_config/content_cdn', 'CDN कॉन्फ़िग सहेजें'))}</button>
          <button type="button" class="btn btn-sm" id="btnTestContentCdnHealth" ${ctx.contentCdnBusy ? 'disabled' : ''}>🩺 ${escHtml(t(ctx.isEn, 'Test Worker & R2 Health', 'Worker व R2 जाँचें'))}</button>
          <button type="button" class="btn btn-sm" id="btnClearLocalEdgeCache">🧹 ${escHtml(t(ctx.isEn, 'Clear Local Edge Cache', 'लोकल एज कैश साफ़ करें'))}</button>
        </div>
        ${ctx.contentCdnHealth ? `<div class="fb-cell-sub" style="margin-top:6px;">${escHtml(ctx.contentCdnHealth)}</div>` : ''}
      </div>

      <div class="fb-admin-subcard" style="margin-top:12px;">
        <h4 style="margin:0 0 6px;">🚀 ${escHtml(t(ctx.isEn, 'Publish / Sync PDF or Question Bank JSON to R2', 'R2 पर नया PDF या प्रश्न बैंक JSON पब्लिश करें'))}</h4>
        <div class="settings-grid-2">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;">
            <span>${escHtml(t(ctx.isEn, 'Target R2 Object Key', 'टारगेट R2 ऑब्जेक्ट की'))}</span>
            <input type="text" id="inpCdnPublishKey" class="fb-input" placeholder="notes_data/practice_bank/physics.json" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;">
            <span>${escHtml(t(ctx.isEn, 'Select PDF or JSON File', 'PDF या JSON फ़ाइल चुनें'))}</span>
            <input type="file" id="fileCdnPublishAsset" accept=".json,.pdf,application/json,application/pdf" class="fb-input" />
          </label>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;cursor:pointer;">
          <input type="checkbox" id="chkCdnBumpVersion" checked />
          <span>${escHtml(t(ctx.isEn, 'Auto-bump contentVersion in app_config/content_cdn after publish', 'पब्लिश के बाद contentVersion स्वतः अपडेट करें'))}</span>
        </label>
        <div style="display:flex;gap:8px;align-items:center;margin-top:10px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnPublishContentToR2" ${ctx.contentCdnBusy ? 'disabled' : ''}>☁️ ${escHtml(t(ctx.isEn, 'Publish to Cloudflare R2', 'Cloudflare R2 पर पब्लिश करें'))}</button>
        </div>
        ${ctx.contentCdnStatus ? `<div style="margin-top:8px;font-size:12px;font-weight:700;color:var(--brand);" role="status">${escHtml(ctx.contentCdnStatus)}</div>` : ''}
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-subtle,rgba(148,163,184,0.22));font-size:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <strong>📦 ${escHtml(t(ctx.isEn, 'Last Published Keys (app_config/content_cdn)', 'हालिया पब्लिश की गई कुंजियाँ'))}</strong>
            <span class="fb-cell-sub">contentVersion: <code>${escHtml(cfg.contentVersion || 'not-set')}</code></span>
          </div>
          ${
            Array.isArray(cfg.lastPublishedKeys) && cfg.lastPublishedKeys.length > 0
              ? `<ul style="margin:4px 0 8px;padding-left:18px;">
                  ${cfg.lastPublishedKeys
                    .slice(0, 8)
                    .map(
                      (entry) =>
                        `<li><code>${escHtml(entry.key)}</code> · <span class="fb-cell-sub">${escHtml(entry.publishedAt)}${entry.contentVersion ? ` (${escHtml(entry.contentVersion)})` : ''}</span></li>`,
                    )
                    .join('')}
                </ul>`
              : `<div class="fb-cell-sub" style="margin-bottom:6px;">${escHtml(t(ctx.isEn, 'No keys published from this console yet.', 'इस कंसोल से अभी कोई की पब्लिश नहीं हुई है।'))}</div>`
          }
          <div class="fb-cell-sub">
            💡 <strong>${escHtml(t(ctx.isEn, 'Purge Edge Cache:', 'एज कैश पर्ज:'))}</strong> ${escHtml(t(ctx.isEn, 'Worker edge cache uses 1d + 7d SWR. Auto-bumping contentVersion or purging Cloudflare cache invalidates stale CDN responses immediately.', 'Worker एज कैश 1d + 7d SWR उपयोग करता है; तुरंत अपडेट के लिए contentVersion बढ़ाएँ या Cloudflare कैश पर्ज करें।'))}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderAdminAuditLogPanelHtml(ctx: FirebaseUiContext): string {
  const logs = Array.isArray(ctx.adminAuditLogs) ? ctx.adminAuditLogs : [];
  return `
    <div class="fb-modal-body">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h4 style="margin:0;">📜 ${escHtml(t(ctx.isEn, 'Admin Audit Trail (Last 50 Actions)', 'एडमिन ऑडिट लॉग (अंतिम 50 कार्य)'))}</h4>
          <div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'Immutable log in admin_audit/{autoId} — admin read-only, append-only.', 'admin_audit/{autoId} में अपरिवर्तनीय लॉग।'))}</div>
        </div>
        <button type="button" class="btn btn-sm" id="btnAdminRefreshAudit" ${ctx.adminAuditLoading ? 'disabled' : ''}>🔄 ${escHtml(t(ctx.isEn, 'Refresh Audit Log', 'रीफ़्रेश करें'))}</button>
      </div>
      ${
        ctx.adminAuditLoading
          ? `<div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'Loading audit entries…', 'ऑडिट लॉग लोड हो रहा है…'))}</div>`
          : logs.length === 0
            ? `<div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'No audit entries recorded yet.', 'अभी कोई ऑडिट प्रविष्टि नहीं है।'))}</div>`
            : `<div class="fb-table-wrap"><table class="fb-table">
                <thead>
                  <tr>
                    <th>${escHtml(t(ctx.isEn, 'Time', 'समय'))}</th>
                    <th>${escHtml(t(ctx.isEn, 'Actor', 'एडमिन'))}</th>
                    <th>${escHtml(t(ctx.isEn, 'Action', 'कार्य'))}</th>
                    <th>${escHtml(t(ctx.isEn, 'Target', 'लक्ष्य'))}</th>
                    <th>${escHtml(t(ctx.isEn, 'Before → After', 'पहले → बाद'))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs
                    .slice(0, 50)
                    .map(
                      (row) => `
                        <tr>
                          <td class="fb-cell-sub">${escHtml(row.timestamp ? row.timestamp.slice(0, 19).replace('T', ' ') : '—')}</td>
                          <td>${escHtml(row.actorEmail || row.actorUid)}</td>
                          <td><code>${escHtml(row.action)}</code></td>
                          <td><code>${escHtml(row.target)}</code></td>
                          <td class="fb-cell-sub">${escHtml(row.before || '—')} → <strong>${escHtml(row.after || '—')}</strong></td>
                        </tr>
                      `,
                    )
                    .join('')}
                </tbody>
              </table></div>`
      }
    </div>
  `;
}

function renderAdminFirebaseStudioPanelHtml(ctx: FirebaseUiContext): string {
  return `
    <div class="fb-modal-body">
      <div id="studioHealth" class="fb-inline-ok" style="margin-bottom:8px;">🔥 ${escHtml(t(ctx.isEn, 'Firebase connection check ho raha hai…', 'Firebase connection जाँच हो रही है…'))}</div>
      <h4 style="margin:6px 0;">📝 ${escHtml(t(ctx.isEn, 'Live firestore.rules Editor', 'Live firestore.rules Editor'))}</h4>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
        <select id="selRulesTemplate" class="fb-input">
          <option value="strict">${escHtml(t(ctx.isEn, 'Strict Production', 'Strict Production'))}</option>
          <option value="open">${escHtml(t(ctx.isEn, 'Open Read / Admin Write', 'Open Read / Admin Write'))}</option>
          <option value="maintenance">${escHtml(t(ctx.isEn, 'Maintenance Lock', 'Maintenance Lock'))}</option>
        </select>
        <button type="button" class="btn btn-sm" id="btnApplyRulesTemplate">${escHtml(t(ctx.isEn, 'Apply Template', 'Template लगाएँ'))}</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveDeployRules">🚀 ${escHtml(t(ctx.isEn, 'Save & Deploy Rules via Terminal', 'Save & Deploy Rules via Terminal'))}</button>
        <button type="button" class="btn btn-sm" id="btnCopyDeployCommand">📋 ${escHtml(t(ctx.isEn, 'Copy deploy command', 'Deploy command कॉपी करें'))}</button>
        <span id="firebaseDeployStatus" class="fb-cell-sub" role="status"></span>
      </div>
      <textarea id="txtFirestoreRules" class="fb-input fb-admin-module-textarea" rows="16" spellcheck="false" style="font-family:monospace;font-size:10.5px;width:100%;">${escHtml(firestoreRulesText)}</textarea>
      <pre id="firebaseDeployLog" class="fb-crash-stack fb-admin-script" style="margin-top:8px;min-height:72px;">$ AbhyasOS Firebase Studio terminal ready. Deploy ke liye pehle Save & Deploy dabao, phir terminal command repo root par chalao.
</pre>
      <h4 style="margin:14px 0 6px;">🗂️ ${escHtml(t(ctx.isEn, 'Real-Time Database Explorer & Sync', 'Database Explorer & Sync'))}</h4>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <select id="selStudioCollection" class="fb-input">${STUDIO_COLLECTIONS.map((c) => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('')}</select>
        <input type="search" id="inpStudioSearch" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Search loaded docs...', 'Search...'))}" />
        <button type="button" class="btn btn-sm" id="btnStudioList">${escHtml(t(ctx.isEn, 'Browse', 'Browse करें'))}</button>
        <button type="button" class="btn btn-sm" id="btnStudioSync">🔄 ${escHtml(t(ctx.isEn, 'Force Cloud ↔ Local Sync', 'Force Sync करें'))}</button>
        <button type="button" class="btn btn-sm" id="btnStudioExport">📥 ${escHtml(t(ctx.isEn, 'Export Collection JSON', 'Export JSON'))}</button>
      </div>
      <div id="studioDocsList" style="margin-top:8px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;">
        <input type="text" id="inpStudioDocId" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Document ID', 'Document ID'))}" />
        <button type="button" class="btn btn-sm btn-primary" id="btnStudioSaveDoc">💾 ${escHtml(t(ctx.isEn, 'Save Document', 'Document सहेजें'))}</button>
        <button type="button" class="btn btn-sm settings-danger-btn" id="btnStudioDeleteDoc">🗑️ ${escHtml(t(ctx.isEn, 'Delete', 'हटाएँ'))}</button>
        <input type="file" id="fileStudioSeed" accept=".json,application/json" class="fb-input" />
        <button type="button" class="btn btn-sm" id="btnStudioSeed">📤 ${escHtml(t(ctx.isEn, 'Batch Seed / Restore JSON', 'Batch Seed / Restore'))}</button>
      </div>
      <textarea id="txtStudioJson" class="fb-input fb-admin-module-textarea" rows="7" style="font-family:monospace;font-size:10.5px;width:100%;margin-top:8px;" placeholder='{"field":"value"} — or paste seed JSON array here'></textarea>
      <div id="studioStatus" class="fb-cell-sub" style="margin-top:6px;" role="status"></div>
    </div>
  `;
}

function renderAdminRolesPanelHtml(ctx: FirebaseUiContext): string {
  const customs = ctx.customRoles || [];
  const builtins = [
    { id: 'owner', label: '👑 Owner' },
    { id: 'admin', label: '🛡️ Admin' },
    { id: 'tutor', label: '👨‍🏫 Tutor' },
    { id: 'mentor', label: '🧭 Mentor' },
    { id: 'tester', label: '🧪 Tester' },
    { id: 'student', label: '🎓 Student' },
    { id: 'topper', label: '⭐ Verified Student' },
  ];
  const permLabels: Record<string, string> = {
    canManageUsers: 'Manage Users',
    canCreateRoles: 'Create Roles',
    canEditQuestions: 'Edit Questions',
    canLaunchLiveTests: 'Launch Live Tests',
    canApproveUninstall: 'Approve Uninstall',
    canViewCrashReports: 'View Crash Reports',
    canEditFirebaseRules: 'Edit Firebase Rules',
    canUseViewAsSwitcher: 'Use View As Switcher',
    canAccessPaidContent: 'Paid Content',
  };
  const permKeys = Object.keys(permLabels);
  const allRoles = [
    ...builtins.map((b) => ({ id: b.id, label: b.label })),
    ...customs.map((r) => ({
      id: `custom:${String(r.roleId || '')}`,
      label: `${String(r.icon || '🎭')} ${String(r.name || r.roleId || '')}`,
    })),
  ];
  return `
    <div class="fb-modal-body">
      <div class="fb-inline-ok" style="margin-bottom:8px;">🎭 ${escHtml(t(ctx.isEn, 'Built-in system roles hamesha available hain. Custom roles yahan banao — View As switcher me turant dikhenge.', 'Built-in roles हमेशा available हैं।'))}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        ${builtins.map((b) => `<span class="fb-tag-pill">${escHtml(b.label)}</span>`).join('')}
      </div>
      <h4 style="margin:8px 0 6px;">➕ ${escHtml(t(ctx.isEn, 'Create Custom Role (unlimited)', 'Custom Role बनाएँ'))}</h4>
      <div class="fb-admin-module-grid">
        <label>${escHtml(t(ctx.isEn, 'Role Name', 'Role नाम'))}<input type="text" id="inpNewRoleName" class="fb-input" style="width:100%;" placeholder="e.g. NEET/JEE Paper Setter" /></label>
        <label>${escHtml(t(ctx.isEn, 'Badge Icon (emoji)', 'Badge Icon'))}<input type="text" id="inpNewRoleIcon" class="fb-input" style="width:100%;" value="🎭" /></label>
        <label>${escHtml(t(ctx.isEn, 'Badge Color', 'Badge Color'))}<select id="selNewRoleColor" class="fb-input" style="width:100%;"><option value="#7C3AED">🟣 Violet</option><option value="#2563EB">🔵 Blue</option><option value="#059669">🟢 Emerald</option><option value="#D97706">🟠 Amber</option><option value="#DC2626">🔴 Red</option></select></label>
        <label>${escHtml(t(ctx.isEn, 'Target Track Scope', 'Track Scope'))}<select id="selNewRoleTrack" class="fb-input" style="width:100%;"><option>All</option><option>Class 6–10 Entrance</option><option>Class 10–12 PCMB</option><option>NEET/JEE/IISER</option></select></label>
      </div>
      <div style="margin-top:10px;">
        <div style="font-size:12px;font-weight:800;margin-bottom:6px;">${escHtml(t(ctx.isEn, 'Granular Permissions', 'Permissions'))}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px;">
          ${permKeys.map((k) => `<label><input type="checkbox" name="rolePerm" value="${escHtml(k)}" /> ${escHtml(permLabels[k])}</label>`).join('')}
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" id="btnCreateCustomRole">🎭 ${escHtml(t(ctx.isEn, '+ New Custom Role', '+ New Custom Role'))}</button>
        <span id="roleBuilderStatus" class="fb-cell-sub" role="status"></span>
      </div>
      <h4 style="margin:16px 0 6px;">📋 ${escHtml(t(ctx.isEn, 'Custom Roles (custom_roles)', 'Custom Roles'))}</h4>
      ${
        customs.length === 0
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Abhi koi custom role nahi hai — upar pehla banao.', 'अभी कोई custom role नहीं है।'))}</div>`
          : customs
              .map((r) => {
                const perms = (r.permissions || {}) as Record<string, unknown>;
                const granted = permKeys.filter((k) => perms[k] === true);
                return `
              <div class="fb-crash-card" style="margin-bottom:8px;">
                <div class="fb-crash-badges"><span class="fb-tag-pill" style="border-color:${escHtml(String(r.color || '#7C3AED'))};">${escHtml(String(r.icon || '🎭'))} ${escHtml(String(r.name || r.roleId || ''))}</span><span class="fb-tag-pill">🏫 ${escHtml(String(r.trackScope || 'All'))}</span><span class="fb-tag-pill">${escHtml(String(r.roleId || ''))}</span></div>
                <div class="fb-cell-sub" style="margin-top:4px;">${granted.length ? granted.map((k) => `✓ ${escHtml(permLabels[k])}`).join(' · ') : '—'}</div>
                <div class="fb-crash-actions"><button type="button" class="btn btn-sm settings-danger-btn" data-delete-role="${escHtml(String(r.roleId || ''))}">🗑️ ${escHtml(t(ctx.isEn, 'Delete Role', 'Role हटाएँ'))}</button></div>
              </div>`;
              })
              .join('')
      }
      <h4 style="margin:16px 0 6px;">👤 ${escHtml(t(ctx.isEn, 'Assign Role to User (1-Tap)', 'User को Role दें'))}</h4>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <select id="selAssignRole" class="fb-input">${allRoles.map((r) => `<option value="${escHtml(r.id)}">${escHtml(r.label)}</option>`).join('')}</select>
        <input type="text" id="inpAssignUid" class="fb-input" placeholder="${escHtml(t(ctx.isEn, 'Student UID (or email-prefix UID)', 'Student UID'))}" style="flex:1;min-width:180px;" />
        <button type="button" class="btn btn-primary btn-sm" id="btnAssignRole">✓ ${escHtml(t(ctx.isEn, 'Assign Role', 'Role दें'))}</button>
      </div>
      <h4 style="margin:16px 0 6px;">👁️ ${escHtml(t(ctx.isEn, 'Owner View-As Delegation Control', 'Owner View-As Delegation'))}</h4>
      <p class="fb-cell-sub">${escHtml(t(ctx.isEn, 'Owner-only: choose kaunsa role Admins aur Testers View As kar sakte hain. Owner hamesha owner-only rehta hai.', 'Owner-only: Admin/Testers किन roles को View As कर सकते हैं चुनें।'))}</p>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:8px;">
        <div>
          <div style="font-size:12px;font-weight:800;margin-bottom:6px;">🛡️ Admin can View As</div>
          ${allRoles.map((r) => `<label style="display:block;font-size:12px;"><input type="checkbox" data-viewas-admin="${escHtml(r.id)}" value="${escHtml(r.id)}" /> ${escHtml(r.label)}</label>`).join('')}
        </div>
        <div>
          <div style="font-size:12px;font-weight:800;margin-bottom:6px;">🧪 Tester can View As</div>
          ${allRoles.map((r) => `<label style="display:block;font-size:12px;"><input type="checkbox" data-viewas-tester="${escHtml(r.id)}" value="${escHtml(r.id)}" /> ${escHtml(r.label)}</label>`).join('')}
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-primary" id="btnSaveViewAsPolicy">💾 ${escHtml(t(ctx.isEn, 'Save View-As Delegation', 'Delegation सहेजें'))}</button>
        <span id="rolePolicyStatus" class="fb-cell-sub" role="status"></span>
      </div>
    </div>
  `;
}

function renderStudentVaultInspectorPanelHtml(ctx: FirebaseUiContext): string {
  const d = ctx.inspectorData;
  return `
    <div class="fb-inspector-panel">
      <div class="fb-inspector-top">
        <div>
          <strong style="font-size:14.5px;">🔍 ${escHtml(t(ctx.isEn, 'Live Student Vault Inspector', 'लाइव स्टूडेंट वॉल्ट इंस्पेक्टर'))}</strong>
          <div style="font-size:11.5px;color:var(--muted);">
            ${escHtml(t(ctx.isEn, '0 Master Firestore reads — dynamically mounted temporary Firebase app (auto-cleaned via deleteApp on close)', '0 मास्टर Firestore रीड्स — अस्थायी Firebase ऐप बंद करते ही deleteApp() से साफ़ होता है'))}
          </div>
        </div>
        <button type="button" class="btn btn-sm" id="btnCloseVaultInspector">← ${escHtml(t(ctx.isEn, 'Back & Close App', 'वापस व बंद करें'))}</button>
      </div>

      ${
        ctx.inspectorLoading
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Mounting student personal Firebase vault...', 'छात्र का पर्सनल Firebase वॉल्ट कनेक्ट हो रहा है...'))}</div>`
          : !d
            ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No inspector data loaded.', 'कोई डेटा उपलब्ध नहीं।'))}</div>`
            : `
          <div class="fb-byob-fallback-note" style="margin:0 0 10px 0;${d.consentGranted && !d.anonymized ? 'border-color:#10B981;background:rgba(16,185,129,0.08);' : ''}">
            ${
              d.consentGranted && !d.anonymized
                ? `✅ <strong>${escHtml(t(ctx.isEn, 'Student Diagnostic Consent Active', 'छात्र डायग्नोस्टिक अनुमति सक्रिय'))}</strong> — ${escHtml(t(ctx.isEn, 'Verified admin support inspection authorized by the student.', 'छात्र द्वारा सत्यापित एडमिन सपोर्ट जांच अधिकृत।'))}`
                : `🔒 <strong>${escHtml(t(ctx.isEn, `Anonymized Diagnostics Mode (${d.anonymizedLabel})`, `गुमनाम डायग्नोस्टिक मोड (${d.anonymizedLabel})`))}</strong> — ${escHtml(t(ctx.isEn, 'Student identity, project ID, test attempts, chapter list, and focus logs are redacted until the student opts in.', 'जब तक छात्र अनुमति न दे, पहचान, प्रोजेक्ट ID, टेस्ट प्रयास व फ़ोकस लॉग छिपे रहते हैं।'))}`
            }
          </div>

          <div class="fb-inspector-summary">
            <div class="fb-inspector-kpi"><span>${escHtml(t(ctx.isEn, 'Student', 'छात्र'))}</span><strong>${escHtml(d.anonymized ? d.anonymizedLabel : d.student.name)}</strong><small>${escHtml(d.student.email)}</small></div>
            <div class="fb-inspector-kpi"><span>${escHtml(t(ctx.isEn, 'Sync Source', 'सिंक स्रोत'))}</span><strong>${d.source === 'cloud_sync' || d.source === 'personal_firebase' ? (d.anonymized ? '☁️ Redacted Cloud' : '☁️ Central Cloud Sync') : '🔒 Local Fallback'}</strong><small>📍 ${escHtml(d.student.district)}</small></div>
            <div class="fb-inspector-kpi"><span>${escHtml(t(ctx.isEn, 'Avg Score', 'औसत स्कोर'))}</span><strong>${d.avgScorePct}%</strong><small>🔥 ${d.streakDays}d streak</small></div>
            <div class="fb-inspector-kpi"><span>${escHtml(t(ctx.isEn, 'Chapters Done', 'पूर्ण अध्याय'))}</span><strong>${d.completedChaptersCount}</strong><small>${d.testsCompletedCount} ${escHtml(t(ctx.isEn, 'Tests synced', 'टेस्ट सिंक'))} · 🔖 ${d.bookmarksCount}</small></div>
          </div>

          ${d.notice ? `<div class="fb-byob-fallback-note" style="margin:8px 0;">ℹ️ ${escHtml(d.notice)}</div>` : ''}

          ${renderAdminUserFeatureGrantsSectionHtml(ctx, d.student.uid)}

          ${
            !d.consentGranted || d.anonymized
              ? `
            <div class="fb-inspector-box" style="margin-top:8px;">
              <h4>🛡️ ${escHtml(t(ctx.isEn, 'Detailed Activity Hidden by Privacy Default', 'गोपनीयता सेटिंग के कारण विस्तृत गतिविधि छिपी है'))}</h4>
              <div class="fb-cell-sub" style="line-height:1.5;">
                ${escHtml(t(ctx.isEn, 'Ask the student to enable "Allow Admin Support Diagnostic View" in Settings → Personal Study Vault if live troubleshooting is needed.', 'लाइव ट्रबलशूटिंग के लिए छात्र से सेटिंग्स → पर्सनल स्टडी वॉल्ट में एडमिन डायग्नोस्टिक अनुमति चालू करने को कहें।'))}
              </div>
            </div>
          `
              : `
          <div class="fb-inspector-cols">
            <div class="fb-inspector-box">
              <h4>📝 ${escHtml(t(ctx.isEn, 'Recent Test History', 'हालिया टेस्ट इतिहास'))} (${d.testHistory.length})</h4>
              ${
                d.testHistory.length === 0
                  ? `<div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'No synced test attempts yet.', 'अभी कोई सिंक टेस्ट नहीं।'))}</div>`
                  : d.testHistory
                      .slice(0, 12)
                      .map(
                        (h) => `
                      <div class="fb-inspector-row">
                        <div style="min-width:0;flex:1;">
                          <strong>${escHtml(h.title)}</strong>
                          <div class="fb-cell-sub">${escHtml(h.subjectId.toUpperCase())} · ${escHtml(h.timestampIso.slice(0, 10))}</div>
                        </div>
                        <span class="fb-tag-pill">${h.score}/${h.maxMarks} (${h.percentage}%)</span>
                      </div>
                    `,
                      )
                      .join('')
              }
            </div>
            <div class="fb-inspector-box">
              <h4>⏱️ ${escHtml(t(ctx.isEn, 'Focus Timer Logs', 'फ़ोकस टाइमर लॉग्स'))} (${d.focusLogs.length})</h4>
              ${
                d.focusLogs.length === 0
                  ? `<div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'No focus logs synced yet.', 'अभी कोई फ़ोकस लॉग नहीं।'))}</div>`
                  : d.focusLogs
                      .slice(0, 12)
                      .map(
                        (fl) => `
                      <div class="fb-inspector-row">
                        <span>${escHtml(fl.subjectId.toUpperCase())} · Ch ${fl.chapterId}</span>
                        <strong>${fl.totalMinutes} min (${fl.sessions}x)</strong>
                      </div>
                    `,
                      )
                      .join('')
              }
            </div>
          </div>
          `
          }
        `
      }
    </div>
  `;
}


function renderAdminUserFeatureGrantsSectionHtml(ctx: FirebaseUiContext, targetUid: string): string {
  const grants = ctx.adminInspectGrants || {};
  const draft = ctx.adminInspectGrantsDraft || {};
  const isAdmin = ctx.profile?.role === 'admin';
  const existingList = Object.values(grants).filter(Boolean);
  return `
    <div class="fb-inspector-box" style="margin:10px 0;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <div>
          <h4 style="margin:0;">🎛️ ${escHtml(t(ctx.isEn, 'Per-User Feature Access', 'प्रति-यूज़र फ़ीचर नियंत्रण'))}</h4>
          <div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'Overrides global profile-scope controls for this user only.', 'इस छात्र के लिए ग्लोबल नियम ओवरराइड करें।'))} (<code>${escHtml(targetUid)}</code>)</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="btnAdminPresetFullAccess" ${!isAdmin || ctx.adminInspectGrantsBusy ? 'disabled' : ''}>✨ ${escHtml(t(ctx.isEn, 'Full access', 'सभी चालू'))}</button>
          <button type="button" class="btn btn-sm" id="btnAdminPresetStudentDefault" ${!isAdmin || ctx.adminInspectGrantsBusy ? 'disabled' : ''}>🎓 ${escHtml(t(ctx.isEn, 'Student default', 'डिफ़ॉल्ट'))}</button>
          <button type="button" class="btn btn-sm" id="btnAdminPresetClearAll" ${!isAdmin || ctx.adminInspectGrantsBusy ? 'disabled' : ''}>🧹 ${escHtml(t(ctx.isEn, 'Clear all', 'सभी साफ़'))}</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:6px;max-height:240px;overflow-y:auto;padding-right:2px;">
        ${APP_FEATURES_CATALOG.map((ft) => {
          const curDraft =
            draft[ft.id] ||
            (grants[ft.id] ? (grants[ft.id]?.enabled ? 'on' : 'off') : 'default');
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border:1px solid var(--border);border-radius:8px;font-size:11.5px;">
              <div style="min-width:0;">
                <div style="font-weight:700;">${ft.icon} ${escHtml(ctx.isEn ? ft.labelEn : ft.labelHi)}</div>
                <div class="fb-cell-sub"><code>${escHtml(ft.id)}</code> · ${escHtml(ft.group)}</div>
              </div>
              <div style="display:flex;gap:3px;flex-shrink:0;" role="group" aria-label="${escHtml(ft.id)}">
                <button type="button" class="btn btn-sm ${curDraft === 'default' ? 'btn-primary' : ''}" data-admin-grant-feat="${escHtml(ft.id)}" data-admin-grant-val="default">${escHtml(t(ctx.isEn, 'Def', 'डिफ़'))}</button>
                <button type="button" class="btn btn-sm ${curDraft === 'on' ? 'btn-primary' : ''}" data-admin-grant-feat="${escHtml(ft.id)}" data-admin-grant-val="on">ON</button>
                <button type="button" class="btn btn-sm ${curDraft === 'off' ? 'btn-primary' : ''}" data-admin-grant-feat="${escHtml(ft.id)}" data-admin-grant-val="off">OFF</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-primary btn-sm" id="btnAdminSaveUserGrants" ${!isAdmin || ctx.adminInspectGrantsBusy ? 'disabled' : ''}>💾 ${escHtml(t(ctx.isEn, 'Save Feature Access', 'फ़ीचर एक्सेस सेव करें'))}</button>
        ${ctx.adminInspectGrantsStatus ? `<span class="fb-cell-sub" role="status">${escHtml(ctx.adminInspectGrantsStatus)}</span>` : ''}
      </div>

      ${
        existingList.length > 0
          ? `<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--border);font-size:11.5px;">
              <strong>${escHtml(t(ctx.isEn, 'Active Grants:', 'सक्रिय अनुदान:'))}</strong>
              <ul style="margin:4px 0 0;padding-left:18px;">
                ${existingList
                  .map(
                    (g) =>
                      `<li><code>${escHtml(g?.featureId)}</code> → <strong>${g?.enabled ? 'ON' : 'OFF'}</strong> <span class="fb-cell-sub">(by ${escHtml(g?.grantedBy || 'admin')}${g?.grantedAtIso ? ` · ${escHtml(g.grantedAtIso.slice(0, 16).replace('T', ' '))}` : ''}${g?.note ? ` · ${escHtml(g.note)}` : ''})</span></li>`,
                  )
                  .join('')}
              </ul>
            </div>`
          : ''
      }
    </div>
  `;
}


function renderAdminLeaderboardPanelHtml(ctx: FirebaseUiContext): string {
  const lb = ctx.leaderboardConfig || {
    enabled: true,
    allowGuestView: true,
    showRank: true,
    showScore: true,
    showLocation: true,
    showStreak: true,
    showNotesButton: true,
    maxEntries: 25,
    headline: 'Verified Gold Toppers across India (Zero-PII Showcase)',
  };
  return `
    <div class="fb-admin-card">
      <div class="fb-admin-card-head">
        <strong>🏆 ${escHtml(t(ctx.isEn, 'Public Leaderboard Display Controls', 'पब्लिक लीडरबोर्ड डिस्प्ले नियंत्रण'))}</strong>
        <span style="font-size:11.5px;color:var(--muted);">${escHtml(t(ctx.isEn, 'Control what students & guests see on the Leaderboard without login (app_config/leaderboard_config).', 'बिना लॉगिन के लीडरबोर्ड पर क्या-क्या दिखे, यहाँ से नियंत्रित करें।'))}</span>
      </div>
      ${ctx.leaderboardAdminStatus ? `<div class="settings-toast" style="margin-bottom:10px;">${escHtml(ctx.leaderboardAdminStatus)}</div>` : ''}
      <div class="fb-admin-form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:12px;">
        <label class="fb-check-row"><input type="checkbox" id="chkLbEnabled" ${lb.enabled ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Enable Leaderboard Section', 'लीडरबोर्ड सेक्शन चालू रखें'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbGuestView" ${lb.allowGuestView ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Allow Viewing Without Login (Guest)', 'बिना लॉगिन (Guest) देखने की अनुमति दें'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbShowRank" ${lb.showRank ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Show Rank Badge (🥇 / #N)', 'रैंक बैज दिखाएँ (🥇 / #N)'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbShowScore" ${lb.showScore ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Show Accuracy / Score (%)', 'सटीकता / स्कोर (%) दिखाएँ'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbShowLocation" ${lb.showLocation ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Show District & State', 'ज़िला व राज्य दिखाएँ'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbShowStreak" ${lb.showStreak ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Show Study Streak (🔥)', 'स्टडी स्ट्रीक (🔥) दिखाएँ'))}</span></label>
        <label class="fb-check-row"><input type="checkbox" id="chkLbShowNotesBtn" ${lb.showNotesButton ? 'checked' : ''} /> <span>${escHtml(t(ctx.isEn, 'Show Topper Notes Button', 'टॉपर नोट्स बटन दिखाएँ'))}</span></label>
      </div>
      <div style="display:grid;grid-template-columns:1fr 160px;gap:10px;margin-bottom:12px;">
        <div>
          <label style="display:block;font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:4px;">${escHtml(t(ctx.isEn, 'Leaderboard Headline', 'लीडरबोर्ड शीर्षक'))}</label>
          <input type="text" id="inpLbHeadline" maxlength="120" value="${escHtml(lb.headline)}" style="width:100%;min-height:38px;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);" />
        </div>
        <div>
          <label style="display:block;font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:4px;">${escHtml(t(ctx.isEn, 'Max Visible Entries', 'अधिकतम प्रविष्टियाँ'))}</label>
          <select id="selLbMaxEntries" style="width:100%;min-height:38px;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);">
            ${[5, 10, 25, 50].map((n) => `<option value="${n}" ${lb.maxEntries === n ? 'selected' : ''}>Top ${n}</option>`).join('')}
          </select>
        </div>
      </div>
      <button type="button" class="btn btn-primary" id="btnSaveLbConfig">💾 ${escHtml(t(ctx.isEn, 'Save Leaderboard Controls', 'लीडरबोर्ड नियंत्रण सेव करें'))}</button>
    </div>
  `;
}

function renderAdminDeletionRequestsPanelHtml(ctx: FirebaseUiContext): string {
  const rows = ctx.adminDeletionRequests || [];
  return `
    <div class="fb-modal-body">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <strong style="font-size:14px;">🗑️ ${escHtml(t(ctx.isEn, 'In-App Account & Data Deletion Queue', 'इन-ऐप खाता व डेटा डिलीट कतार'))}</strong>
          <div class="fb-cell-sub">${escHtml(t(ctx.isEn, 'Processes deletion in strict order: subcollections → roster → showcase → public_notes → uninstall_requests → users/{uid} → audit.', 'डिलीट क्रम: सब-कलेक्शन → रोस्टर → शोकेस → पब्लिक नोट्स → अनइंस्टॉल → users/{uid} → ऑडिट।'))}</div>
        </div>
        <button type="button" class="btn btn-sm" id="btnAdminRefreshDeletions">🔄 ${escHtml(t(ctx.isEn, 'Refresh', 'रीफ़्रेश'))}</button>
      </div>
      ${ctx.adminDeletionStatus ? `<div class="settings-toast" role="status" style="margin-bottom:10px;">${escHtml(ctx.adminDeletionStatus)}</div>` : ''}
      ${
        ctx.adminDeletionLoading
          ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'Loading deletion requests...', 'डिलीट अनुरोध लोड हो रहे हैं...'))}</div>`
          : rows.length === 0
            ? `<div class="fb-empty-box">${escHtml(t(ctx.isEn, 'No account deletion requests in queue.', 'कतार में कोई डेटा डिलीट अनुरोध नहीं है।'))}</div>`
            : `<div class="fb-table-list">
                ${rows
                  .map((r) => {
                    const busy = ctx.adminDeletionBusyUid === r.uid;
                    const done = r.status === 'completed' || r.status === 'rejected';
                    return `
                      <div class="fb-user-row">
                        <div style="min-width:0;flex:1;">
                          <div class="fb-user-name">${escHtml(r.name || r.email || r.uid)} <span class="fb-tag-pill">${escHtml(r.status.toUpperCase())}</span></div>
                          <div class="fb-cell-sub">${escHtml(r.email || '')} · <code>${escHtml(r.uid)}</code></div>
                          ${r.reason ? `<div class="fb-cell-sub">${escHtml(r.reason)}</div>` : ''}
                          ${r.note ? `<div class="fb-cell-sub">${escHtml(r.note)}</div>` : ''}
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${
                            !done
                              ? `<button type="button" class="btn btn-primary btn-sm" data-admin-process-deletion="${escHtml(r.uid)}" ${busy ? 'disabled' : ''}>${busy ? '…' : escHtml(t(ctx.isEn, 'Process Delete', 'डिलीट पूरा करें'))}</button>
                                 <button type="button" class="btn btn-sm" data-admin-reject-deletion="${escHtml(r.uid)}" ${busy ? 'disabled' : ''}>${escHtml(t(ctx.isEn, 'Reject', 'अस्वीकार'))}</button>`
                              : ''
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
      }
    </div>
  `;
}
