  async function buildTeamPool(config, fallbackLoader) {
    const pool = [];
    const { countMode } = parseTeamCountMode(config.countMode, config.exam);
    const tok = parseTeamSubjectToken(config.subjectId);
    if (config.exam === "NEET" || config.exam === "JEE") {
      const exam = config.exam;
      const data = await loadAbhyasChapterData(exam);
      const fullSpec = exam === "NEET" ? { Physics: 45, Chemistry: 45, Biology: 90 } : { Physics: 25, Chemistry: 25, Mathematics: 25 };
      const baseSubject = String(config.subject || "").split(" · ")[0].trim();
      const subjects = baseSubject === "ALL" ? Object.keys(fullSpec) : [baseSubject];
      const totalWanted = countMode === "full" ? Object.values(fullSpec).reduce((a, b) => a + b, 0) : config.count;
      const hasNjScope = tok.nj11Set.size > 0 || tok.nj12Set.size > 0;
      for (const subject of subjects) {
        const ratio = fullSpec[subject] ? fullSpec[subject] / Object.values(fullSpec).reduce((a, b) => a + b, 0) : 1 / subjects.length;
        const want = baseSubject === "ALL" && countMode !== "full" ? Math.max(1, Math.round(totalWanted * ratio)) : countMode === "full" ? fullSpec[subject] || totalWanted : totalWanted;
        let chapters = (data.get(subject) || []).filter((c) => c.status === "current");
        if (chapters.length === 0 && typeof fallbackLoader === "function") {
          const entry = ABHYAS_SUBJECT_BANKS[exam]?.find((e) => e.subject === subject);
          if (entry) {
            for (const b of entry.banks) {
              const fb = await fallbackLoader(b.indexId, []);
              if (fb && fb.length) {
                chapters.push({
                  subjectId: b.indexId,
                  chapterId: 0,
                  classLabel: b.indexId.includes("cb11") ? "Class 11" : "Class 12",
                  titleEn: subject,
                  status: "current",
                  questions: fb
                });
              }
            }
          }
        }
        const flat = [];
        for (const ch of chapters) {
          if (hasNjScope && baseSubject !== "ALL") {
            const is11 = String(ch.subjectId || "").includes("cb11");
            const allowedSet = is11 ? tok.nj11Set : tok.nj12Set;
            if (!allowedSet.has(Number(ch.chapterId || 0))) continue;
          }
          for (const raw of ch.questions) {
            if (config.level !== "all" && teamLevelOfBankItem(raw) !== config.level) continue;
            flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${ch.titleEn}`, raw });
          }
        }
        if (flat.length === 0 && config.level !== "all") {
          for (const ch of chapters) {
            if (hasNjScope && baseSubject !== "ALL") {
              const is11 = String(ch.subjectId || "").includes("cb11");
              const allowedSet = is11 ? tok.nj11Set : tok.nj12Set;
              if (!allowedSet.has(Number(ch.chapterId || 0))) continue;
            }
            for (const raw of ch.questions) {
              flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${ch.titleEn}`, raw });
            }
          }
        }
        const rng2 = teamMulberry32(config.seed + teamHash(subject));
        const seeded2 = prioritizeByQualityTier(
          flat,
          (item) => item.raw.qualityTier,
          (bucket) => teamSeededShuffle(bucket, rng2)
        );
        pool.push(...seeded2.slice(0, want));
      }
      return pool;
    }
    const baseSubjectId = tok.baseSubjectId || config.subjectId || "";
    if (!baseSubjectId) return pool;
    const chFilterSet = Array.isArray(config.chapterIds) && config.chapterIds.length ? new Set(config.chapterIds.map(Number)) : tok.chapterSet;
    let mcqs = [];
    try {
      const bank = await fetchEdgeJsonPortalSafe(`practice_bank/${baseSubjectId}.json`);
      if (bank && Array.isArray(bank.mcqs)) {
        mcqs = bank.mcqs;
      }
    } catch {
      mcqs = [];
    }
    if (mcqs.length === 0 && typeof fallbackLoader === "function") {
      try {
        const fb = await fallbackLoader(baseSubjectId, Array.from(chFilterSet));
        if (Array.isArray(fb)) mcqs = fb;
      } catch {
      }
    }
    const chScoped = chFilterSet.size > 0 ? mcqs.filter((raw) => chFilterSet.has(Number(raw.chapterId || 0))) : mcqs;
    const working = chScoped.length > 0 ? chScoped : mcqs;
    let filtered = working.filter((raw) => config.level === "all" || teamLevelOfBankItem(raw) === config.level);
    if (filtered.length === 0 && config.level !== "all") filtered = working;
    const rng = teamMulberry32(config.seed);
    const seeded = prioritizeByQualityTier(
      filtered,
      (raw) => raw.qualityTier,
      (bucket) => teamSeededShuffle(bucket, rng)
    );
    for (const raw of seeded.slice(0, config.count)) {
      pool.push({
        subject: String(config.subject || baseSubjectId).split(" · ")[0].trim(),
        subjectId: baseSubjectId,
        chapterId: Number(raw.chapterId || 0),
        chapterLabel: String(raw.chapterTitleEn || raw.chapterTitle || (raw.chapterId ? `Ch ${raw.chapterId}` : "")),
        raw
      });
    }
    return pool;
  }
  function initTeamTestHub(doc, callbacks) {
    doc.querySelectorAll("[data-team-wrap]").forEach((wrap) => {
      if (wrap.dataset.teamBound) return;
      wrap.dataset.teamBound = "1";
      const isEn = wrap.dataset.lang === "en";
      const transport = callbacks.teamTransport;
      const examSel = wrap.querySelector("[data-team-exam]");
      const classSel = wrap.querySelector("[data-team-class]");
      const subjectSel = wrap.querySelector("[data-team-subject]");
      const levelSel = wrap.querySelector("[data-team-level]");
      const countSel = wrap.querySelector("[data-team-count]");
      const sizeSel = wrap.querySelector("[data-team-size]");
      const statusEl = wrap.querySelector("[data-team-status]");
      const mockAreaEl = wrap.querySelector("[data-team-mock-area]");
      const questionEl = wrap.querySelector("[data-team-question]");
      const paletteEl = wrap.querySelector("[data-team-palette]");
      const timerEl = wrap.querySelector("[data-team-timer]");
      const progressEl = wrap.querySelector("[data-team-progress]");
      const resultEl = wrap.querySelector("[data-team-result]");
      const offlineBoxEl = wrap.querySelector("[data-team-offline-box]");
      const offlineResultsEl = wrap.querySelector("[data-team-offline-results]");
      if (!examSel || !classSel || !subjectSel || !levelSel || !countSel || !sizeSel || !statusEl || !mockAreaEl || !questionEl || !paletteEl || !timerEl || !progressEl || !resultEl) return;
      const deviceUid = () => {
        try {
          let id = localStorage.getItem("abhyasos_team_uid") || "";
          if (!id) {
            id = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
            localStorage.setItem("abhyasos_team_uid", id);
          }
          return id;
        } catch {
          return `u-${Math.floor(Math.random() * 1e9)}`;
        }
      };
      const myUid = () => transport?.userId?.() || deviceUid();
      const myName = () => transport?.userName?.() || "Student";
      const myClassDigits = () => String(transport?.userClass?.() || "").replace(/[^0-9]/g, "");
      const populateSubjects = () => {
        const scoped = callbacks.getTeamTestSubjectScope?.(examSel.value, classSel.value);
        const opts = scoped && scoped.length ? scoped : teamSubjectOptions(examSel.value, classSel.value);
        const prev = subjectSel.value;
        subjectSel.innerHTML = opts.map((o) => `<option value="${escAttr(o.value)}" ${o.value === prev ? "selected" : ""}>${esc(o.label)}</option>`).join("");
        if (!opts.some((o) => o.value === subjectSel.value)) subjectSel.value = opts[0]?.value || "";
      };
      populateSubjects();
      examSel.addEventListener("change", populateSubjects);
      classSel.addEventListener("change", populateSubjects);
      let ctx = null;
      let pool = [];
      let currentIdx = 0;
      const answers = /* @__PURE__ */ new Map();
      const qTimes = /* @__PURE__ */ new Map();
      let qShownAt = 0;
      let remainingSec = 0;
      let timerId;
      let pollId;
      let mockStarted = false;
      let submitted = false;
      const stopTimers = () => {
        if (timerId !== void 0) {
          window.clearInterval(timerId);
          timerId = void 0;
        }
        if (pollId !== void 0) {
          window.clearInterval(pollId);
          pollId = void 0;
        }
      };
      const setStatus = (html) => {
        statusEl.innerHTML = html;
      };
      const memberLine = (members) => Object.entries(members || {}).map(([uid, m]) => {
        const res = m.result;
        return `<div style="font-size:12.5px;padding:3px 0;border-bottom:1px solid #e2e8f0">👤 <strong>${esc(m.name || uid)}</strong>${m.classLevel ? ` · Class ${esc(m.classLevel)}` : ""}${res ? ` · <strong>${res.score}/${res.total * 4}</strong> (${res.correct}✓ ${res.wrong}✗)` : ` · ${isEn ? "waiting" : "इंतज़ार में"}`}</div>`;
      }).join("");
      const renderPalette = () => {
        paletteEl.innerHTML = renderMockPaletteButtons(pool.length, currentIdx, answers, "data-team-pal");
        progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? "Answered" : "उत्तर दिए"}: ${answers.size}`;
      };
      const renderCurrent = () => {
        const item = pool[currentIdx];
        if (!item) return;
        const comp = bankItemToCompetitivePyq(
          ctx?.config.exam === "NEET" ? "NEET" : "JEE",
          item.subject,
          item.chapterLabel,
          item.raw,
          isEn
        );
        questionEl.innerHTML = competitiveQuestionHtml(comp, isEn, currentIdx);
        const chosen = answers.get(currentIdx);
        if (chosen !== void 0) {
          questionEl.querySelectorAll("[data-ep-opt]")[chosen]?.classList.add("ep-chosen");
        }
        qShownAt = Date.now();
        renderPalette();
      };
      const submitTeamMock = async (auto = false) => {
        if (submitted || !ctx) return;
        submitted = true;
        stopTimers();
        let correct = 0;
        let wrong = 0;
        const mistakes = [];
        const batchId = `team-${ctx.code}-${Date.now()}`;
        const batchAttempts = [];
        pool.forEach((item, idx) => {
          const chosen = answers.get(idx);
          const isCorrect = chosen !== void 0 && chosen === Number(item.raw.correctIndex || 0);
          if (chosen !== void 0 && isCorrect) correct += 1;
          else if (chosen !== void 0) {
            wrong += 1;
            mistakes.push(bankItemToMistake(item.subjectId, item.chapterId, item.raw));
          }
          batchAttempts.push({
            id: `${batchId}-${idx}`,
            ts: Date.now(),
            scope: ctx?.config.exam === "NEET" ? "NEET" : ctx?.config.exam === "JEE" ? "JEE" : "board",
            source: "mock",
            subject: item.subject,
            subjectId: item.subjectId,
            chapterId: item.chapterId,
            chapterTitle: item.chapterLabel,
            correct: isCorrect,
            attempted: chosen !== void 0,
            timeSec: qTimes.get(idx),
            topic: item.raw.topicCode || item.raw.topicId || "",
            batchId,
            batchPct: 0
          });
        });
        const score = correct * 4 - wrong;
        const totalQ = pool.length;
        const batchPct = totalQ > 0 ? Math.max(0, Math.round(score / (totalQ * 4) * 100)) : 0;
        for (const ba of batchAttempts) ba.batchPct = batchPct;
        recordAttempts(batchAttempts);
        if (mistakes.length) callbacks.onQuestionMistakes?.(mistakes);
        const myResult = {
          name: myName(),
          score,
          correct,
          wrong,
          skipped: totalQ - correct - wrong,
          total: totalQ,
          timeSec: Math.max(0, ctx.config.durationSec - remainingSec)
        };
        if (ctx.mode === "online" && transport) {
          try {
            await transport.submitResult(ctx.code, myUid(), myResult);
          } catch {
          }
        }
        const resultCode = encodeTeamResultCode({
          n: myResult.name,
          s: score,
          c: correct,
          w: wrong,
          t: totalQ,
          tm: myResult.timeSec
        });
        resultEl.style.display = "";
        resultEl.innerHTML = `<div style="font-weight:900;font-size:15px;color:#5b21b6">${isEn ? "Team Mock Result" : "Team Mock Result"}${auto ? ` (${isEn ? "time over — auto submitted" : "समय समाप्त — auto submit"})` : ""}</div>
        <div style="font-size:13.5px;margin:4px 0"><strong>${score} / ${totalQ * 4}</strong> · ${isEn ? "Correct" : "सही"}: ${correct} · ${isEn ? "Wrong" : "गलत"}: ${wrong} · ${isEn ? "Skipped" : "छोड़े"}: ${myResult.skipped}</div>
        <div style="font-size:12px;color:#475569">${isEn ? "Your result code (share it so your host/teammates can add your score):" : "आपका result code (host/दोस्तों को भेजें ताकि वे आपका score जोड़ सकें):"}</div>
        <textarea readonly data-team-resultcode style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:11px;margin-top:4px" rows="2">${esc(resultCode)}</textarea>
        <button type="button" class="ep-openbtn" data-team-copy-result style="background:#fff;color:#0f172a">${isEn ? "Copy result code" : "Result code copy करें"}</button>
        <div data-team-online-results style="font-size:12.5px;color:#334155;margin-top:8px"></div>`;
        if (offlineBoxEl) offlineBoxEl.style.display = "";
        progressEl.textContent = `${isEn ? "Submitted" : "Submit हो गया"} · ${score}/${totalQ * 4}`;
      };
      const startMockLocal = (durationSec) => {
        if (mockStarted || !ctx) return;
        mockStarted = true;
        submitted = false;
        answers.clear();
        qTimes.clear();
        currentIdx = 0;
        remainingSec = Math.max(10, Math.floor(durationSec));
        mockAreaEl.style.display = "";
        resultEl.style.display = "none";
        renderCurrent();
        if (timerId !== void 0) window.clearInterval(timerId);
        timerId = window.setInterval(() => {
          if (!wrap.isConnected) {
            window.clearInterval(timerId);
            timerId = void 0;
            return;
          }
          remainingSec -= 1;
          timerEl.textContent = formatMockClock(Math.max(0, remainingSec));
          if (remainingSec <= 0) void submitTeamMock(true);
        }, 1e3);
        timerEl.textContent = formatMockClock(remainingSec);
      };
      const renderLobby = (room, longCode) => {
        const members = room.members || {};
        const isHost = ctx?.isHost;
        setStatus(`
        <div style="background:#fff;border:1.5px dashed #7c3aed;border-radius:12px;padding:10px">
          <div style="font-size:12px;font-weight:800;color:#5b21b6">${ctx?.mode === "online" ? isEn ? "LIVE ROOM CODE (share this)" : "LIVE ROOM CODE (यह भेजें)" : isEn ? "OFFLINE CODE (share this text)" : "OFFLINE CODE (यह text भेजें)"}</div>
          <div style="font-size:22px;font-weight:900;letter-spacing:.08em;margin:4px 0">${esc(ctx?.mode === "online" ? room.code : longCode)}</div>
          <div style="font-size:12px;color:#64748b">${esc(room.exam)} · Class ${esc(room.classLevel)} · ${esc(room.subject)} · ${room.count}Q · ${Math.round(room.durationSec / 60)} min · ${Object.keys(members).length}/${room.maxMembers} ${isEn ? "joined" : "शामिल"}</div>
          <div style="margin-top:6px">${memberLine(members)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? "▶ Start for everyone" : "▶ सबके लिए शुरू करें"}</button>` : `<button type="button" class="ep-openbtn" data-team-local-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? "▶ Start on my phone" : "▶ अपने फोन पर शुरू करें"}</button>`}
            <button type="button" class="ep-openbtn" data-team-copy-code style="background:#fff;color:#0f172a">${isEn ? "Copy code" : "Code copy करें"}</button>
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-end style="background:#fff;color:#dc2626;border-color:#dc2626">${isEn ? "End room" : "Room बंद करें"}</button>` : ""}
          </div>
          <textarea readonly data-team-codebox style="width:100%;border:1px dashed #cbd5e1;border-radius:8px;padding:6px;font-size:10.5px;margin-top:8px" rows="2">${esc(longCode)}</textarea>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px">${isEn ? "Tip: with internet your friend joins with the short code above; without internet, send the long code text." : "Tip: net हो तो दोस्त ऊपर वाले short code से join करेगा; net न हो तो लंबा code text भेजें।"}</div>
        </div>`);
        if (offlineBoxEl) offlineBoxEl.style.display = "";
      };
      const startPolling = () => {
        if (pollId !== void 0 || !ctx || ctx.mode !== "online" || !transport) return;
        pollId = window.setInterval(() => {
          if (!wrap.isConnected) {
            window.clearInterval(pollId);
            pollId = void 0;
            return;
          }
          void (async () => {
            if (!ctx || ctx.mode !== "online") return;
            const room = await transport.fetchRoom(ctx.code).catch(() => null);
            if (!room) return;
            ctx = { ...ctx, config: room };
            const longCode = encodeTeamCode(room);
            renderLobby(room, longCode);
            if (room.status === "live" && room.startAt && !mockStarted) {
              const remaining = room.durationSec - Math.floor((Date.now() - room.startAt) / 1e3);
              if (remaining > 0) {
                void (async () => {
                  pool = await buildTeamPool(room);
                  if (pool.length) startMockLocal(remaining);
                })();
              }
            }
            if (room.status === "finished") {
              const resEl = wrap.querySelector("[data-team-online-results]");
              const entries = Object.values(room.members || {}).filter((m) => m.result);
              if (resEl) {
                const teamTotal = entries.reduce((a, m) => a + (m.result ? m.result.score : 0), 0);
                resEl.innerHTML = `<strong>${esc(isEn ? "Team total" : "Team total")}: ${teamTotal}</strong><br>` + entries.map((m) => `${esc(m.name)}: ${m.result ? m.result.score : 0}`).join(" · ");
              }
            }
          })();
        }, 3e3);
      };
      wrap.addEventListener("click", (ev) => {
        const target = ev.target;
        const copyBtn = target.closest("[data-team-copy-code], [data-team-copy-result]");
        if (copyBtn) {
          const text = copyBtn.hasAttribute("data-team-copy-result") ? wrap.querySelector("[data-team-resultcode]")?.value || "" : wrap.querySelector("[data-team-codebox]")?.value || "";
          try {
            void navigator.clipboard?.writeText(text);
          } catch {
          }
          const ta = wrap.querySelector("[data-team-codebox]");
          if (ta) {
            ta.focus();
            ta.select();
          }
          return;
        }
        const hostStart = target.closest("[data-team-host-start]");
        if (hostStart && ctx && transport) {
          void (async () => {
            const ok = await transport.updateRoom(ctx.code, { status: "live", startAt: Date.now() + 3e3 });
            if (!ok) setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "Could not start online (net/server issue). Share the offline code instead." : "Online शुरू नहीं हुआ (net/server समस्या)। Offline code भेजें।"}</div>`);
          })();
          return;
        }
        const localStart = target.closest("[data-team-local-start]");
        if (localStart && ctx) {
          void (async () => {
            pool = await buildTeamPool(ctx.config);
            if (!pool.length) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "No questions found for this test." : "इस test के प्रश्न नहीं मिले।"}</div>`);
              return;
            }
            startMockLocal(ctx.config.durationSec);
          })();
          return;
        }
        const hostEnd = target.closest("[data-team-host-end]");
        if (hostEnd && ctx && transport && ctx.mode === "online") {
          stopTimers();
          void transport.updateRoom(ctx.code, { status: "finished" });
          return;
        }
        const submitBtn = target.closest("[data-team-submit]");
        if (submitBtn) {
          void submitTeamMock(false);
          return;
        }
        const nextBtn = target.closest("[data-team-next]");
        if (nextBtn) {
          if (currentIdx < pool.length - 1) {
            currentIdx += 1;
            renderCurrent();
          }
          return;
        }
        const prevBtn = target.closest("[data-team-prev]");
        if (prevBtn) {
          if (currentIdx > 0) {
            currentIdx -= 1;
            renderCurrent();
          }
          return;
        }
        const palBtn = target.closest("[data-team-pal]");
        if (palBtn) {
          currentIdx = Number(palBtn.dataset.teamPal || 0);
          renderCurrent();
          return;
        }
        const optBtn = target.closest("[data-ep-opt]");
        if (optBtn && mockAreaEl.contains(optBtn) && !submitted) {
          const qEl = optBtn.closest("[data-ep-question]");
          if (!qEl) return;
          const opts = Array.from(qEl.querySelectorAll("[data-ep-opt]"));
          const idx = opts.indexOf(optBtn);
          answers.set(currentIdx, idx);
          qTimes.set(currentIdx, (Date.now() - qShownAt) / 1e3);
          opts.forEach((o) => o.classList.remove("ep-chosen"));
          optBtn.classList.add("ep-chosen");
          qEl.dataset.epSelected = String(idx);
          renderPalette();
          return;
        }
        const addResultBtn = target.closest("[data-team-result-add]");
        if (addResultBtn && ctx) {
          const input = wrap.querySelector("[data-team-result-input]");
          const decoded = decodeTeamResultCode(input?.value || "");
          if (!decoded) {
            if (offlineResultsEl) offlineResultsEl.innerHTML = `<span style="color:#b91c1d">${isEn ? "Invalid result code." : "गलत result code है।"}</span>`;
            return;
          }
          try {
            const key = `teamResults:${ctx.code}`;
            const list = JSON.parse(localStorage.getItem(key) || "[]");
            list.push(decoded);
            localStorage.setItem(key, JSON.stringify(list.slice(-20)));
            const total = list.reduce((a, r2) => a + r2.s, 0);
            if (offlineResultsEl) {
              offlineResultsEl.innerHTML = list.map((r2) => `👤 ${esc(r2.n)}: <strong>${r2.s}</strong>`).join("<br>") + `<br><strong>${isEn ? "Team total" : "Team total"}: ${total}</strong>`;
            }
          } catch {
          }
        }
      });
      const createBtn = wrap.querySelector("[data-team-create]");
      if (createBtn) {
        createBtn.addEventListener("click", () => {
          void (async () => {
            const exam = examSel.value;
            const classLevel = classSel.value;
            const subjectVal = subjectSel.value;
            const countMode = countSel.value;
            const isFull = countMode === "full";
            const count = isFull ? exam === "NEET" ? 180 : exam === "JEE" ? 75 : 30 : Number(countMode || 30);
            const durationSec = isFull && (exam === "NEET" || exam === "JEE") ? 180 * 60 : Math.max(60, count * 60);
            const subjectId = exam === "board" || exam === "competitive" ? subjectVal : void 0;
            const subjectLabel = subjectSel.options[subjectSel.selectedIndex]?.textContent || subjectVal;
            const seed = Math.floor(Math.random() * 4294967295);
            const config = {
              v: 1,
              exam,
              classLevel,
              subject: exam === "board" || exam === "competitive" ? subjectLabel.split("(")[0].trim() : subjectVal,
              subjectId,
              level: levelSel.value,
              count,
              countMode,
              durationSec,
              seed,
              maxMembers: Number(sizeSel.value || 4),
              hostName: myName()
            };
            const code = makeTeamShortCode(exam, classLevel);
            const room = {
              ...config,
              code,
              hostUid: myUid(),
              status: "lobby",
              createdAt: Date.now(),
              expiresAt: Date.now() + 24 * 3600 * 1e3,
              members: { [myUid()]: { name: myName(), classLevel: myClassDigits() || classLevel, joinedAt: Date.now() } }
            };
            let online = false;
            if (transport && navigator.onLine !== false) {
              try {
                online = await Promise.race([
                  transport.createRoom(room),
                  new Promise((resolve) => window.setTimeout(() => resolve(false), 2500))
                ]);
              } catch {
                online = false;
              }
            }
            ctx = { config, code, mode: online ? "online" : "offline", isHost: true };
            const longCode = encodeTeamCode(config);
            renderLobby(room, longCode);
            if (online) startPolling();
          })();
        });
      }
      const joinBtn = wrap.querySelector("[data-team-join]");
      if (joinBtn) {
        joinBtn.addEventListener("click", () => {
          void (async () => {
            const input = wrap.querySelector("[data-team-join-code]");
            const raw = String(input?.value || "").trim();
            if (!raw) return;
            const myCls = myClassDigits();
            const classMismatch = (cfgClass) => {
              const digits = String(cfgClass || "").replace(/[^0-9]/g, "");
              return !!(myCls && digits && digits !== myCls);
            };
            if (raw.toUpperCase().startsWith("T1.")) {
              const cfg = decodeTeamCode(raw);
              if (!cfg) {
                setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "Invalid offline code. Copy it again carefully (full long code)." : "गलत offline code है। पूरा लंबा code ध्यान से copy करें।"}</div>`);
                return;
              }
              if (classMismatch(cfg.classLevel)) {
                setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This test is for Class ${cfg.classLevel}, your profile class is different — joining is blocked.` : `यह test Class ${cfg.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
                return;
              }
              ctx = { config: cfg, code: "offline", mode: "offline", isHost: false };
              const room2 = {
                ...cfg,
                code: "offline",
                members: { [myUid()]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } }
              };
              renderLobby(room2, encodeTeamCode(cfg));
              return;
            }
            const code = raw.toUpperCase().replace(/\s+/g, "");
            if (!transport || navigator.onLine === false) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "This short code needs internet (live room). Turn on net, or ask your host for the long offline code." : "यह short code live room के लिए है — net चालू करें, या host से offline code लें।"}</div>`);
              return;
            }
            const room = await transport.fetchRoom(code).catch(() => null);
            if (!room) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "Room not found. Check the code and try again." : "Room नहीं मिला। Code जाँचकर फिर कोशिश करें।"}</div>`);
              return;
            }
            if (Date.now() > (room.expiresAt || 0)) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "This room code has expired (24h validity)." : "यह room code expire हो गया है (24 घंटे validity)।"}</div>`);
              return;
            }
            if (room.status !== "lobby") {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "This test has already started or finished." : "यह test शुरू हो चुका है या खत्म हो चुका है।"}</div>`);
              return;
            }
            if (classMismatch(room.classLevel)) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This room is for Class ${room.classLevel}, your profile class is different — joining is blocked.` : `यह room Class ${room.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
              return;
            }
            const memberCount = Object.keys(room.members || {}).length;
            const uid = myUid();
            if (!room.members?.[uid] && memberCount >= (room.maxMembers || 4)) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? "Room is full." : "Room भर गया है।"}</div>`);
              return;
            }
            if (!room.members?.[uid]) {
              await transport.updateRoom(code, {
                members: { ...room.members || {}, [uid]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } }
              });
            }
            ctx = { config: room, code, mode: "online", isHost: false };
            renderLobby(room, encodeTeamCode(room));
            startPolling();
          })();
        });
      }
    });
  }
  const DUAL_GROUPS = [
    { subject: "Physics", neet: true, jee: true, ids: ["physicscb11", "physics"] },
    { subject: "Chemistry", neet: true, jee: true, ids: ["chemistrycb11", "chemistry"] },
    { subject: "Biology", neet: true, jee: false, ids: ["biologycb11", "biology"] },
    { subject: "Mathematics", neet: false, jee: true, ids: ["mathematicscb11", "mathematics"] }
  ];
  function renderDualDashboardHtml(props) {
    const { isEn, overallPct, overallDone, overallTotal, subjects, examProgress, dualTargets, attempts, completedKeys, examDates } = props;
    const countdownHtml = (() => {
      const rows = [
        { key: "board", labelEn: "Board Exam", labelHi: "बोर्ड परीक्षा", color: "#2563eb" },
        { key: "neet", labelEn: "NEET (UG)", labelHi: "NEET (UG)", color: "#16a34a" },
        { key: "jee", labelEn: "JEE (Main)", labelHi: "JEE (Main)", color: "#7c3aed" }
      ];
      return `<div style="margin:10px 0">
      <h4 class="ep-h4">${esc(isEn ? "📅 Exam countdowns (set your dates)" : "📅 Exam countdowns (अपनी तारीखें सेट करें)")}</h4>
      ${rows.map((r2) => {
        const val = examDates?.[r2.key] || "";
        const days = daysLeftForDate(val);
        const chip = days === null ? `<span style="font-size:11px;color:#94a3b8">${esc(isEn ? "date not set" : "तारीख सेट नहीं")}</span>` : days < 0 ? `<span style="font-size:11px;font-weight:900;color:#64748b">${esc(isEn ? "date passed" : "तारीख बीत गई")}</span>` : `<span style="font-size:11px;font-weight:900;background:${r2.color};color:#fff;border-radius:12px;padding:2px 8px">${days} ${isEn ? "days left" : "दिन बचे"}</span>`;
        return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:5px 0;border-bottom:1px solid #e2e8f0">
            <strong style="font-size:12.5px;min-width:110px">${esc(isEn ? r2.labelEn : r2.labelHi)}</strong>
            <input type="date" class="ep-select" data-dual-date-input="${r2.key}" value="${escAttr(val)}" aria-label="${escAttr(isEn ? r2.labelEn : r2.labelHi)}">
            ${chip}
          </div>`;
      }).join("")}
    </div>`;
    })();
    const dualTargetsHtml = dualTargets && dualTargets.length ? `<div style="border:1.5px dashed #0f766e;background:#f0fdfa;border-radius:14px;padding:10px;margin:10px 0">
          <div style="font-weight:900;font-size:13px;color:#065f46">🎯 ${isEn ? "Today's Dual Targets" : "आज के Dual Targets"} · ${dualTargets.filter((t) => t.done).length}/${dualTargets.length}</div>
          ${dualTargets.map(
      (t) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:4px 0;border-bottom:1px solid #ccfbf1"><span>${t.done ? "✅" : "○"} <strong>${esc(isEn ? t.labelEn : t.labelHi)}</strong></span><span style="color:#475569">${esc(isEn ? t.detailEn : t.detailHi)}</span></div>`
    ).join("")}
        </div>` : "";
      const bar = (pct) => `<div style="height:9px;background:#e2e8f0;border-radius:20px;overflow:hidden"><div style="height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:linear-gradient(90deg,#0ea5e9,#22c55e)"></div></div>`;
      const examRingsHtml = examProgress && examProgress.length ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">${examProgress.map((e) => {
      const pct = Math.max(0, Math.min(100, e.pct || 0));
      const r2 = 26;
      const circ = 2 * Math.PI * r2;
      return `<div style="text-align:center;flex:1;min-width:100px">
              <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${escAttr(isEn ? e.labelEn : e.labelHi)} ${pct}%">
                <circle cx="32" cy="32" r="${r2}" fill="none" stroke="#e2e8f0" stroke-width="6"></circle>
                <circle cx="32" cy="32" r="${r2}" fill="none" stroke="${escAttr(e.color)}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ - circ * pct / 100}" transform="rotate(-90 32 32)"></circle>
                <text x="32" y="37" text-anchor="middle" font-size="13" font-weight="900" fill="#0f172a">${pct}%</text>
              </svg>
              <div style="font-weight:900;font-size:12.5px;color:#0f172a">${esc(isEn ? e.labelEn : e.labelHi)}</div>
              <div style="font-size:11px;color:#64748b">${pct}%</div>
            </div>`;
    }).join("")}</div>` : "";
    const subjectRows = subjects.map((s) => {
      const tags = [
        `<span style="font-size:10px;font-weight:900;background:#0f172a;color:#fff;border-radius:12px;padding:2px 7px">BOARD</span>`,
        s.neet ? `<span style="font-size:10px;font-weight:900;background:#047857;color:#fff;border-radius:12px;padding:2px 7px">NEET</span>` : "",
        s.jee ? `<span style="font-size:10px;font-weight:900;background:#7c3aed;color:#fff;border-radius:12px;padding:2px 7px">JEE</span>` : ""
      ].join(" ");
      return `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="font-size:13.5px">${esc(s.subject)}</b><span>${tags}</span>
          <span style="font-size:12px;font-weight:800;color:#475569">${s.pct}%</span>
        </div>
        <div style="margin:5px 0">${bar(s.pct)}</div>
      </div>`;
    }).join("");
    return `${EP_STYLE}
<section class="ep-card" data-dual-card aria-label="${isEn ? "Board + NEET/JEE merged dashboard" : "Board + NEET/JEE संयुक्त dashboard"}">
  <span class="ep-badge" style="background:#0f766e;color:#fff">🔀 DUAL · BOARD + NEET/JEE</span>
  <h3 class="ep-title">${isEn ? "Merged Dashboard — Board + NEET/JEE (Appearing Students)" : "संयुक्त Dashboard — बोर्ड + NEET/JEE (Appearing Students)"}</h3>
  <div style="margin:10px 0">
    <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800"><span>${isEn ? "Common NCERT completion (11–12)" : "सामान्य NCERT पूर्णता (11–12)"}</span><span>${Math.max(0, Math.min(100, overallPct))}%</span></div>
    ${bar(overallPct)}
  </div>
  ${examRingsHtml}
  ${dualTargetsHtml}
  ${countdownHtml}
  ${subjectRows}
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
    <button type="button" class="ep-openbtn" data-ep-open-tab="notes">${isEn ? "📚 Open Notes" : "📚 Notes खोलें"}</button>
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision" style="background:#fff;color:#0f172a">${isEn ? "🔁 Quick Revision" : "🔁 Quick Revision"}</button>
    <button type="button" class="ep-openbtn" data-ep-open-tab="tests" style="background:#fff;color:#0f172a">${isEn ? "⏱️ Tests / PYQ" : "⏱️ Tests / PYQ"}</button>
  </div>
</section>`;
  }
  let dualIndexCache = null;
  function loadSubjectsIndexForDual() {
    if (!dualIndexCache) {
      dualIndexCache = (async () => {
        const res = await fetch("./notes_data/subjects_index.json");
        if (!res.ok) throw new Error(`subjects_index ${res.status}`);
        const idx = await res.json();
        const subs = Array.isArray(idx) ? idx : idx.subjects || [];
        return subs.map((s) => ({ i: s.i || s.id || "", e: s.e || "", c: Array.isArray(s.c) ? s.c : [] }));
      })();
    }
    return dualIndexCache;
  }
  function initDualSyllabus(doc, callbacks) {
    doc.querySelectorAll("[data-dual-wrap]").forEach((wrap) => {
      if (wrap.dataset.dualBound) return;
      wrap.dataset.dualBound = "1";
      const isEn = wrap.dataset.lang === "en";
      const syllabusEl = wrap.querySelector("[data-dual-syllabus]");
      const extraSlotEl = wrap.querySelector("[data-dual-extra-slot]");
      if (!syllabusEl || !extraSlotEl) return;
      wrap.addEventListener("click", (ev) => {
        const target = ev.target;
        const notesBtn = target.closest("[data-dual-open-notes]");
        if (notesBtn) {
          const sid = notesBtn.dataset.dualOpenNotes || "";
          const chId = Number(notesBtn.dataset.dualChapterId || 1);
          if (sid && callbacks.onOpenNotes) callbacks.onOpenNotes(sid, chId);
          else if (sid && callbacks.onOpenTab) callbacks.onOpenTab("notes");
          return;
        }
        const revBtn = target.closest("[data-dual-open-revision]");
        if (revBtn) {
          const sid = revBtn.dataset.dualOpenRevision || "";
          if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
          else if (callbacks.onOpenTab) callbacks.onOpenTab("revision");
          return;
        }
        const toggleBtn = target.closest("[data-pyq-toggle]");
        if (toggleBtn) {
          toggleExtraSyllabusBlocks(wrap, toggleBtn, "[data-syllabus-extra]");
        }
      });
      void (async () => {
        try {
          const index = await loadSubjectsIndexForDual();
          const byId = new Map(index.map((s) => [s.i, s]));
          let extraCount = 0;
          const tick = (ok, na) => na ? '<span style="color:#94a3b8">—</span>' : ok ? '<span style="color:#16a34a;font-weight:900">✓</span>' : '<span style="color:#dc2626;font-weight:900">✗</span>';
          const sections = DUAL_GROUPS.map((group) => {
            const rows = [];
            const extraRows = [];
            for (const sid of group.ids) {
              const sub = byId.get(sid);
              if (!sub) continue;
              const classLabel = sid.includes("cb11") ? "Class 11" : "Class 12";
              for (const ch of sub.c) {
                const titleEn = ch.e || `Chapter ${ch.i}`;
                const neetExtra = group.neet && classifySyllabusScope("NEET", group.subject, titleEn) === "extra";
                const jeeExtra = group.jee && classifySyllabusScope("JEE", group.subject, titleEn) === "extra";
                const applicable = [group.neet ? !neetExtra : null, group.jee ? !jeeExtra : null].filter((v) => v !== null);
                const hideRow = applicable.length > 0 && applicable.every((v) => v === false);
                const row = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 8px;border:1px solid #e2e8f0;border-radius:10px;margin:4px 0;background:#fff">
                <span style="font-size:10px;font-weight:900;color:#64748b">${esc(classLabel)}</span>
                <span style="flex:1;min-width:160px;font-size:12.5px;font-weight:700;color:#0f172a">${esc(isEn ? titleEn : ch.h || titleEn)}</span>
                <span title="Board">B ${tick(true, false)}</span>
                <span title="NEET">N ${tick(!neetExtra, !group.neet)}</span>
                <span title="JEE">J ${tick(!jeeExtra, !group.jee)}</span>
                <button type="button" class="ep-openbtn" data-dual-open-notes="${escAttr(sid)}" data-dual-chapter-id="${ch.i}" style="padding:4px 9px;font-size:11.5px">📚 ${isEn ? "Notes" : "Notes"}</button>
                <button type="button" class="ep-openbtn" data-dual-open-revision="${escAttr(sid)}" style="background:#fff;color:#0f172a;padding:4px 9px;font-size:11.5px">🔁 ${isEn ? "Revise" : "Revision"}</button>
              </div>`;
                if (hideRow) {
                  extraRows.push(row);
                  extraCount += 1;
                } else {
                  rows.push(row);
                }
              }
            }
            return { group, rows, extraRows };
          });
          let hiddenHtml = "";
          for (const sec of sections) {
            if (sec.extraRows.length) hiddenHtml += sec.extraRows.join("");
          }
          syllabusEl.innerHTML = sections.map(
            (sec) => `<details open style="border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;margin:8px 0;background:#f8fafc"><summary style="font-weight:900;font-size:13.5px;cursor:pointer">${esc(sec.group.subject)} <span style="font-weight:700;color:#64748b">(${sec.group.neet ? "Board + NEET" : "Board"}${sec.group.jee ? sec.group.neet ? " + JEE" : " + JEE" : ""})</span></summary>${sec.rows.join("") || `<p class="ep-pattern">${isEn ? "No current chapters." : "कोई current chapter नहीं।"}</p>`}</details>`
          ).join("") + (hiddenHtml ? `<div data-syllabus-extra style="display:none">${hiddenHtml}</div>` : "");
          if (extraCount > 0) {
            const showLabel = isEn ? `Show extra-syllabus chapters (${extraCount} hidden)` : `Extra-syllabus chapters दिखाएँ (${extraCount} छिपे हैं)`;
            const hideLabel = isEn ? `Hide extra-syllabus chapters (${extraCount})` : `Extra-syllabus chapters छिपाएँ (${extraCount})`;
            extraSlotEl.innerHTML = `<button type="button" class="ep-openbtn" data-pyq-toggle data-show-label="${escAttr(showLabel)}" data-hide-label="${escAttr(hideLabel)}" aria-expanded="false" style="background:#fff;color:#0f172a">${esc(showLabel)}</button>`;
          }
        } catch {
          syllabusEl.textContent = isEn ? "Could not load merged syllabus." : "संयुक्त syllabus लोड नहीं हुआ।";
        }
      })();
    });
  }
