  function bindInAppPdfModalEventsShared(adapter) {
    const closeBtn = document.getElementById("btnCloseInAppPdf");
    if (closeBtn) closeBtn.onclick = () => closeInAppPdfViewerShared(adapter);
    const backdrop = document.getElementById("inAppPdfBackdrop");
    if (backdrop) {
      backdrop.onclick = (ev) => {
        if (ev.target === backdrop) closeInAppPdfViewerShared(adapter);
      };
    }
    const setNightMode = (night) => {
      const v = adapter.getViewer();
      if (!v || v.nightMode === night) return;
      v.nightMode = night;
      if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage, v.zoom);
      else renderPreservingPdfScroll(adapter);
    };
    const btnDay = document.getElementById("btnPdfDay");
    if (btnDay) btnDay.onclick = () => setNightMode(false);
    const btnNight = document.getElementById("btnPdfNight");
    if (btnNight) btnNight.onclick = () => setNightMode(true);
    const btnFit = document.getElementById("btnPdfFitWidth");
    if (btnFit) {
      btnFit.onclick = () => {
        const v = adapter.getViewer();
        if (!v) return;
        v.fitWidth = !v.fitWidth;
        if (v.fitWidth) v.zoom = 1;
        if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage, v.zoom);
        else renderPreservingPdfScroll(adapter);
      };
    }
    const btnPrev = document.getElementById("btnPdfPrevPage");
    if (btnPrev) {
      btnPrev.onclick = () => {
        const v = adapter.getViewer();
        if (!v || v.currentPage <= 0) return;
        if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage - 1, v.zoom);
        else if (v.mode === "web_blob") {
          v.currentPage -= 1;
          adapter.render();
        }
      };
    }
    const btnNext = document.getElementById("btnPdfNextPage");
    if (btnNext) {
      btnNext.onclick = () => {
        const v = adapter.getViewer();
        if (!v) return;
        if (v.mode === "native") {
          if (v.currentPage < v.pageCount - 1) renderNativePdfPageShared(adapter, v.currentPage + 1, v.zoom);
        } else if (v.mode === "web_blob") {
          v.currentPage += 1;
          adapter.render();
        }
      };
    }
    const inpJump = document.getElementById("inputPdfPageJump");
    if (inpJump) {
      inpJump.onchange = () => {
        const v = adapter.getViewer();
        if (!v) return;
        const rawNum = Math.max(1, Math.floor(Number(inpJump.value || 1)));
        const clamped = v.mode === "native" ? Math.min(Math.max(1, v.pageCount), rawNum) : rawNum;
        const target = clamped - 1;
        if (v.mode === "native") renderNativePdfPageShared(adapter, target, v.zoom);
        else if (v.mode === "web_blob") {
          v.currentPage = target;
          adapter.render();
        }
      };
    }
    const btnJump = document.getElementById("btnPdfPageJumpBtn");
    if (btnJump && inpJump) {
      btnJump.onclick = () => {
        inpJump.focus();
        inpJump.select();
      };
    }
    const inpScrub = document.getElementById("inputPdfPageScrub");
    if (inpScrub) {
      inpScrub.onchange = () => {
        const v = adapter.getViewer();
        if (!v || v.mode !== "native") return;
        const target = Math.max(1, Math.min(Math.max(1, v.pageCount), Number(inpScrub.value || 1))) - 1;
        renderNativePdfPageShared(adapter, target, v.zoom);
      };
    }
    const btnZOut = document.getElementById("btnPdfZoomOut");
    if (btnZOut) {
      btnZOut.onclick = () => {
        const v = adapter.getViewer();
        if (!v || v.zoom <= 1) return;
        const nextZoom = Math.max(1, Math.round((v.zoom - 0.25) * 100) / 100);
        v.fitWidth = nextZoom <= 1;
        if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage, nextZoom);
        else {
          v.zoom = nextZoom;
          renderPreservingPdfScroll(adapter);
        }
      };
    }
    const btnZIn = document.getElementById("btnPdfZoomIn");
    if (btnZIn) {
      btnZIn.onclick = () => {
        const v = adapter.getViewer();
        if (!v || v.zoom >= 3) return;
        const nextZoom = Math.min(3, Math.round((v.zoom + 0.25) * 100) / 100);
        v.fitWidth = false;
        if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage, nextZoom);
        else {
          v.zoom = nextZoom;
          renderPreservingPdfScroll(adapter);
        }
      };
    }
    const btnZReset = document.getElementById("btnPdfZoomReset");
    if (btnZReset) {
      btnZReset.onclick = () => {
        const v = adapter.getViewer();
        if (!v) return;
        v.fitWidth = true;
        if (v.mode === "native") renderNativePdfPageShared(adapter, v.currentPage, 1);
        else {
          v.zoom = 1;
          renderPreservingPdfScroll(adapter);
        }
      };
    }
    const stageEl = document.getElementById("inAppPdfStage");
    if (stageEl) {
      let pinchStartDist = 0;
      let pinchStartZoom = 1;
      let touchStartTime = 0;
      let touchMoved = false;
      let lastTouchEndAt = 0;
      const twoFingerDist = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
      stageEl.addEventListener(
        "touchstart",
        (ev) => {
          touchMoved = false;
          touchStartTime = Date.now();
          const v = adapter.getViewer();
          if (v && ev.touches.length === 2) {
            pinchStartDist = twoFingerDist(ev.touches);
            pinchStartZoom = v.zoom;
          }
        },
        { passive: true }
      );
      stageEl.addEventListener(
        "touchmove",
        (ev) => {
          touchMoved = true;
          const v = adapter.getViewer();
          if (!v || ev.touches.length !== 2 || pinchStartDist <= 0) return;
          const next = Math.max(1, Math.min(3, pinchStartZoom * (twoFingerDist(ev.touches) / pinchStartDist)));
          if (Math.abs(next - v.zoom) > 0.01) {
            v.zoom = Math.round(next * 100) / 100;
            v.fitWidth = false;
            const img = stageEl.querySelector(".inapp-pdf-page-img");
            if (img) img.style.width = `${Math.round(v.zoom * 100)}%`;
            const zVal = document.getElementById("btnPdfZoomReset");
            if (zVal) zVal.textContent = `${Math.round(v.zoom * 100)}%`;
            const zOutBtn = document.getElementById("btnPdfZoomOut");
            if (zOutBtn) zOutBtn.disabled = v.zoom <= 1;
            const zInBtn = document.getElementById("btnPdfZoomIn");
            if (zInBtn) zInBtn.disabled = v.zoom >= 3;
          }
        },
        { passive: true }
      );
      stageEl.addEventListener("touchend", (ev) => {
        lastTouchEndAt = Date.now();
        const quickTap = Date.now() - touchStartTime < 300;
        pinchStartDist = 0;
        const v = adapter.getViewer();
        if (quickTap && !touchMoved && ev.touches.length === 0 && v && !v.error && !v.loading) {
          v.chromeVisible = !v.chromeVisible;
          renderPreservingPdfScroll(adapter);
        }
      });
      stageEl.addEventListener("click", () => {
        if (Date.now() - lastTouchEndAt < 500) return;
        const v = adapter.getViewer();
        if (!v || v.error || v.loading) return;
        v.chromeVisible = !v.chromeVisible;
        renderPreservingPdfScroll(adapter);
      });
    }
  }
  const REVISION_MODE_DEFS = [
    { id: "chapter_quiz", icon: "✓", en: "10-Q Chapter Quiz", hi: "10-Q अध्याय क्विज़" },
    { id: "due_today", icon: "⏰", en: "Due Today", hi: "आज देय" },
    { id: "flashcards", icon: "🃏", en: "Flashcards", hi: "फ्लैशकार्ड" },
    { id: "diagram_quiz", icon: "🔬", en: "Diagram Quiz", hi: "आरेख क्विज़" },
    { id: "last_hour", icon: "⚡", en: "Last-Hour Sheet", hi: "1-पेज शीट" },
    { id: "weak_topics", icon: "🎯", en: "Weak Topics", hi: "कमज़ोर टॉपिक" },
    { id: "rapid_sheet", icon: "📄", en: "5-Min Sheet", hi: "5-मिनट शीट" },
    { id: "sprint", icon: "🔥", en: "10-Q Sprint", hi: "10-Q स्प्रिंट" },
    { id: "true_false", icon: "✓/✕", en: "True/False", hi: "सत्य/असत्य" },
    { id: "fill_blank", icon: "✎", en: "Fill Blanks", hi: "रिक्त स्थान" },
    { id: "autoplay", icon: "▶", en: "Auto / Audio", hi: "ऑटो / ऑडियो", isAutoPlayLabel: true },
    { id: "match", icon: "🔗", en: "Match Pairs", hi: "मिलान करें" },
    { id: "mistakes", icon: "📕", en: "Mistakes", hi: "गलतियाँ" }
  ];
  function renderQrSubjectScopeRowHtml(opts) {
    const mb = typeof opts.marginBottomPx === "number" ? opts.marginBottomPx : 8;
    const tFn = opts.t || ((en, hi) => hi || en);
    const chCountBadge = opts.chapterCountBadge ? `<span class="qr-ch-count-pill">${esc(opts.chapterCountBadge)}</span>` : "";
    return `
    <div class="qr-controls-row" style="margin-bottom:${mb}px;">
      <button type="button" class="picker-trigger qr-scope-btn" data-open-sheet="qrSubject">
        <span class="qr-picker-meta">${esc(tFn("Subject", "विषय"))}</span>
        <span class="qr-picker-val-row">
          <span class="picker-trigger-text">${esc(opts.subjectLabel)}</span>
          <span class="picker-trigger-caret">▾</span>
        </span>
      </button>
      <button type="button" class="picker-trigger qr-scope-btn qr-ch-picker-btn ${opts.isMulti ? "is-multi" : ""} ${opts.isUrdu ? "rtl-urdu" : ""}" ${opts.scopeTriggerAttr} ${opts.isUrdu ? 'dir="rtl" lang="ur"' : ""}>
        <span class="qr-picker-meta-row">
          <span class="qr-picker-meta">${esc(tFn("Chapters (Multi)", "अध्याय (एक / अनेक)"))}</span>
          ${chCountBadge}
        </span>
        <span class="qr-picker-val-row">
          <span class="picker-trigger-text">${esc(opts.scopeLabel)}</span>
          <span class="picker-trigger-caret">▾</span>
        </span>
      </button>
    </div>
  `;
  }
  function renderRevisionModeStripHtml(opts) {
    const { qrMode, dueTodayCount, weakTopicCount = 0, mistakeCount, tabAttr, t } = opts;
    return `
    <div class="rev-mode-strip" role="tablist">
      ${REVISION_MODE_DEFS.map((m) => {
      const active = qrMode === m.id ? "active" : "";
      const duePulse = m.id === "due_today" && dueTodayCount > 0 ? "due-pulse" : "";
      let suffix = "";
      if (m.id === "due_today" && dueTodayCount > 0) suffix = ` (${dueTodayCount})`;
      else if (m.id === "weak_topics" && weakTopicCount > 0) suffix = ` (${weakTopicCount})`;
      else if (m.id === "mistakes" && mistakeCount > 0) suffix = ` (${mistakeCount})`;
      return `<button type="button" class="rev-mode-btn ${active} ${duePulse}" role="tab" aria-selected="${qrMode === m.id ? "true" : "false"}" ${tabAttr}="${m.id}"><span>${m.icon}</span><span>${t(m.en, m.hi)}${suffix}</span></button>`;
    }).join("")}
    </div>
  `;
  }
  function renderFlashcardFilterBarHtml(opts) {
    const { subjectId, bioDefsOnly, searchQuery, activeFilter, t } = opts;
    const bioDeckBar = subjectId === "biology" ? `
        <div class="bio-fc-deck-bar" role="tablist" aria-label="${t("Biology Flashcard Deck", "जीव विज्ञान फ्लैशकार्ड डेक")}">
          <button type="button" class="bio-fc-seg ${!bioDefsOnly ? "active" : ""}" data-rev-action="fc-deck" data-qr-deck-mode="all">🃏 ${t("All Cards", "सभी कार्ड")}</button>
          <button type="button" class="bio-fc-seg ${bioDefsOnly ? "active" : ""}" data-rev-action="fc-deck" data-qr-deck-mode="bio_defs">🧬 ${t("Bio NCERT Terms", "NCERT परिभाषाएँ")}</button>
        </div>
      ` : "";
    const filters = [
      { id: "all", en: "All", hi: "सभी" },
      { id: "unseen", en: "New", hi: "नए" },
      { id: "revise", en: "Revise", hi: "दोहराएं" },
      { id: "known", en: "Known", hi: "याद" }
    ];
    return `
    ${bioDeckBar}
    <div class="bio-fc-filter-row">
      <div class="bio-fc-search-row">
        <input type="search" class="bio-fc-search" id="inputQrFcSearch" value="${escAttr(searchQuery)}" placeholder="${t("Search term or definition…", "परिभाषा या शब्द खोजें…")}" />
        <button type="button" class="btn btn-sm bio-fc-shuffle-btn" id="btnQrFcShuffle" data-rev-action="fc-shuffle" title="${t("Shuffle Unseen Cards", "कार्ड शफल करें")}" aria-label="${t("Shuffle", "शफल")}">🔀</button>
      </div>
      <div class="bio-fc-filter-pills" role="group" aria-label="${t("Card filter", "कार्ड फ़िल्टर")}">
        ${filters.map(
      (f) => `<button type="button" class="bio-fc-pill ${activeFilter === f.id ? "active" : ""}" data-rev-action="fc-filter" data-qr-fc-filter="${f.id}">${t(f.en, f.hi)}</button>`
    ).join("")}
      </div>
    </div>
  `;
  }
  function renderFlashcardAntiRepeatBarHtml(opts) {
    const { unseenCount, totalCount, masteredPct, t } = opts;
    return `
    <div class="anti-rep-bar">
      <span><span class="qr-anti-icon">🛡️</span>${t("Smart Anti-Repeat:", "स्मार्ट एंटी-रिपीट:")} <strong>${unseenCount}/${totalCount}</strong> ${t("fresh cards ahead", "नए कार्ड बाकी")}</span>
      ${unseenCount < totalCount ? `<button type="button" class="btn btn-sm" id="btnQrResetSeen" data-rev-action="fc-reset-seen" style="padding:2px 8px;min-height:24px;font-size:10.5px;">↺ ${t("Reset Cycle", "रीसेट")}</button>` : ""}
    </div>
    <div class="bio-fc-progress-track" title="${masteredPct}% ${t("Mastered", "याद")}"><div class="bio-fc-progress-fill" style="width:${masteredPct}%;"></div></div>
  `;
  }
  function renderCardPrevNextBarHtml(opts) {
    const { prevAttr, nextAttr, flipAttr, flipLabel, resetAttr, resetId, t } = opts;
    return `
    <div class="fc-actions" style="margin-top:8px;">
      ${flipAttr ? `<button type="button" class="btn btn-sm" ${flipAttr}>↻ ${flipLabel || t("Flip Card", "पलटें")}</button>` : ""}
      <button type="button" class="btn btn-sm" ${prevAttr} title="${t("Previous (←)", "पिछला")}">◀ ${t("Prev", "पिछला")}</button>
      ${resetAttr ? `<button type="button" class="btn btn-sm" ${resetId ? `id="${escAttr(resetId)}"` : ""} ${resetAttr}>↻ ${t("Reset", "रीसेट")}</button>` : ""}
      <button type="button" class="btn btn-sm" ${nextAttr} title="${t("Next (→)", "अगला")}">${t("Next", "अगला")} ▶</button>
    </div>
  `;
  }
  function renderAutoPlayControlsHtml(opts) {
    const { running, audioOn, showAudioBtn, audioActionAttr, audioBtnId, speedMs, t } = opts;
    return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="-1" aria-label="${t("Previous", "पिछला")}">◀</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnAutoPlayToggle" data-rev-action="autoplay-toggle">${running ? `⏸ ${t("Pause", "रोकें")}` : `▶ ${t("Auto-Play", "ऑटो-प्ले")}`}</button>
        <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="1" aria-label="${t("Next", "अगला")}">▶</button>
        ${showAudioBtn ? `<button type="button" class="btn btn-sm ${audioOn ? "btn-ok btn-primary" : ""}" id="${escAttr(audioBtnId)}" data-rev-action="${escAttr(audioActionAttr)}" title="${t("Read Aloud Audio", "बोलकर सुनाएं")}">${audioOn ? `🔊 ${t("Audio On", "ऑडियो चालू")}` : `🔇 ${t("Read Aloud", "सुनें")}`}</button>` : ""}
      </div>
      <div class="seg-group" style="max-width:170px;">
        <button type="button" class="seg-btn ${speedMs === 2500 ? "active" : ""}" data-rev-action="autoplay-speed" data-autoplay-speed="2500">2.5s</button>
        <button type="button" class="seg-btn ${speedMs === 4e3 ? "active" : ""}" data-rev-action="autoplay-speed" data-autoplay-speed="4000">4s</button>
        <button type="button" class="seg-btn ${speedMs === 6e3 ? "active" : ""}" data-rev-action="autoplay-speed" data-autoplay-speed="6000">6s</button>
      </div>
    </div>
  `;
  }
  function attachSwipeableFlashcardShared(shellEl, onTapFlip, onSwipeLeft, onSwipeRight, dismissDelayMs = 185) {
    if (!shellEl) return;
    const stampRight = shellEl.querySelector(".stamp-right");
    const stampLeft = shellEl.querySelector(".stamp-left");
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let dx = 0;
    let dy = 0;
    let draggingHorizontal = false;
    let lockedVertical = false;
    let dismissed = false;
    const resetTransform = () => {
      shellEl.classList.remove("is-dragging");
      shellEl.style.transform = "";
      if (stampRight) stampRight.style.opacity = "0";
      if (stampLeft) stampLeft.style.opacity = "0";
    };
    shellEl.addEventListener("pointerdown", (ev) => {
      if (dismissed || ev.button > 0) return;
      pointerId = ev.pointerId;
      startX = ev.clientX;
      startY = ev.clientY;
      startTime = Date.now();
      dx = 0;
      dy = 0;
      draggingHorizontal = false;
      lockedVertical = false;
    });
    shellEl.addEventListener("pointermove", (ev) => {
      if (pointerId !== ev.pointerId || dismissed) return;
      dx = ev.clientX - startX;
      dy = ev.clientY - startY;
      if (!draggingHorizontal && !lockedVertical) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          draggingHorizontal = true;
          shellEl.classList.add("is-dragging");
          try {
            shellEl.setPointerCapture(ev.pointerId);
          } catch {
          }
        } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
          lockedVertical = true;
          return;
        }
      }
      if (!draggingHorizontal) return;
      const rot = Math.max(-14, Math.min(14, dx * 0.065));
      shellEl.style.transform = `translate3d(${dx}px, ${dy * 0.14}px, 0) rotate(${rot}deg)`;
      const strength = Math.min(1, Math.abs(dx) / 92);
      if (dx > 12) {
        if (stampRight) stampRight.style.opacity = String(strength);
        if (stampLeft) stampLeft.style.opacity = "0";
      } else if (dx < -12) {
        if (stampLeft) stampLeft.style.opacity = String(strength);
        if (stampRight) stampRight.style.opacity = "0";
      } else {
        if (stampRight) stampRight.style.opacity = "0";
        if (stampLeft) stampLeft.style.opacity = "0";
      }
    });
    const finishGesture = (ev, cancelled) => {
      if (pointerId !== ev.pointerId || dismissed) return;
      pointerId = null;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = Math.abs(dx) / elapsed;
      if (!cancelled && draggingHorizontal && (Math.abs(dx) >= 76 || Math.abs(dx) >= 42 && velocity >= 0.42)) {
        dismissed = true;
        shellEl.dataset.justHandledAt = String(Date.now());
        shellEl.classList.remove("is-dragging");
        const goRight = dx > 0;
        shellEl.classList.add(goRight ? "fly-right" : "fly-left");
        window.setTimeout(() => {
          if (goRight) onSwipeRight();
          else onSwipeLeft();
        }, dismissDelayMs);
        return;
      }
      const wasTap = !cancelled && !draggingHorizontal && !lockedVertical && Math.abs(dx) < 16 && Math.abs(dy) < 16;
      resetTransform();
      if (wasTap) {
        shellEl.dataset.justHandledAt = String(Date.now());
        onTapFlip();
      }
    };
    shellEl.addEventListener("pointerup", (ev) => finishGesture(ev, false));
    shellEl.addEventListener("pointercancel", (ev) => finishGesture(ev, true));
  }
  function bindImeSafeSearchInput(inputEl, onQueryChange) {
    if (!inputEl) return;
    let composing = false;
    inputEl.addEventListener("compositionstart", () => {
      composing = true;
    });
    inputEl.addEventListener("compositionend", () => {
      composing = false;
      onQueryChange(inputEl.value);
    });
    inputEl.addEventListener("input", (ev) => {
      const ie = ev;
      if (composing || ie.isComposing) return;
      onQueryChange(inputEl.value);
    });
  }
  const HORIZONTAL_RAIL_SELECTORS = [
    ".rev-mode-strip",
    ".qr-ch-chips-bar",
    ".diagram-picker-strip",
    ".topic-pills-rail",
    ".bs-sub-strip"
  ];
  function captureHorizontalScrolls(root = document) {
    const out = [];
    for (const selector of HORIZONTAL_RAIL_SELECTORS) {
      const el = root.querySelector(selector);
      if (el && el.scrollLeft > 0) {
        out.push({ selector, scrollLeft: el.scrollLeft });
      }
    }
    return out;
  }
  function restoreHorizontalScrolls(saved, root = document) {
    for (const item of saved) {
      const el = root.querySelector(item.selector);
      if (el) el.scrollLeft = item.scrollLeft;
    }
  }
  function renderExamKpiGridHtml(cards, variant = "history") {
    const gridCls = variant === "history" ? "th-kpi-grid" : variant === "cbt-portal" ? "cbt-kpi-grid" : "kpi-grid cbt-analytics-kpis";
    const cardCls = variant === "history" ? "th-kpi-card" : variant === "cbt-portal" ? "cbt-kpi-box" : "kpi-card";
    const lblCls = variant === "history" ? "th-kpi-label" : variant === "cbt-portal" ? "cbt-kpi-lbl" : "kpi-label";
    const valCls = variant === "history" ? "th-kpi-val" : variant === "cbt-portal" ? "cbt-kpi-val" : "kpi-val";
    return `<div class="${gridCls}">${cards.map(
      (c) => `<div class="${cardCls}"><div class="${lblCls}">${esc(c.label)}</div><div class="${valCls}"${c.valueStyle ? ` style="${escAttr(c.valueStyle)}"` : ""}>${esc(c.value)}</div></div>`
    ).join("")}</div>`;
  }
  function renderQuestionStatusBadgeHtml(status, opts) {
    const statusCls = status === "correct" ? "st-ok" : status === "wrong" ? "st-bad" : "st-skip";
    const extraHtml = opts.isExtraIgnored ? ` <span class="omr-tag-extra">⚠ ${esc(opts.ignoredLabel || "Extra · Ignored")}</span>` : "";
    return `<span class="cbt-review-status ${statusCls}">${esc(opts.label)}</span>${extraHtml}`;
  }
  function renderCbtPaletteLegendHtml(counts, labels, variant = "main") {
    const wrapCls = variant === "portal" ? "cbt-palette-legend" : "cbt-legend-grid";
    const wideCls = variant === "main" ? " cbt-legend-wide" : "";
    return `
    <div class="${wrapCls}" aria-label="Status Legend">
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-answered">✓</span><span>${esc(labels.answered)} (${counts.answered})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-answered">!</span><span>${esc(labels.notAnswered)} (${counts.notAnswered})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-visited">·</span><span>${esc(labels.notVisited)} (${counts.notVisited})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-marked">★</span><span>${esc(labels.marked)} (${counts.marked})</span></div>
      <div class="cbt-legend-item${wideCls}"><span class="cbt-legend-dot st-answered-marked">${variant === "main" ? '★<i class="cbt-mini-check">✓</i>' : "✓"}</span><span>${esc(labels.answeredMarked)} (${counts.answeredMarked})</span></div>
    </div>
  `;
  }
  function renderCbtSubmitSummaryTableHtml(rows, headers) {
    return `
    <table class="cbt-summary-table">
      <thead>
        <tr>
          <th>${esc(headers.section)}</th>
          <th>${esc(headers.answered)}</th>
          <th>${esc(headers.unanswered)}</th>
          <th>${esc(headers.marked)}</th>
          <th>${esc(headers.notVisited)}</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(
      (r2) => `
          <tr>
            <td><strong>${esc(r2.label)}</strong><div class="cbt-sum-cap">${esc(r2.capText)}</div></td>
            <td class="cbt-sum-green">${r2.answered}</td>
            <td class="cbt-sum-red">${r2.unanswered}</td>
            <td class="cbt-sum-purple">${r2.marked}</td>
            <td class="cbt-sum-grey">${r2.notVisited}</td>
          </tr>`
    ).join("")}
      </tbody>
    </table>
  `;
  }
  function renderHistoryAttemptCardHtml(p) {
    const idEsc = esc(p.id);
    const pfx = p.attrPrefix;
    return `
    <article class="th-attempt-card">
      <div class="th-attempt-top">
        <div class="th-attempt-info">
          <div class="th-attempt-title">${esc(p.title)}</div>
          <div class="th-attempt-meta">
            <span>${esc(p.subjectHindi)}</span>
            ${p.modeLabel ? `<span aria-hidden="true">·</span><span>${esc(p.modeLabel)}</span>` : ""}
            <span aria-hidden="true">·</span>
            <span>${esc(p.timestampText)}</span>
            <span aria-hidden="true">·</span>
            <span>⏱ ${esc(p.durationText)}</span>
          </div>
        </div>
        <div class="th-score-chip ${escAttr(p.tierClass)}">
          <span class="th-score-val">${p.percentage}%</span>
          <span class="th-score-lbl">${esc(p.scoreText)} · ${esc(p.tierLabel)}</span>
        </div>
      </div>

      <div class="th-attempt-stats">
        <span class="th-stat-ok">✓ ${p.correctCount} ${esc(p.correctLabel)}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-stat-bad">✗ ${p.wrongCount} ${esc(p.wrongLabel)}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-stat-skip">○ ${p.leftCount} ${esc(p.leftLabel)}${esc(p.poolNote || "")}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-integrity-inline ${escAttr(p.integrityClass)}">${esc(p.integrityText)}</span>
      </div>

      <div class="th-attempt-actions">
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-review="${idEsc}">🔍 ${esc(p.reviewLabel)}</button>
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-retry="${idEsc}">🔁 ${esc(p.retryLabel)}</button>
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-pdf="${idEsc}">📥 ${esc(p.exportPdfLabel)}</button>
      </div>
    </article>
  `;
  }
  const q$1 = (qEn, qHi, options, answer, subject, explainEn, explainHi) => ({ qEn, qHi, options, answer, subject, explainEn, explainHi });
