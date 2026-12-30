package com.abhyasos.prep.print

internal object PrintCssThemeAndMath {

    fun buildMathAndMobileCss(): String {
        return """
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
              .tm-pills { display: flex; gap: 6px; overflow-x: auto; padding: 0 22px 2px 0; scrollbar-width: none; scroll-snap-type: x proximity; -webkit-mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 22px), transparent 100%); mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 22px), transparent 100%); }
              .tm-pills::-webkit-scrollbar { display: none; }
              .tm-pill {
                flex-shrink: 0; max-width: 215px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; scroll-snap-align: start;
                border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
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
        """.trimIndent()
    }

    fun buildPrintCaptureAndMediaPrintCss(
        m: Int,
        wMm: Int,
        hMm: Int,
        cols: Int,
        columnGapPx: Int,
        pageSizeCss: String
    ): String {
        return """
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
