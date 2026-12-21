import { esc } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';

export interface StudentAvatarOption {
  id: string;
  labelEn: string;
  labelHi: string;
  bgA: string;
  bgB: string;
  fg: string;
  glyph: string;
}

export const STUDENT_AVATARS: StudentAvatarOption[] = [
  { id: 'scholar', labelEn: 'Scholar', labelHi: 'विद्वान', bgA: '#0F4C5C', bgB: '#14B8A6', fg: '#FFFFFF', glyph: '<path d="M12 6l12 6-12 6L0 12 12 6zm-7 9.2V20c0 1.8 3.1 3.5 7 3.5s7-1.7 7-3.5v-4.8l-7 3.5-7-3.5z" transform="translate(8 7) scale(0.92)"/>' },
  { id: 'bio', labelEn: 'Bio Med', labelHi: 'बायो मेड', bgA: '#065F46', bgB: '#10B981', fg: '#FFFFFF', glyph: '<path d="M7 4c4 3 6 5 10 8M17 4c-4 3-6 5-10 8M7 12c4 3 6 5 10 8M17 12c-4 3-6 5-10 8M8.5 7h7M8.5 15h7" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" fill="none" transform="translate(8 8)"/>' },
  { id: 'physics', labelEn: 'Physics', labelHi: 'भौतिकी', bgA: '#0C4A6E', bgB: '#38BDF8', fg: '#FFFFFF', glyph: '<g transform="translate(20 20)"><circle r="2.8" fill="currentColor"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(30)"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(-30)"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(90)"/></g>' },
  { id: 'chem', labelEn: 'Chem Lab', labelHi: 'रसायन', bgA: '#4C1D95', bgB: '#8B5CF6', fg: '#FFFFFF', glyph: '<path d="M10 3h4v5l5.5 9.2A2.2 2.2 0 0 1 17.6 20.5H6.4a2.2 2.2 0 0 1-1.9-3.3L10 8V3zm-2 11.5h8" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none" transform="translate(8 8)"/>' },
  { id: 'math', labelEn: 'Math Ace', labelHi: 'गणितज्ञ', bgA: '#92400E', bgB: '#F59E0B', fg: '#FFFFFF', glyph: '<text x="20" y="26" text-anchor="middle" fill="currentColor" font-size="18" font-weight="900" font-family="Georgia,serif">π</text>' },
  { id: 'rocket', labelEn: 'Rank 1', labelHi: 'रैंक 1', bgA: '#9F1239', bgB: '#FB7185', fg: '#FFFFFF', glyph: '<path d="M12 2c4.2 2.4 6.5 6.8 6.5 11.2L15 16.5H9L5.5 13.2C5.5 8.8 7.8 4.4 12 2zm0 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 19l3 3 3-3H9z" fill="currentColor" transform="translate(8 8)"/>' },
  { id: 'book', labelEn: 'Reader', labelHi: 'अध्येता', bgA: '#1E3A8A', bgB: '#60A5FA', fg: '#FFFFFF', glyph: '<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11v16H5.5A2.5 2.5 0 0 0 3 21V5.5zm18 0A2.5 2.5 0 0 0 18.5 3H13v16h5.5a2.5 2.5 0 0 1 2.5 2V5.5z" fill="currentColor" transform="translate(8 8)"/>' },
  { id: 'owl', labelEn: 'Night Owl', labelHi: 'नाइट आउल', bgA: '#1F2937', bgB: '#FBBF24', fg: '#FFFFFF', glyph: '<path d="M16.5 13.5A7.5 7.5 0 0 1 8.5 3.5a7.5 7.5 0 1 0 11 9.5 6.2 6.2 0 0 1-3 .5z" fill="currentColor" transform="translate(9 8)"/>' },
];

export function renderStudentAvatarSvg(avatarId: string, sizeClass = ''): string {
  const av = STUDENT_AVATARS.find((a) => a.id === avatarId) || STUDENT_AVATARS[0];
  return `
    <span class="avatar-badge ${sizeClass}" style="background:linear-gradient(135deg, ${av.bgA}, ${av.bgB});color:${av.fg};" aria-hidden="true">
      <svg viewBox="0 0 40 40">${av.glyph}</svg>
    </span>
  `;
}

export function renderSubjectIndicatorBadgeHtml(subjectId: string, useEn = false): string {
  const id = (subjectId || '').toLowerCase();
  const labels: Record<string, { en: string; hi: string }> = {
    physics: { en: 'PHY', hi: 'भौतिकी' },
    chemistry: { en: 'CHEM', hi: 'रसायन' },
    biology: { en: 'BIO', hi: 'जीव' },
    mathematics: { en: 'MATH', hi: 'गणित' },
    english: { en: 'ENG', hi: 'ENG' },
    hindi: { en: 'HIN', hi: 'हिंदी' },
    urdu: { en: 'URD', hi: 'اردو' },
  };
  const info = labels[id] || { en: id.slice(0, 4).toUpperCase() || 'SUB', hi: id.slice(0, 4).toUpperCase() || 'विषय' };
  const text = isUrduSubjectId(id) ? info.hi : useEn ? info.en : info.hi;
  const safeKey = labels[id] ? id : 'default';
  return `<span class="sub-ind-badge sub-ind-${safeKey}" aria-label="${esc(info.en)}"><span class="sub-ind-swatch" aria-hidden="true"></span>${esc(text)}</span>`;
}
