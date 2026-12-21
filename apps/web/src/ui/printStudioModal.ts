import type { ExportScope, PrintState, SubjectSummary } from '@shared/types/appTypes';
import { esc } from '@shared/utils/mathSanitizer';

export interface PrintStudioModalContext {
  print: PrintState;
  printModalOpen: boolean;
  pdfBuilderScope: 'book' | 'units' | 'custom';
  pdfBuilderUnitIds: Set<string>;
  activeSelectedChapterIds: Set<number>;
  activeScope: ExportScope;
  activeSelectedTopicIds: Set<string>;
  subSummary: SubjectSummary | undefined;
  isUrdu: boolean;
  useEn: boolean;
  subLabel: string;
  ui: (_en: string, _hi: string) => string;
  uiCount: (_n: number, _enOne: string, _enMany: string, _hiNoun: string) => string;
  formatUnitHeading: (_u: SubjectSummary['units'][number], _isUrdu: boolean, _useEn: boolean) => string;
  renderSubjectIndicatorBadgeHtml: (_subjectId: string, _useEn: boolean) => string;
}

export function renderPrintStudioModalHtml(ctx: PrintStudioModalContext): string {
  const {
    print: p,
    printModalOpen,
    pdfBuilderScope: scopeMode,
    pdfBuilderUnitIds: checkedUnits,
    activeSelectedChapterIds,
    activeScope,
    activeSelectedTopicIds,
    subSummary,
    isUrdu,
    useEn,
    subLabel,
    ui,
    uiCount,
    formatUnitHeading,
    renderSubjectIndicatorBadgeHtml,
  } = ctx;

  const isLand = p.orientation === 'landscape';
  const totalBookCh = subSummary?.chapterSummaries.length || 0;
  const boardVviChecked = Boolean(p.includeVvi || p.includeShortPyqs || p.includeLongPyqs);
  const mcqsChecked = Boolean(p.includeObjectivePyqs);
  const includeAnswerKeyAtEnd = !p.hideAnswers;
  const activeUnitIdsForSub = new Set((subSummary?.units || []).map((u) => u.id));
  const validCheckedUnitsCount = Array.from(checkedUnits).filter((id) => activeUnitIdsForSub.has(id)).length;
  const selectedSectionsCount = [
    p.includeTheory,
    p.includeTables,
    p.includeDiagrams,
    p.includeSolvedExamples,
    boardVviChecked,
    mcqsChecked,
  ].filter(Boolean).length;
  const exportDisabled = selectedSectionsCount === 0 || (scopeMode === 'units' && validCheckedUnitsCount === 0);

  const customChCount =
    activeSelectedChapterIds.size > 0
      ? activeSelectedChapterIds.size
      : activeScope === 'single'
        ? 1
        : totalBookCh;
  const customTopicCount = activeSelectedTopicIds.size;

  const unitsChecklistHtml =
    scopeMode === 'units' && subSummary
      ? `<div class="pdf-unit-checklist">
           ${subSummary.units
             .map((u) => {
               const checked = checkedUnits.has(u.id);
               const uTitle = formatUnitHeading(u, isUrdu, useEn);
               return `
                 <label class="pdf-unit-item ${checked ? 'checked' : ''}">
                   <input type="checkbox" data-pdf-unit-check="${esc(u.id)}" ${checked ? 'checked' : ''} />
                   <span class="pdf-unit-item-title">${esc(uTitle)}</span>
                   <span class="pdf-unit-item-meta">${u.chapterIds.length} ${ui('Ch', 'अध्याय')}</span>
                 </label>
               `;
             })
             .join('')}
         </div>`
      : '';

  const customPickerRowHtml =
    scopeMode === 'custom'
      ? `<div class="pdf-custom-scope-card">
           <div class="pdf-custom-scope-info">
             <strong>${uiCount(customChCount, 'Chapter', 'Chapters', 'अध्याय')}${customTopicCount > 0 ? ` · ${uiCount(customTopicCount, 'Topic', 'Topics', 'टॉपिक')}` : ''}</strong>
             <span>${ui('Strictly locked to', 'केवल चयनित विषय:')} ${esc(subLabel)}</span>
           </div>
           <button type="button" class="btn btn-sm" id="btnPdfPickCustomTopics">✏️ ${ui('Select Chapters / Topics', 'अध्याय / टॉपिक चुनें')}</button>
         </div>`
      : '';

  return `
    <div class="modal-backdrop ${printModalOpen ? 'open' : ''}" id="printModalBackdrop">
      <div class="print-modal pdf-builder-drawer" role="dialog" aria-label="${ui('Custom A4 PDF Builder', 'कस्टम A4 PDF स्टूडियो')}">
        <div class="pdf-builder-header">
          <div class="pdf-builder-title-wrap">
            <div class="modal-title">📄 ${ui('Custom A4 PDF Builder', 'कस्टम A4 PDF स्टूडियो')}</div>
            <div class="pdf-builder-sub-row">
              ${subSummary ? renderSubjectIndicatorBadgeHtml(subSummary.id, useEn) : ''}
              <span>${esc(subLabel)} · ${uiCount(totalBookCh, 'Chapter', 'Chapters', 'अध्याय')}</span>
            </div>
          </div>
          <button type="button" class="modal-close" id="btnClosePrintModal" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="pdf-builder-scroll">
          <div class="studio-group">
            <div class="studio-lbl"><span>1. ${ui('Content Scope', 'सामग्री का दायरा')}</span></div>
            <div class="pdf-scope-pills">
              <button type="button" class="opt-chip-btn ${scopeMode === 'book' ? 'active' : ''}" data-pdf-scope="book">📚 ${ui('Full Subject Book', 'पूरी पुस्तक')}</button>
              <button type="button" class="opt-chip-btn ${scopeMode === 'units' ? 'active' : ''}" data-pdf-scope="units">📑 ${ui('Specific Unit(s)', 'चुनी इकाई')}</button>
              <button type="button" class="opt-chip-btn ${scopeMode === 'custom' ? 'active' : ''}" data-pdf-scope="custom">🎯 ${ui('Selected Chapters / Topics', 'चुने अध्याय / टॉपिक')}</button>
            </div>
            ${unitsChecklistHtml}
            ${customPickerRowHtml}
          </div>

          <div class="studio-group">
            <div class="studio-lbl">
              <span>2. ${ui('Required Sections Checklist', 'PDF में शामिल करने वाले भाग')}</span>
              <span class="pdf-sec-count-badge">${selectedSectionsCount}/6</span>
            </div>
            <div class="pdf-section-checklist">
              <label class="pdf-check-card ${p.includeTheory ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfTheory" ${p.includeTheory ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('NCERT Core Theory & Definitions', 'NCERT मुख्य थ्योरी व परिभाषाएँ')}</span>
              </label>
              <label class="pdf-check-card ${p.includeTables ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfTables" ${p.includeTables ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('Key Formulas, Laws & Summary Tables', 'प्रमुख सूत्र, नियम व सारांश तालिकाएँ')}</span>
              </label>
              <label class="pdf-check-card ${p.includeDiagrams ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfDiagrams" ${p.includeDiagrams ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('Labeled SVG Diagrams', 'नामांकित SVG चित्र (Diagrams)')}</span>
              </label>
              <label class="pdf-check-card ${p.includeSolvedExamples ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfSolvedExamples" ${p.includeSolvedExamples ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('NCERT Solved Examples & In-Text Questions', 'NCERT हल उदाहरण व पाठ्यनिहित प्रश्न')}</span>
              </label>
              <label class="pdf-check-card ${boardVviChecked ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfBoardVvi" ${boardVviChecked ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('Board VVI Short (2M) & Long (5M) Answers', 'बोर्ड VVI लघु (2M) व दीर्घ (5M) उत्तर')}</span>
              </label>
              <label class="pdf-check-card ${mcqsChecked ? 'checked' : ''}">
                <input type="checkbox" id="chkPdfMcqs" ${mcqsChecked ? 'checked' : ''} />
                <span class="pdf-check-text">${ui('Chapter MCQs & PYQs', 'अध्याय वस्तुनिष्ठ (MCQs) व PYQs')}</span>
              </label>
              ${
                mcqsChecked
                  ? `<label class="pdf-check-subcard ${includeAnswerKeyAtEnd ? 'checked' : ''}">
                       <input type="checkbox" id="chkPdfAnswerKeyEnd" ${includeAnswerKeyAtEnd ? 'checked' : ''} />
                       <span>${ui('Include Answer Key at End', 'अंत में उत्तर कुंजी (Answer Key) शामिल करें')}</span>
                     </label>`
                  : ''
              }
            </div>
            ${
              selectedSectionsCount === 0
                ? `<div class="pdf-validation-hint">${ui('Select at least 1 section above to build your A4 PDF.', 'A4 PDF बनाने के लिए ऊपर से कम से कम 1 भाग चुनें।')}</div>`
                : ''
            }
          </div>

          <div class="studio-group" style="margin-bottom:0;">
            <div class="studio-lbl"><span>3. ${ui('Print Layout', 'प्रिंट लेआउट')}</span></div>
            <div class="pdf-layout-grid">
              <div class="btn-row btn-row-2">
                <button type="button" class="opt-chip-btn ${!isLand ? 'active' : ''}" data-orient="portrait">📄 ${ui('Portrait', 'पोर्ट्रेट')}</button>
                <button type="button" class="opt-chip-btn ${isLand ? 'active' : ''}" data-orient="landscape">🖼️ ${ui('Landscape', 'लैंडस्केप')}</button>
              </div>
              <div class="btn-row btn-row-2">
                <button type="button" class="opt-chip-btn ${p.columnCount === 1 ? 'active' : ''}" data-cols="1">${ui('1 Column', '1 कॉलम')}</button>
                <button type="button" class="opt-chip-btn ${p.columnCount >= 2 ? 'active' : ''}" data-cols="2">${ui('2 Columns', '2 कॉलम')}</button>
              </div>
              <div class="btn-row btn-row-2">
                <button type="button" class="opt-chip-btn ${p.inkMode !== 'bw' ? 'active' : ''}" data-ink="full">🎨 ${ui('Full Color', 'पूर्ण रंग')}</button>
                <button type="button" class="opt-chip-btn ${p.inkMode === 'bw' ? 'active' : ''}" data-ink="bw">🖨️ ${ui('Ink-Saver B&W', 'इंक-सेवर B&W')}</button>
              </div>
            </div>
          </div>
        </div>

        <div class="pdf-builder-footer">
          <button type="button" class="btn btn-primary" id="btnModalExportPdf" ${exportDisabled ? 'disabled' : ''}>📥 ${ui('Generate & Download A4 PDF', 'A4 PDF बनाएँ व डाउनलोड करें')}</button>
          <button type="button" class="btn btn-ok" id="btnModalSharePdf" ${exportDisabled ? 'disabled' : ''}>📤 ${ui('Share PDF', 'PDF शेयर करें')}</button>
        </div>
      </div>
    </div>
  `;
}
