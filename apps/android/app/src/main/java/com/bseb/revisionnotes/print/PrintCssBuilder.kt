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
              src: url('https://appassets.androidplatform.net/assets/fonts/NotoNastaliqUrdu.woff2') format('woff2');
              font-weight: 400 700;
              font-style: normal;
              font-display: swap;
            }
            @font-face {
              font-family: 'Kalam';
              src: url('https://appassets.androidplatform.net/assets/fonts/Kalam-Regular.ttf') format('truetype');
              font-weight: 400;
              font-style: normal;
              font-display: swap;
            }
            @font-face {
              font-family: 'Kalam';
              src: url('https://appassets.androidplatform.net/assets/fonts/Kalam-Bold.ttf') format('truetype');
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
            ${PrintCssThemeAndMath.buildMathAndMobileCss()}
            ${PrintCssThemeAndMath.buildPrintCaptureAndMediaPrintCss(m, wMm, hMm, cols, columnGapPx, pageSizeCss)}
        """.trimIndent()
    }
}
