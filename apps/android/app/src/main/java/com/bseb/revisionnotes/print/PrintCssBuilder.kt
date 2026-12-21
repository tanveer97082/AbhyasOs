package com.bseb.revisionnotes.print

import com.bseb.revisionnotes.PrintOptimizerState
import java.util.Locale

internal object PrintCssBuilder {

    private const val STD_PX_PER_MM = 96.0f / 25.4f

    fun buildCss(
        state: PrintOptimizerState,
        cssPxPerMmX: Float,
        cssPxPerMmY: Float,
        isUrdu: Boolean,
        useHandwritten: Boolean
    ): String {
        val m = state.marginMm
        val px = state.fontSizePx
        val lh = state.lineHeight
        val wMm = state.orientation.widthMm
        val hMm = state.orientation.heightMm
        val pageSizeCss = state.orientation.cssSize
        val cols = state.effectiveColumns

        val logicalWidthPx = String.format(Locale.US, "%.2f", wMm * STD_PX_PER_MM)
        val logicalHeightPx = String.format(Locale.US, "%.2f", hMm * STD_PX_PER_MM)
        val physicalWidthPx = String.format(Locale.US, "%.2f", wMm * cssPxPerMmX)
        val physicalMinHeightPx = String.format(Locale.US, "%.2f", hMm * cssPxPerMmY)
        val physicalScaleX = String.format(Locale.US, "%.5f", cssPxPerMmX / STD_PX_PER_MM)
        val physicalScaleY = String.format(Locale.US, "%.5f", cssPxPerMmY / STD_PX_PER_MM)
        val columnGapPx = if (cols == 3) 10 else 14
        val baseFontStack = when {
            isUrdu -> "'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif"
            useHandwritten -> "'Kalam', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Noto Sans Devanagari', cursive"
            else -> "'Noto Sans Devanagari', 'Kohinoor Devanagari', sans-serif"
        }

        return """
            @font-face {
              font-family: 'Noto Nastaliq Urdu';
              src: url('file:///android_asset/fonts/NotoNastaliqUrdu.ttf') format('truetype');
              font-weight: 400 700;
              font-style: normal;
              font-display: swap;
            }
            @font-face {
              font-family: 'Kalam';
              src: url('file:///android_asset/fonts/Kalam-Regular.ttf') format('truetype');
              font-weight: 400;
              font-style: normal;
              font-display: swap;
            }
            @font-face {
              font-family: 'Kalam';
              src: url('file:///android_asset/fonts/Kalam-Bold.ttf') format('truetype');
              font-weight: 700;
              font-style: normal;
              font-display: swap;
            }
            @page { size: $pageSizeCss; margin: 0mm; }
            :root {
              color-scheme: light only !important;
              --bg: #ffffff;
              --card: #ffffff;
              --surface: #ffffff;
              --ink: #000000;
              --text-primary: #000000;
              --muted: #1e293b;
              --border: #94a3b8;
              --brand: #0f4c5c;
            }
            * { box-sizing: border-box; }
            html, body {
              margin: 0; padding: 0;
              background: #eef2f6 !important;
              color: #000000 !important;
              color-scheme: light only !important;
              font-family: $baseFontStack;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .a4-sheet.handwritten-kalam {
              font-family: 'Kalam', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Noto Sans Devanagari', cursive !important;
              letter-spacing: 0.01em;
            }
            .a4-sheet.handwritten-kalam h1,
            .a4-sheet.handwritten-kalam h2,
            .a4-sheet.handwritten-kalam h3,
            .a4-sheet.handwritten-kalam p,
            .a4-sheet.handwritten-kalam li,
            .a4-sheet.handwritten-kalam td,
            .a4-sheet.handwritten-kalam th {
              font-family: 'Kalam', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Noto Sans Devanagari', cursive !important;
            }
            .a4-sheet.rtl-urdu,
            .a4-sheet.urdu-text {
              direction: rtl !important;
              text-align: right !important;
              font-family: 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Nafees Web Naskh', serif !important;
              font-size: 17.5px !important;
              line-height: 2.2 !important;
              word-spacing: 2px !important;
            }
            .a4-sheet.rtl-urdu h1,
            .a4-sheet.rtl-urdu h2,
            .a4-sheet.rtl-urdu h3,
            .a4-sheet.rtl-urdu p,
            .a4-sheet.rtl-urdu li,
            .a4-sheet.rtl-urdu th,
            .a4-sheet.rtl-urdu td {
              text-align: right !important;
              line-height: 2.2 !important;
              word-spacing: 2px !important;
            }
            .a4-sheet.rtl-urdu p,
            .a4-sheet.rtl-urdu li {
              margin-bottom: 14px !important;
            }
            .a4-sheet.rtl-urdu .header-banner h1 {
              line-height: 2.2 !important;
              padding: 4px 0 6px;
            }
            .a4-sheet.rtl-urdu .sec-banner,
            .a4-sheet.rtl-urdu .sub-heading,
            .a4-sheet.rtl-urdu .box-ncert,
            .a4-sheet.rtl-urdu .box-flow,
            .a4-sheet.rtl-urdu .box-vvi {
              border-left: none;
              border-right: 3px solid #0f4c5c;
              padding: 14px 16px;
            }
            .a4-sheet.rtl-urdu .note-list,
            .a4-sheet.rtl-urdu .pyq-ans-list {
              margin: 4px 20px 14px 0;
              padding: 0;
            }
            .a4-sheet.rtl-urdu .pyq-variant {
              padding-left: 0;
              padding-right: 12px;
              border-left: none;
              border-right: 2px solid #cbd5e1;
            }
            .a4-sheet.rtl-urdu .bio-table th,
            .a4-sheet.rtl-urdu .bio-table td {
              padding: 8px 10px;
            }
            .a4-sheet.rtl-urdu .pyq-q,
            .a4-sheet.rtl-urdu .pyq-opts-grid,
            .a4-sheet.rtl-urdu .pyq-opts-grid div {
              font-family: 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Nafees Web Naskh', serif !important;
              font-weight: 600;
              line-height: 2.2 !important;
              word-spacing: 2px !important;
              letter-spacing: 0;
              color: #0f172a;
            }
            mark.notes-search-mark {
              background: #fef08a;
              color: #111827;
              padding: 0 1px;
              border-radius: 2px;
            }
            mark.notes-search-mark.current {
              background: #f59e0b;
              color: #ffffff;
            }
            .notes-topic-focus-box {
              background: #ecfeff;
              border: 1px solid #99f6e4;
              border-left: 3px solid #0f766e;
              border-radius: 4px;
              padding: 5px 8px;
              margin: 0 0 8px 0;
              color: #0f172a;
              font-size: 0.9em;
              line-height: 1.4;
            }
            .topic-focused-section {
              border-left: 3px solid #0f766e;
              background: #f0fdfa;
              padding: 6px 8px;
              margin: 0 0 8px 0;
              border-radius: 0 4px 4px 0;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            body.pdf-export-capture mark.notes-search-mark {
              background: transparent !important;
              color: inherit !important;
              padding: 0 !important;
            }
            @media print {
              mark.notes-search-mark {
                background: transparent !important;
                color: inherit !important;
                padding: 0 !important;
              }
            }
            .viewport-wrap.fit-width { width: 100%; padding: 6px; }
            .viewport-wrap.fit-width .stage-frame { width: 100%; max-width: ${logicalWidthPx}px; margin: 0 auto; }
            .preview-page-card {
              position: relative;
              width: 100%;
              margin: 0 auto 16px;
              overflow: visible;
            }
            .fit-page-scaler {
              width: ${logicalWidthPx}px;
              height: ${logicalHeightPx}px;
              transform-origin: top left;
            }
            .a4-sheet.preview-page {
              display: flex;
              flex-direction: column;
              width: ${logicalWidthPx}px;
              max-width: 100%;
              height: ${physicalMinHeightPx}px;
              min-height: ${physicalMinHeightPx}px;
              padding-top: ${m}mm;
              padding-bottom: ${m}mm;
              padding-left: ${m}mm;
              padding-right: ${m}mm;
              margin: 0;
              border: 1px solid #cbd5e1;
              border-radius: 2px;
              background: #ffffff !important;
              color: #000000 !important;
              color-scheme: light only !important;
              font-size: ${px}px;
              line-height: $lh;
              box-sizing: border-box;
              overflow: hidden;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .preview-page-columns {
              box-sizing: border-box;
              width: 100%;
              max-width: 100%;
              column-count: $cols;
              column-gap: ${columnGapPx}px;
              column-rule: 1px solid #E2E8F0;
              column-fill: balance;
              min-height: 0;
              flex: 1 1 auto;
              overflow-wrap: anywhere;
              overflow: hidden;
            }
            .preview-page-columns > * {
              box-sizing: border-box;
              min-width: 0;
              max-width: 100%;
              overflow-wrap: anywhere;
              break-inside: avoid;
              page-break-inside: avoid;
              -webkit-column-break-inside: avoid;
            }
            .preview-page-columns .pyq-banner {
              column-span: all;
              width: 100%;
              margin-top: 12px;
              margin-bottom: 8px;
            }
            .preview-page-columns svg,
            .preview-page-columns .svg-box,
            .preview-page-columns img,
            .preview-page-columns table,
            .preview-page-columns .vvi-box,
            .preview-page-columns .box-vvi,
            .preview-page-columns .diagram-slot,
            .preview-page-columns .table-container,
            .preview-page-columns .table-wrapper-block {
              display: block;
              max-width: 100% !important;
              width: 100% !important;
              height: auto !important;
              box-sizing: border-box;
              break-inside: avoid;
              page-break-inside: avoid;
              -webkit-column-break-inside: avoid;
              overflow: hidden;
            }
            .preview-page-columns table {
              box-sizing: border-box;
              font-size: 0.85em;
              table-layout: fixed;
              max-width: 100% !important;
              width: 100% !important;
            }
            .preview-page-columns table th,
            .preview-page-columns table td,
            .preview-page-columns th,
            .preview-page-columns td {
              box-sizing: border-box;
              word-wrap: break-word;
              overflow-wrap: anywhere;
              white-space: normal;
            }
            .preview-page-columns table {
              height: auto !important;
              break-inside: avoid;
              page-break-inside: avoid;
              -webkit-column-break-inside: avoid;
              overflow: hidden;
            }
            .preview-page-badge {
              height: 16px;
              padding-top: 2px;
              color: #334155;
              font: 10px/14px sans-serif;
              text-align: center;
              white-space: nowrap;
            }

            /* Hardware DPI-Calibrated A4 sheets with an individual ruler on every page */
            .viewport-wrap.real-1to1 {
              width: 100%;
              height: 100vh;
              overflow: auto;
              -webkit-overflow-scrolling: touch;
              padding: 0;
              background: #cbd5e1 !important;
            }
            .physical-pages-host {
              display: flex;
              flex-direction: column;
              align-items: center;
              width: max-content;
              min-width: 100%;
              padding: 12px 16px 16px;
              background: #cbd5e1;
            }
            .ruler-meta {
              position: sticky;
              top: 0;
              left: 0;
              z-index: 30;
              background: #0f4c5c;
              color: #ffffff;
              font-size: 10.5px;
              padding: 4px 10px;
              display: flex;
              justify-content: space-between;
              gap: 10px;
              white-space: nowrap;
              border-bottom: 1px solid #0d3b47;
            }
            .physical-page-card {
              display: grid;
              grid-template-columns: 24px ${physicalWidthPx}px;
              grid-template-rows: 24px ${physicalMinHeightPx}px 16px;
              width: max-content;
              margin-bottom: 16px;
              background: transparent;
            }
            .physical-page-scaler {
              width: ${logicalWidthPx}px;
              height: ${logicalHeightPx}px;
              transform-origin: top left;
              transform: scale($physicalScaleX, $physicalScaleY);
            }
            .physical-page-scaler .preview-page {
              width: ${logicalWidthPx}px !important;
              min-width: ${logicalWidthPx}px !important;
              max-width: ${logicalWidthPx}px !important;
              height: ${logicalHeightPx}px !important;
              min-height: ${logicalHeightPx}px !important;
            }
            .physical-page-badge {
              grid-column: 2;
              grid-row: 3;
              color: #334155;
              font: 10px/16px sans-serif;
              text-align: center;
              white-space: nowrap;
            }
            .physical-page-corner {
              grid-column: 1;
              grid-row: 1;
              width: 24px;
              height: 24px;
              background: #0f4c5c;
              color: #ffffff;
              font: 9px/24px monospace;
              text-align: center;
            }
            .physical-page-card > .a4-ruler-stage-top {
              grid-column: 2;
              grid-row: 1;
              position: static;
            }
            .physical-page-card > .a4-ruler-left {
              grid-column: 1;
              grid-row: 2;
              position: static;
            }
            .physical-page-card > .physical-page-scaler {
              grid-column: 2;
              grid-row: 2;
            }
            .ruler-grid-shell {
              display: grid;
              display: none;
            }
            .ruler-corner {
              position: sticky;
              top: 23px;
              left: 0;
              z-index: 25;
              width: 24px;
              height: 24px;
              background: #0f4c5c;
              color: #ffffff;
              font-size: 9px;
              font-weight: 700;
              font-family: monospace;
              display: flex;
              align-items: center;
              justify-content: center;
              border-right: 1px solid #475569;
              border-bottom: 1px solid #475569;
            }
            .a4-ruler-stage-top {
              position: sticky;
              top: 23px;
              z-index: 20;
              height: 24px;
              background: #fffbeb;
              border-bottom: 1px solid #475569;
              overflow: hidden;
            }
            .a4-ruler-left {
              position: sticky;
              left: 0;
              z-index: 18;
              width: 24px;
              background: #fffbeb;
              border-right: 1px solid #475569;
              overflow: hidden;
            }
            .a4-ruler-stage-top,
            .a4-ruler-left {
              position: relative;
            }
            .physical-page-card > .a4-ruler-stage-top,
            .physical-page-card > .a4-ruler-left {
              position: relative;
            }
            .ruler-cm-label {
              position: absolute;
              z-index: 1;
              color: #1E293B;
              background: #fffbeb;
              font: 8px/9px monospace;
              font-weight: 700;
              white-space: nowrap;
              pointer-events: none;
            }
            .a4-ruler-stage-top .ruler-cm-label { top: 0; }
            .a4-ruler-left .ruler-cm-label {
              right: 1px;
              text-align: right;
            }
            .ruler-svg-top, .ruler-svg-left { display: block; }
            /* Pure White A4 Sheet */
            .a4-sheet {
              width: 100%;
              background: #ffffff !important;
              color: #000000 !important;
              color-scheme: light only !important;
              font-size: ${px}px;
              line-height: $lh;
              padding: ${m}mm;
              margin-bottom: 10px;
              border: 1px solid #cbd5e1;
              border-radius: 2px;
              overflow-wrap: break-word;
            }
            .a4-sheet p, .a4-sheet li, .a4-sheet span, .a4-sheet strong, .a4-sheet b {
              color: inherit;
            }

            /* Clean Academic Typography */
            .header-banner {
              background: #0f4c5c;
              color: #ffffff;
              padding: 7px 10px;
              border-radius: 3px;
              margin-bottom: 7px;
            }
            .header-banner h1 { margin: 0; font-size: 1.24em; line-height: 1.32; color: #ffffff; padding-top: 1px; }
            .header-sub { font-size: 0.84em; opacity: 0.94; margin-top: 2px; color: #ccfbf1; }

            .sec-banner {
              background: #f0fdfa;
              color: #0f4c5c;
              border: 1px solid #99f6e4;
              border-radius: 3px;
              padding: 3.5px 7px;
              margin: 7px 0 4px;
              font-size: 1.02em;
              font-weight: 800;
              line-height: 1.35;
              break-after: avoid;
              page-break-after: avoid;
            }
            .sub-heading {
              color: #1e3a8a;
              font-size: 0.94em;
              font-weight: 800;
              margin: 6px 0 3px;
              border-bottom: 1px solid #cbd5e1;
              padding-bottom: 2px;
              line-height: 1.35;
              break-after: avoid;
              page-break-after: avoid;
            }
            .box-ncert, .box-vvi, .box-flow, .box-overview {
              padding: 5px 8px;
              margin: 5px 0;
              border-radius: 3px;
              border: 1px solid #cbd5e1;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .box-ncert { background: #fefce8; border-color: #fde047; }
            .box-vvi { background: #fff1f2; border-color: #fecdd3; }
            .box-flow { background: #f8fafc; border-color: #cbd5e1; }
            .box-title { display: block; font-weight: 800; margin-bottom: 2px; color: #0f172a; }
            ul, ol, .note-list { margin: 2px 0 5px; padding-left: 16px; }
            li { margin-bottom: 2.5px; line-height: $lh; }
            code { background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-family: monospace; font-size: 0.9em; color: #0f172a; }

            /* Tables — Unbroken, Crisp, Multi-Column Safe */
            .table-wrapper-block {
              width: 100%;
              margin: 5px 0;
              overflow-x: auto;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .table-cap { font-weight: 700; color: #1e3a8a; font-size: 0.9em; margin-bottom: 2px; line-height: 1.35; }
            table, .bio-table {
              width: 100%;
              border-collapse: collapse;
              margin: 3px 0;
              font-size: 0.89em;
              line-height: 1.35;
              background: #ffffff !important;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .bio-table th, .bio-table td {
              border: 0.75px solid #94a3b8;
              padding: 3.5px 5px;
              text-align: left;
              vertical-align: top;
              color: #000000;
              overflow-wrap: break-word;
            }
            .bio-table th { background: #e0f2fe; color: #0c4a6e; font-weight: 700; }
            .bio-table tbody tr:nth-child(even) td { background: #f8fafc; }

            /* Inline SVG Diagrams — Zero Clipping in 1/2/3-Col */
            .diagram-slot {
              margin: 5px 0;
              padding: 5px;
              border: 0.75px solid #cbd5e1;
              border-radius: 3px;
              background: #ffffff !important;
              overflow: hidden;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .svg-box,
            .diagram-svg-wrap,
            svg,
            .pyq-q,
            .pyq-variant,
            .pyq-opts {
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .diagram-svg-wrap { width: 100%; overflow: hidden; }
            .diagram-slot svg {
              width: 100% !important;
              max-width: 100% !important;
              height: auto !important;
              display: block;
              background: #ffffff !important;
            }
            .diagram-slot img.ncert-custom-img {
              width: 100%;
              max-height: 240px;
              object-fit: contain;
              display: block;
              margin: 0 auto;
            }
            .diagram-caption {
              margin-top: 3px;
              font-size: 0.84em;
              font-weight: 700;
              color: #334155;
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: space-between;
              gap: 6px;
            }
            .diagram-controls,
            .btn-img-load,
            .btn-img-reset,
            [data-ncert-load-btn],
            [data-ncert-reset-btn],
            .diagram-icon,
            .image-badge,
            [data-image-badge] {
              display: none !important;
            }
            .btn-img-load, .btn-img-reset {
              font-size: 10px;
              padding: 2px 6px;
              border-radius: 3px;
              border: 1px solid #0f4c5c;
              background: #f0fdfa;
              color: #0f4c5c;
              font-weight: 700;
              cursor: pointer;
            }

            /* Compact Exam-Book PYQ Items (Continuous 2-Col/3-Col Flow — Zero Empty Gaps) */
            .pyq-item, .pyq-subj-item {
              padding: 3px 0 3.5px;
              border-bottom: 0.6px solid #e2e8f0;
              background: transparent !important;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .pyq-q {
              font-weight: 600;
              color: #000000;
              line-height: 1.36;
            }
            .yr-tag {
              font-size: 0.82em;
              font-weight: 700;
              color: #991b1b;
              white-space: nowrap;
            }
            .pyq-variant {
              font-size: 0.87em;
              color: #1e293b;
              margin: 1px 0 1px 10px;
              line-height: 1.34;
            }
            .pyq-opts {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 1px 8px;
              margin: 2px 0 1.5px 10px;
              font-size: 0.92em;
              line-height: 1.32;
              color: #000000;
            }
            .pyq-direct-ans {
              margin: 1.5px 0 0 10px;
              padding: 0;
              background: none !important;
              border: none !important;
              color: #000000;
              font-size: 0.91em;
              line-height: 1.35;
            }
            .pyq-ans-list {
              margin: 2px 0 1px;
              padding-left: 16px;
            }
            .pyq-ans-list li {
              margin-bottom: 1.5px;
              line-height: 1.35;
            }
            .pyq-blank-ans {
              display: none;
              margin: 2px 0 0 10px;
              font-size: 0.86em;
              color: #64748b;
            }
            .sheet-footer {
              margin-top: 7px;
              padding-top: 4px;
              border-top: 0.75px solid #cbd5e1;
              display: flex;
              justify-content: space-between;
              font-size: 0.8em;
              color: #475569;
            }
            .sheet-page-number { font-weight: 700; white-space: nowrap; }

            /* Paginated chapter content uses CSS multicolumn flow */
            .notes-body-source.is-packed-hidden {
              position: absolute;
              left: -99999px;
              visibility: hidden;
              width: ${logicalWidthPx}px;
            }
            /* Normalized Section Styling */
            .notes-section h3 {
              background: #f0fdfa;
              color: #0f4c5c;
              border: 1px solid #99f6e4;
              border-radius: 3px;
              padding: 3px 7px;
              margin: 6px 0 4px;
              font-size: 0.98em;
              font-weight: 800;
            }
            .ncert-box {
              background: #fefce8;
              border: 1px solid #fde047;
              border-radius: 3px;
              padding: 5px 8px;
              margin: 5px 0;
            }
            .table-wrap { margin: 5px 0; break-inside: avoid; page-break-inside: avoid; }
            .table-title { font-weight: 700; color: #1e3a8a; font-size: 0.9em; margin-bottom: 2px; }
            .table-wrap th, .table-wrap td { border: 0.75px solid #94a3b8; padding: 3.5px 5px; text-align: left; }
            .table-wrap th { background: #e0f2fe; color: #0c4a6e; font-weight: 700; }
            .diagram-card {
              margin: 5px 0;
              padding: 5px;
              border: 0.75px solid #cbd5e1;
              border-radius: 3px;
              background: #ffffff !important;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .vvi-alert {
              background: #fff1f2;
              border: 1px solid #fecdd3;
              border-left: 3px solid #be123c;
              border-radius: 3px;
              padding: 5px 8px;
              margin: 5px 0;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            /* Filter Modes */
            .hide-theory .theory-content [data-section="theory"],
            .hide-theory .theory-content .notes-section,
            .hide-theory .theory-content .theory-block,
            .hide-theory .theory-content section > p,
            .hide-theory .theory-content section > ul,
            .hide-theory .theory-content .box-ncert,
            .hide-theory .theory-content .box-flow { display: none !important; }
            .hide-tables .theory-content [data-section="tables"],
            .hide-tables .theory-content table,
            .hide-tables .theory-content .table-container,
            .hide-tables .theory-content .table-wrapper-block,
            .hide-tables .theory-content .table-wrap { display: none !important; }
            .hide-diagrams .theory-content [data-section="diagrams"],
            .hide-diagrams .theory-content .diagram-card,
            .hide-diagrams .theory-content .diagram-slot,
            .hide-diagrams .theory-content .svg-box,
            .hide-diagrams .theory-content .diagram-figure,
            .hide-diagrams .theory-content figure.diagram,
            .hide-diagrams .theory-content svg { display: none !important; }
            .hide-vvi .theory-content [data-section="vvi"],
            .hide-vvi .theory-content .box-vvi,
            .hide-vvi .theory-content .vvi-box,
            .hide-vvi .theory-content .vvi-callout,
            .hide-vvi .theory-content .vvi-alert { display: none !important; }
            .hide-solved-examples .theory-content .ncert-examples-sec,
            .hide-solved-examples .theory-content .ncert-exercise-sec,
            .hide-solved-examples .theory-content .ncert-intext-box { display: none !important; }
            .content-filter-empty { display: none !important; }
            sub, sup { font-size: 0.74em; line-height: 0; position: relative; vertical-align: baseline; }
            sup { top: -0.42em; }
            sub { bottom: -0.22em; }
            .math-formula, .formula-pill {
              display: inline-block;
              padding: 1px 6px;
              border-radius: 4px;
              background: #f0fdfa;
              border: 1px solid #99f6e4;
              color: #0f4c5c;
              font-family: 'Cambria Math', 'STIX Two Math', 'Noto Sans Devanagari', Georgia, serif;
              font-weight: 700;
            }
            .table-scroll-wrap {
              width: 100%;
              overflow-x: auto;
              -webkit-overflow-scrolling: touch;
              margin: 8px 0;
            }
            .table-scroll-wrap table { width: 100%; border-collapse: collapse; margin: 0; }
            .table-scroll-wrap th, .table-scroll-wrap td {
              border: 0.8px solid #94a3b8;
              padding: 8px 10px;
              text-align: left;
              vertical-align: top;
            }
            .table-scroll-wrap th { background: #e0f2fe; color: #0c4a6e; font-weight: 700; }
            .theory-content svg, .diagram-card svg, .diagram-slot svg {
              max-width: 100%;
              height: auto;
              display: block;
              margin: 12px auto;
            }
            .math-vec {
              display: inline-flex;
              flex-direction: column;
              align-items: center;
              justify-content: flex-end;
              font-style: italic;
              font-weight: 700;
              padding: 0 0.08em;
              line-height: 1;
              vertical-align: baseline;
              direction: ltr;
              unicode-bidi: isolate;
            }
            .math-vec::before {
              content: "→";
              display: block;
              font-style: normal;
              font-weight: 700;
              font-size: 0.62em;
              line-height: 0.55;
              margin-bottom: 0.05em;
              color: currentColor;
              pointer-events: none;
              white-space: nowrap;
            }
            .math-frac {
              display: inline-flex;
              flex-direction: column;
              align-items: center;
              vertical-align: middle;
              margin: 0 2px;
              line-height: 1.08;
              font-size: 0.9em;
              direction: ltr;
              unicode-bidi: isolate;
            }
            .math-frac .math-num { border-bottom: 1.1px solid #0f172a; padding: 0 3px 1px; }
            .math-frac .math-den { padding: 1px 3px 0; }
            .math-eq-callout {
              display: block;
              margin: 10px auto;
              padding: 10px 14px;
              border-radius: 10px;
              background: #f0fdfa;
              border: 1px solid #99f6e4;
              border-left: 3.5px solid #0f4c5c;
              text-align: center;
              font-weight: 700;
              line-height: 1.65;
              overflow-x: auto;
              break-inside: avoid;
            }

            /* Mobile Single-Column Progressive Topic Reader & Timed Active-Recall Gate */
            .topic-mobile-shell { display: none; }
            @media screen and (max-width: 767px) {
              body.mobile-topic-active .viewport-wrap { display: none !important; }
              body.mobile-topic-active .topic-mobile-shell {
                display: block;
                width: 100%;
                max-width: 100%;
                margin: 0 auto;
                padding: 10px 10px 24px;
                background: #f4f7f9;
                color: #0f172a;
                font-size: 16.5px;
                line-height: 1.72;
                box-sizing: border-box;
              }
              body.mobile-topic-active.is-urdu-doc .topic-mobile-shell {
                font-size: 17.5px;
                line-height: 1.98;
              }
              .tm-stepper-card {
                background: #ffffff;
                border: 1px solid #dbe4ea;
                border-radius: 14px;
                padding: 12px 14px;
                margin-bottom: 10px;
                box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
              }
              .tm-stepper-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
              .tm-kicker { font-size: 11px; font-weight: 800; color: #0f4c5c; text-transform: uppercase; letter-spacing: 0.03em; }
              .tm-title { font-size: 15px; font-weight: 900; color: #0f172a; line-height: 1.35; margin-top: 2px; }
              .tm-toggle-btn {
                border: 1px solid #cbd5e1; background: #f8fafc; color: #0f4c5c;
                border-radius: 999px; padding: 6px 11px; font-size: 11.5px; font-weight: 800; cursor: pointer;
              }
              .tm-prog-track { height: 6px; border-radius: 999px; background: #e2e8f0; overflow: hidden; margin-bottom: 9px; }
              .tm-prog-fill { height: 100%; background: linear-gradient(90deg, #0f4c5c, #14b8a6); border-radius: 999px; transition: width 0.25s ease; }
              .tm-pills { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
              .tm-pill {
                flex-shrink: 0; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
                border-radius: 999px; padding: 5px 10px; font-size: 11.5px; font-weight: 700; cursor: pointer;
              }
              .tm-pill.active { background: #0f4c5c; border-color: #0f4c5c; color: #ffffff; font-weight: 800; }
              .tm-pill.passed:not(.active) { background: #ecfdf5; border-color: #10b981; color: #047857; }
              .tm-sheet {
                box-sizing: border-box; width: 100%; max-width: 100%;
                background: #ffffff; border: 1px solid #dbe4ea; border-radius: 14px;
                padding: 16px 14px 20px; font-size: 16.5px; line-height: 1.72; color: #111827;
                box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06); overflow-x: hidden;
              }
              .tm-sheet, .tm-sheet > * {
                min-height: 0 !important;
                page-break-before: auto !important;
                page-break-after: auto !important;
                break-before: auto !important;
                break-after: auto !important;
              }
              .tm-sheet * { box-sizing: border-box; max-width: 100%; overflow-wrap: anywhere; }
              .tm-sheet h2, .tm-sheet h3 { color: #0f4c5c; font-size: 1.16em; line-height: 1.38; margin: 14px 0 8px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; }
              .tm-sheet h2:first-child { margin-top: 0; border-bottom-color: #0f4c5c; }
              .tm-sheet p, .tm-sheet li { margin: 7px 0; }
              .tm-sheet ul, .tm-sheet ol { padding-inline-start: 20px; }
              .tm-sheet .tm-table-scroll {
                display: block; width: 100%; max-width: 100%; overflow-x: auto;
                -webkit-overflow-scrolling: touch; margin: 10px 0; border-radius: 8px;
              }
              .tm-sheet table { display: table; width: 100%; max-width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 0.88em; }
              .tm-sheet .tm-table-scroll > table { width: max-content; min-width: 100%; max-width: none; margin: 0; }
              .tm-sheet th, .tm-sheet td { border: 1px solid #94a3b8; padding: 6px 8px; max-width: none; overflow-wrap: normal; }
              .tm-sheet th { background: #eef6f8; color: #0f4c5c; }
              .tm-sheet .pyq-banner,
              .tm-sheet .expected-2027-banner,
              .tm-sheet .sec-banner,
              .tm-sheet .header-banner {
                width: 100% !important; max-width: 100% !important;
                margin: 10px 0 !important; border-radius: 10px !important;
                padding: 10px 12px !important; box-sizing: border-box !important;
              }
              .tm-sheet svg, .tm-sheet img { max-width: 100% !important; height: auto !important; }
              .tm-sheet .ncert-intext-box { margin: 12px 0; padding: 11px 13px; border-radius: 11px; border: 1px solid #cbd5e1; background: #eef6f8; }
              .tm-sheet .ncert-intext-head { font-size: 0.9em; font-weight: 800; color: #0f4c5c; margin-bottom: 5px; }
              .tm-sheet .ncert-example-card, .tm-sheet .ncert-exercise-card { margin: 11px 0; padding: 12px 13px; border-radius: 11px; border: 1px solid #dbe4ea; background: #f8fafc; }
              .tm-sheet .ncert-example-title, .tm-sheet .ncert-exercise-q { font-weight: 700; color: #0f172a; margin-bottom: 7px; line-height: 1.54; }
              .tm-sheet .ncert-sol-toggle { margin-top: 7px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; overflow: hidden; }
              .tm-sheet .ncert-sol-toggle > summary { list-style: none; cursor: pointer; padding: 8px 11px; min-height: 38px; display: flex; align-items: center; justify-content: space-between; font-size: 0.88em; font-weight: 800; color: #0f4c5c; }
              .tm-sheet .ncert-sol-toggle > summary::-webkit-details-marker { display: none; }
              .tm-sheet .ncert-sol-body { padding: 8px 11px 10px; border-top: 1px dashed #cbd5e1; font-size: 0.92em; line-height: 1.62; color: #1e293b; }
              .tm-quiz-scorebar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 10px 12px; margin: 10px 0 12px; border-radius: 11px; border: 1px solid #cbd5e1; background: #eef6f8; }
              .tm-quiz-score-val { font-size: 12.8px; font-weight: 800; color: #0f4c5c; }
              .tm-quiz-score-hint { font-size: 11.2px; color: #475569; font-weight: 600; display: block; margin-top: 2px; }
              .tm-quiz-reset-btn { min-height: 34px; padding: 5px 11px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; font-size: 11.8px; font-weight: 800; cursor: pointer; }
              .tm-quiz-card { margin: 10px 0; padding: 13px; border-radius: 12px; border: 1px solid #dbe4ea; background: #ffffff; }
              .tm-quiz-card.ok { border-color: #10b981; }
              .tm-quiz-card.bad { border-color: #ef4444; }
              .tm-quiz-q { font-size: 0.96em; font-weight: 700; line-height: 1.54; color: #0f172a; margin-bottom: 9px; }
              .tm-quiz-opts { display: flex; flex-direction: column; gap: 7px; }
              .tm-quiz-opt { width: 100%; min-height: 44px; padding: 9px 11px; border-radius: 9px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; font-size: 0.92em; font-weight: 600; text-align: left; display: flex; align-items: center; gap: 8px; cursor: pointer; }
              body.is-urdu-doc .tm-quiz-opt { text-align: right; }
              .tm-quiz-opt.correct { border-color: #10b981; background: #ecfdf5; }
              .tm-quiz-opt.wrong { border-color: #ef4444; background: #fef2f2; }
              .tm-quiz-opt.dimmed { opacity: 0.62; }
              .tm-quiz-letter { width: 24px; height: 24px; min-width: 24px; border-radius: 6px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f4c5c; font-size: 11.5px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
              .tm-quiz-opt.correct .tm-quiz-letter { background: #10b981; border-color: #10b981; color: #ffffff; }
              .tm-quiz-opt.wrong .tm-quiz-letter { background: #ef4444; border-color: #ef4444; color: #ffffff; }
              .tm-quiz-expl { margin-top: 9px; padding: 9px 11px; border-radius: 9px; border: 1px solid #cbd5e1; font-size: 0.88em; line-height: 1.54; color: #0f172a; }
              .tm-quiz-expl.ok { border-color: #10b981; background: #ecfdf5; }
              .tm-quiz-expl.bad { border-color: #ef4444; background: #fef2f2; }
              .tm-bottom-nav {
                display: flex; align-items: center; gap: 10px; margin-top: 12px;
                background: #ffffff; border: 1px solid #dbe4ea; border-radius: 14px; padding: 10px 12px;
              }
              .tm-prev-btn {
                min-height: 44px; padding: 8px 14px; border-radius: 10px; border: 1px solid #cbd5e1;
                background: #f8fafc; color: #0f172a; font-size: 12.5px; font-weight: 800; cursor: pointer;
              }
              .tm-prev-btn:disabled { opacity: 0.45; }
              .tm-next-btn {
                flex: 1; min-height: 44px; padding: 9px 14px; border-radius: 10px; border: none;
                background: #0f4c5c; color: #ffffff; font-size: 13px; font-weight: 900; cursor: pointer;
              }
              .tm-recall-backdrop {
                position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.74);
                display: flex; align-items: center; justify-content: center; padding: 12px;
              }
              .tm-recall-modal {
                width: 100%; max-width: 480px; max-height: 92vh; overflow-y: auto;
                background: #ffffff; color: #0f172a; border-radius: 16px; padding: 16px;
                box-shadow: 0 22px 54px rgba(0, 0, 0, 0.36); display: flex; flex-direction: column; gap: 11px;
              }
              .tm-recall-timer-row {
                display: flex; align-items: center; gap: 11px; background: #f8fafc;
                border: 1px solid #e2e8f0; border-radius: 12px; padding: 9px 11px;
              }
              .tm-ring-box { position: relative; width: 50px; height: 50px; flex-shrink: 0; }
              .tm-ring-box svg { width: 50px; height: 50px; transform: rotate(-90deg); }
              .tm-ring-txt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900; }
              .tm-bar-track { width: 100%; height: 7px; border-radius: 999px; background: #e2e8f0; overflow: hidden; margin-top: 6px; }
              .tm-bar-fill { height: 100%; border-radius: 999px; background: #0f4c5c; transition: width 0.35s linear; }
              .tm-opt {
                width: 100%; min-height: 44px; padding: 10px 12px; border-radius: 11px;
                border: 1.5px solid #cbd5e1; background: #f8fafc; color: #0f172a;
                font-size: 13.8px; font-weight: 700; text-align: left; cursor: pointer;
              }
              .tm-opt.correct { border-color: #10b981; background: #ecfdf5; }
              .tm-opt.wrong { border-color: #ef4444; background: #fef2f2; }
              .tm-fb { padding: 9px 11px; border-radius: 10px; font-size: 12.8px; line-height: 1.48; border-left: 3.5px solid #0f4c5c; background: #f8fafc; }
              .tm-fb.ok { border-left-color: #10b981; background: #ecfdf5; }
              .tm-fb.bad { border-left-color: #ef4444; background: #fef2f2; }
              .tm-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 6px; border-top: 1px solid #e2e8f0; }
              .tm-skip { border: none; background: transparent; color: #64748b; text-decoration: underline; font-size: 12px; font-weight: 700; cursor: pointer; }
            }
            body.pdf-export-capture .topic-mobile-shell { display: none !important; }
            @media print { .topic-mobile-shell { display: none !important; } }
            .smart-reference-box {
              box-sizing: border-box;
              width: 100%;
              max-width: 100%;
              margin: 0 0 8px;
              padding: 6px 8px;
              border: 1px solid #94a3b8;
              border-left: 3px solid #0f4c5c;
              border-radius: 4px;
              background: #f8fafc;
              color: #0f172a;
              break-inside: avoid;
              page-break-inside: avoid;
              overflow: hidden;
              overflow-wrap: anywhere;
            }
            .smart-reference-box h2 {
              margin: 0 0 4px;
              font-size: 1.05em;
              line-height: 1.35;
            }
            .smart-reference-box ul {
              margin: 0;
              padding-inline-start: 16px;
            }
            .smart-reference-box li {
              margin: 1px 0;
              font-family: "Noto Sans Devanagari", "Noto Naskh Arabic", sans-serif;
              font-variant-numeric: tabular-nums;
              overflow-wrap: anywhere;
              word-break: break-word;
            }
            .formula-reference li,
            .units-reference li {
              font-family: "Noto Sans Devanagari", "Noto Naskh Arabic", "DejaVu Sans Mono", monospace;
            }
            .hide-page-header .header-banner, .hide-page-header .sheet-footer { display: none !important; }
            .hide-objective-pyqs .pyq-mcq,
            .hide-short-pyqs .pyq-short,
            .hide-long-pyqs .pyq-long { display: none !important; }
            .hide-answers .pyq-direct-ans { display: none !important; }
            .hide-answers .pyq-blank-ans { display: block !important; }

            /* Eco-Color Ink Saver */
            .eco-color-mode .header-banner { background: #f8fafc !important; color: #0f172a !important; border: 1.5px solid #0f4c5c; }
            .eco-color-mode .header-banner h1, .eco-color-mode .header-sub { color: #0f172a !important; }
            .eco-color-mode .sec-banner { background: #ffffff !important; color: #0f172a !important; border-color: #0f4c5c; }

            /* Pure B&W Ink Saver */
            .bw-mode, .bw-mode * { color: #000000 !important; background-color: #ffffff !important; border-color: #222222 !important; }
            .bw-mode .header-banner { border: 1.5px solid #000000 !important; }
            .bw-mode svg { filter: grayscale(100%) contrast(1.25); }

            /* Silent PDF Capture Mode */
            body.pdf-export-capture,
            body.pdf-export-capture html {
              background: #ffffff !important;
              color: #000000 !important;
              color-scheme: light only !important;
            }
            body.pdf-export-capture .no-print,
            body.pdf-export-capture .ruler-meta,
            body.pdf-export-capture .physical-page-corner,
            body.pdf-export-capture .a4-ruler-stage-top,
            body.pdf-export-capture .a4-ruler-left,
            body.pdf-export-capture .physical-page-badge,
            body.pdf-export-capture .diagram-controls,
            body.pdf-export-capture .btn-img-load,
            body.pdf-export-capture .btn-img-reset,
            body.pdf-export-capture .tm-recall-backdrop,
            body.pdf-export-capture .modal-backdrop,
            body.pdf-export-capture .nav-drawer-backdrop,
            body.pdf-export-capture .notice-drawer-backdrop,
            body.pdf-export-capture .omr-drawer-backdrop,
            body.pdf-export-capture .floating-ai-bubble,
            body.pdf-export-capture .floating-ai-backdrop,
            body.pdf-export-capture .floating-ai-drawer,
            body.pdf-export-capture .fai-bubble,
            body.pdf-export-capture .fai-backdrop,
            body.pdf-export-capture .fai-drawer,
            body.pdf-export-capture .viewas-pill-wrap,
            body.pdf-export-capture .crash-alert-banner,
            body.pdf-export-capture .portal-toast-pill,
            body.pdf-export-capture .completion-pop-toast,
            body.pdf-export-capture [class*="toast"] {
              display: none !important;
            }
            body.pdf-export-capture .viewport-wrap,
            body.pdf-export-capture .physical-pages-host,
            body.pdf-export-capture .physical-page-card,
            body.pdf-export-capture .physical-page-scaler,
            body.pdf-export-capture .fit-page-scaler,
            body.pdf-export-capture .preview-page-card,
            body.pdf-export-capture .stage-frame {
              display: block !important;
              width: auto !important;
              min-width: 0 !important;
              max-width: none !important;
              height: auto !important;
              min-height: 0 !important;
              margin: 0 !important;
              overflow: visible !important;
              transform: none !important;
              background: #ffffff !important;
              color: #000000 !important;
            }
            body.pdf-export-capture .a4-sheet,
            body.pdf-export-capture .preview-page {
              background: #ffffff !important;
              color: #000000 !important;
              color-scheme: light only !important;
            }

            @media print {
              @page { size: $pageSizeCss; margin: 0mm; }
              :root, html, body {
                background: #ffffff !important;
                color: #000000 !important;
                color-scheme: light only !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              .no-print,
              .ruler-meta,
              .physical-page-corner,
              .a4-ruler-stage-top,
              .a4-ruler-left,
              .physical-page-badge,
              .diagram-controls,
              .btn-img-load,
              .btn-img-reset,
              .tm-recall-backdrop,
              .modal-backdrop,
              .nav-drawer-backdrop,
              .notice-drawer-backdrop,
              .omr-drawer-backdrop,
              .floating-ai-bubble,
              .floating-ai-backdrop,
              .floating-ai-drawer,
              .fai-bubble,
              .fai-backdrop,
              .fai-drawer,
              .viewas-pill-wrap,
              .crash-alert-banner,
              .portal-toast-pill,
              .completion-pop-toast,
              [class*="toast"] {
                display: none !important;
              }
              .viewport-wrap,
              .physical-pages-host,
              .physical-page-card,
              .physical-page-scaler,
              .fit-page-scaler,
              .preview-page-card,
              .stage-frame {
                display: block !important;
                width: auto !important;
                min-width: 0 !important;
                max-width: none !important;
                height: auto !important;
                min-height: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                transform: none !important;
                background: #ffffff !important;
                color: #000000 !important;
              }
              .a4-sheet {
                background: #ffffff !important;
                color: #000000 !important;
                color-scheme: light only !important;
                box-shadow: none !important;
              }
              .a4-sheet:not(.preview-page) {
                border: none !important;
                margin: 0 !important;
                padding: ${m}mm !important;
              }
              .preview-page {
                display: flex !important;
                box-sizing: border-box !important;
                width: ${wMm}mm !important;
                min-width: 0 !important;
                max-width: ${wMm}mm !important;
                height: ${hMm}mm !important;
                min-height: ${hMm}mm !important;
                margin: 0 !important;
                padding-top: ${m}mm !important;
                padding-bottom: ${m}mm !important;
                padding-left: ${m}mm !important;
                padding-right: ${m}mm !important;
                background: #ffffff !important;
                color: #000000 !important;
                border: none !important;
                box-shadow: none !important;
                overflow: hidden !important;
                break-inside: avoid;
                page-break-inside: avoid;
                break-after: page;
                page-break-after: always;
              }
              .viewport-wrap.real-1to1 .physical-page-scaler .preview-page {
                width: ${wMm}mm !important;
                min-width: ${wMm}mm !important;
                max-width: ${wMm}mm !important;
                height: ${hMm}mm !important;
                min-height: ${hMm}mm !important;
              }
              .preview-page-columns {
                display: block !important;
                box-sizing: border-box !important;
                width: 100% !important;
                max-width: 100% !important;
                flex: 1 1 auto !important;
                column-count: $cols !important;
                column-gap: ${columnGapPx}px !important;
                column-rule: 1px solid #E2E8F0 !important;
                column-fill: balance !important;
                overflow: hidden !important;
              }
              .preview-page-columns .pyq-banner {
                column-span: all !important;
                width: 100% !important;
                margin-top: 12px !important;
                margin-bottom: 8px !important;
              }
              .preview-page-columns svg,
              .preview-page-columns .svg-box,
              .preview-page-columns img,
              .preview-page-columns table,
              .preview-page-columns .vvi-box,
              .preview-page-columns .box-vvi,
              .preview-page-columns .diagram-slot,
              .preview-page-columns .table-container,
              .preview-page-columns .table-wrapper-block {
                box-sizing: border-box !important;
                max-width: 100% !important;
                width: 100% !important;
                height: auto !important;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                -webkit-column-break-inside: avoid !important;
                overflow: hidden !important;
              }
              .preview-page-columns table {
                table-layout: fixed !important;
                font-size: 0.85em !important;
              }
              .preview-page-columns table th,
              .preview-page-columns table td,
              .preview-page-columns th,
              .preview-page-columns td {
                box-sizing: border-box !important;
                word-wrap: break-word !important;
                overflow-wrap: anywhere !important;
                white-space: normal !important;
              }
              .preview-page-columns svg,
              .preview-page-columns .svg-box,
              .preview-page-columns img,
              .preview-page-columns table,
              .preview-page-columns .vvi-box,
              .preview-page-columns .box-vvi,
              .preview-page-columns .diagram-slot,
              .preview-page-columns .table-container,
              .preview-page-columns .table-wrapper-block {
                display: block !important;
                max-width: 100% !important;
                width: 100% !important;
                height: auto !important;
                box-sizing: border-box !important;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                -webkit-column-break-inside: avoid !important;
                overflow: hidden !important;
              }
              .preview-page-columns > * {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
                -webkit-column-break-inside: avoid !important;
              }
              .preview-page[data-last-page="true"] { break-after: auto; page-break-after: auto; }
            }
        """.trimIndent()
    }
}
