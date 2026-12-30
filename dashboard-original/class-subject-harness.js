/* DEMO harness ONLY — not part of the app. Loaded after bridge-shim.js and
   before the ORIGINAL portal bundles (which stay unmodified).
   Adds a Class + Subject selector ABOVE the real dashboard page. The list
   is the app's own data (notes_data/subjects_index.json, same file the
   native Notes browser reads) and Apply writes the exact same keys the
   onboarding wizard writes on finish:
     bseb_onboarding_done = "1"
     bseb_onboarding_profile_v1 {goalCategory,board,classLevel,stream,
       targetTrackId,district,studentState,comingSoonSubjects}
     abhyasos_demo_profile_v1  (shim equivalent of native enabled-subjects
       prefs; bridge-shim restores it so the portal boots on that class)
   "Exact App Wizard" button reopens the original wizard (?wizard=1). */
(function () {
  "use strict";

  var DEMO_KEY = "abhyasos_demo_profile_v1";
  var CLASSES = ["6", "7", "8", "9", "10", "11", "12"];

  function $(id) { return document.getElementById(id); }
  function classOf(id) {
    var m = String(id || "").match(/(cb|bseb)?(1[0-2]|[6-9])$/);
    return m ? m[2] : "12";
  }
  function boardOf(id) {
    if (/cb11$|cb12$/.test(id)) return "CBSE";
    if (/bseb11$/.test(id)) return "BSEB";
    return ""; /* unsuffixed BSEB-12 / board-neutral (history11/12 etc.) */
  }
  function baseOf(id) {
    return String(id || "").replace(/(cb|bseb)?(1[0-2]|[6-9])$/, "");
  }
  function subjectsFor(cls, board, all) {
    return all.filter(function (s) {
      if (classOf(s.i) !== cls) return false;
      if (cls === "11" || cls === "12") {
        var b = boardOf(s.i);
        if (b) return b === board;
        /* history/politicalscience/economics ids carry no board marker and
           are shared; unsuffixed core ids are the BSEB Class-12 set. */
        if (["history", "politicalscience", "economics"].indexOf(baseOf(s.i)) >= 0) return true;
        return board === "BSEB";
      }
      return true;
    });
  }
  /* Default-checked subjects mirror the wizard:
     <=10  buildPortalObBiharSubjects (hindi + sanskrit second language)
     11-12 getPortalObStreamSpec defaults (science: maths+bio checked) */
  function defaultChecked(cls, stream, sub) {
    var base = baseOf(sub.i);
    if (parseInt(cls, 10) <= 10) {
      return ["physics", "chemistry", "biology", "science", "mathematics", "socialscience", "english", "hindi", "sanskrit"].indexOf(base) >= 0;
    }
    if (stream === "arts") return ["english", "history", "politicalscience", "economics", "hindi"].indexOf(base) >= 0;
    if (stream === "commerce") return ["english", "economics", "hindi", "mathematics", "accountancy", "businessstudies"].indexOf(base) >= 0;
    return ["physics", "chemistry", "english", "hindi", "mathematics", "biology"].indexOf(base) >= 0;
  }
  function trackFor(cls, board) {
    if (board !== "BSEB") return parseInt(cls, 10) >= 11 ? "cbse_science" : "";
    if (cls === "10") return "bseb_matric";
    return parseInt(cls, 10) >= 11 ? "bseb_science" : "bseb_foundation";
  }

  /* ---- initial state from the saved demo profile (what the portal booted with) ---- */
  var state = { cls: "10", board: "BSEB", stream: "science", checked: {}, all: null };
  try {
    var saved = JSON.parse(localStorage.getItem(DEMO_KEY) || "null");
    var draft = (saved && saved.draft) || {};
    if (draft.classLevel) state.cls = (String(draft.classLevel).match(/\d+/) || ["10"])[0];
    if (draft.board) state.board = draft.board === "CBSE" ? "CBSE" : "BSEB";
    if (draft.stream && draft.stream !== "pcmb") state.stream = draft.stream;
    if (saved && Array.isArray(saved.enabledSubjects)) {
      saved.enabledSubjects.forEach(function (id) { state.checked[id] = true; });
    }
  } catch (e) {}

  /* ---- styles (harness only) ---- */
  var style = document.createElement("style");
  style.textContent =
    "#demoCSBar{position:relative;z-index:999990;background:#0b1220;color:#e2e8f0;border:1.5px dashed #38bdf8;border-radius:14px;margin:10px;padding:12px 12px 10px;font-family:system-ui,-apple-system,'Noto Sans Devanagari',sans-serif}" +
    "#demoCSBar .cs-title{font-size:12px;font-weight:900;color:#7dd3fc;letter-spacing:.02em}" +
    "#demoCSBar .cs-note{font-size:11px;color:#94a3b8;margin:3px 0 9px;line-height:1.45}" +
    "#demoCSBar .cs-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}" +
    "#demoCSBar .cs-label{font-size:11px;font-weight:900;color:#94a3b8;min-width:52px}" +
    "#demoCSBar button.cs-pill{border:1.5px solid #334155;background:#111c30;color:#e2e8f0;border-radius:999px;padding:8px 13px;font-size:13px;font-weight:800;cursor:pointer;min-height:40px}" +
    "#demoCSBar button.cs-pill.active{background:#2563eb;border-color:#2563eb;color:#fff}" +
    "#demoCSBar select{border:1.5px solid #334155;background:#111c30;color:#e2e8f0;border-radius:10px;padding:8px 10px;font-size:13px;font-weight:700;min-height:40px}" +
    "#demoCSBar .cs-subjects{display:flex;flex-direction:column;gap:0;margin-top:4px;border-top:1px solid #1e293b}" +
    "#demoCSBar label.cs-sub{display:flex;align-items:center;gap:9px;padding:10px 4px;border-bottom:1px solid #1e293b;cursor:pointer;font-size:13.5px;font-weight:700;min-height:44px}" +
    "#demoCSBar label.cs-sub input{width:20px;height:20px;accent-color:#38bdf8;flex:0 0 auto}" +
    "#demoCSBar .cs-ch{font-size:11px;color:#94a3b8;font-weight:700;margin-left:auto;white-space:nowrap}" +
    "#demoCSBar .cs-id{font-size:10px;color:#64748b;font-weight:700}" +
    "#demoCSBar button.cs-main{border:0;background:#2563eb;color:#fff;border-radius:12px;padding:12px 18px;font-size:14px;font-weight:900;cursor:pointer;min-height:48px}" +
    "#demoCSBar button.cs-ghost{border:1.5px solid #475569;background:#111c30;color:#e2e8f0;border-radius:12px;padding:12px 14px;font-size:13px;font-weight:800;cursor:pointer;min-height:48px}" +
    "#demoCSBar .cs-status{font-size:12px;font-weight:800;color:#fbbf24;margin-top:8px;line-height:1.45}" +
    "#demoCSBar button:focus-visible,#demoCSBar select:focus-visible,#demoCSBar input:focus-visible{outline:2px solid #38bdf8;outline-offset:2px}";
  document.head.appendChild(style);

  /* ---- build bar (outside #app, so portal re-renders never wipe it) ---- */
  var bar = document.createElement("section");
  bar.id = "demoCSBar";
  bar.setAttribute("aria-label", "Demo class and subject selector");
  bar.innerHTML =
    '<div class="cs-title">🛠 DEMO BAR — asal app ka dashboard page neeche hai. ' +
      '<button type="button" class="cs-ghost" id="demoCSToggle" style="min-height:36px;padding:6px 12px;margin-left:6px">⌄ Class/Subject badlo</button></div>' +
    '<div id="demoCSBody" style="display:none">' +
    '<div class="cs-note">Subject list wahi hai jo asal app padhta hai (<code>subjects_index.json</code>). Apply karne par wahi profile save hoga jo app ka setup wizard save karta hai. Asal wizard se badalna ho to neeche wala button dabao.</div>' +
    '<div class="cs-row"><span class="cs-label">कक्षा</span><span id="demoCSClasses" role="radiogroup" aria-label="Class"></span></div>' +
    '<div class="cs-row"><span class="cs-label">बोर्ड</span>' +
      '<select id="demoCSBoard" aria-label="Board"><option value="BSEB">BSEB</option><option value="CBSE">CBSE</option></select>' +
      '<span class="cs-note" id="demoCSBoardNote" style="margin:0"></span></div>' +
    '<div class="cs-row" id="demoCSStreamRow" style="display:none"><span class="cs-label">संकाय</span>' +
      '<select id="demoCSStream" aria-label="Stream">' +
      '<option value="science">🔬 विज्ञान (Science)</option>' +
      '<option value="arts">📜 कला (Arts)</option>' +
      '<option value="commerce">📈 वाणिज्य (Commerce)</option></select></div>' +
    '<div class="cs-row" style="align-items:flex-start"><span class="cs-label">विषय</span><div id="demoCSSubjects" class="cs-subjects" style="flex:1;min-width:220px"></div></div>' +
    '<div class="cs-row" style="margin-top:10px">' +
      '<button type="button" class="cs-main" id="demoCSApply">✓ Dashboard par lagao</button>' +
      '<button type="button" class="cs-ghost" id="demoCSWizard">↺ Exact App Wizard (Class/Subject yahi se)</button></div>' +
    '</div>' +
    '<div class="cs-status" id="demoCSStatus" role="status">Subjects load ho rahe hain…</div>';

  var app = $("app");
  if (app && app.parentNode) app.parentNode.insertBefore(bar, app);
  else if (document.body) document.body.insertBefore(bar, document.body.firstChild);

  function setStatus(msg) { var el = $("demoCSStatus"); if (el) el.textContent = msg; }

  /* Collapsed by default so the real dashboard page is visible at once;
     tap to open the Class/Subject controls. */
  var toggleBtn = $("demoCSToggle");
  if (toggleBtn) toggleBtn.addEventListener("click", function () {
    var body = $("demoCSBody");
    if (!body) return;
    var open = body.style.display !== "none";
    body.style.display = open ? "none" : "";
    toggleBtn.textContent = open ? "⌄ Class/Subject badlo" : "⌃ band karo";
  });

  function renderClasses() {
    var wrap = $("demoCSClasses");
    if (!wrap) return;
    wrap.innerHTML = "";
    CLASSES.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cs-pill" + (state.cls === c ? " active" : "");
      b.textContent = "कक्षा " + c;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", state.cls === c ? "true" : "false");
      b.addEventListener("click", function () {
        if (state.cls === c) return;
        state.cls = c;
        state.checked = {};
        renderAll(true);
      });
      wrap.appendChild(b);
    });
  }

  function renderSubjects(resetDefaults) {
    var box = $("demoCSSubjects");
    if (!box) return;
    if (!state.all) { box.innerHTML = '<div class="cs-note">subjects_index.json load ho raha hai…</div>'; return; }
    var subs = subjectsFor(state.cls, state.board, state.all);
    if (resetDefaults) {
      state.checked = {};
      subs.forEach(function (s) { if (defaultChecked(state.cls, state.stream, s)) state.checked[s.i] = true; });
    }
    box.innerHTML = "";
    subs.forEach(function (s) {
      var label = document.createElement("label");
      label.className = "cs-sub";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!state.checked[s.i];
      cb.setAttribute("aria-label", s.h || s.i);
      cb.addEventListener("change", function () {
        if (cb.checked) state.checked[s.i] = true; else delete state.checked[s.i];
        syncStatus();
      });
      var name = document.createElement("span");
      name.innerHTML = (s.h || s.i) + ' · ' + (s.e || "") + ' <span class="cs-id">' + s.i + "</span>";
      var ch = document.createElement("span");
      ch.className = "cs-ch";
      ch.textContent = (Array.isArray(s.c) ? s.c.length : 0) + " अध्याय";
      label.appendChild(cb); label.appendChild(name); label.appendChild(ch);
      box.appendChild(label);
    });
    if (!subs.length) box.innerHTML = '<div class="cs-note">Is class/board ke subjects nahi mile.</div>';
  }

  function syncStatus() {
    var n = Object.keys(state.checked).length;
    setStatus("चुने गए विषय: " + n + " · कक्षा " + state.cls + " · " + state.board +
      (parseInt(state.cls, 10) >= 11 ? " · " + state.stream : "") +
      " — “Dashboard par lagao” dabane par asal page isi selection se khulega.");
  }

  function renderAll(resetDefaults) {
    renderClasses();
    var boardSel = $("demoCSBoard");
    if (boardSel) boardSel.value = state.board;
    var senior = parseInt(state.cls, 10) >= 11;
    var streamRow = $("demoCSStreamRow");
    if (streamRow) streamRow.style.display = senior ? "" : "none";
    var streamSel = $("demoCSStream");
    if (streamSel) streamSel.value = state.stream;
    var note = $("demoCSBoardNote");
    if (note) note.textContent = senior ? "(कक्षा 11–12 ke subjects board se badalte hain)" : "(onboarding me board yahan bhi dikhta hai, par 6–10 ke subjects ek hi set hain)";
    renderSubjects(resetDefaults);
    syncStatus();
  }

  var boardSel = $("demoCSBoard");
  if (boardSel) boardSel.addEventListener("change", function () {
    state.board = this.value === "CBSE" ? "CBSE" : "BSEB";
    renderAll(true);
  });
  var streamSel = $("demoCSStream");
  if (streamSel) streamSel.addEventListener("change", function () {
    state.stream = this.value;
    renderAll(true);
  });

  /* ---- Apply: write the wizard's own profile keys, then reload ---- */
  var applyBtn = $("demoCSApply");
  if (applyBtn) applyBtn.addEventListener("click", function () {
    var ids = Object.keys(state.checked);
    if (!state.all) { setStatus("⚠️ Subjects abhi load nahi hue — thoda ruk kar dabao."); return; }
    if (!ids.length) { setStatus("⚠️ Kam se kam 1 subject chuno, phir “Dashboard par lagao” dabao."); return; }
    var senior = parseInt(state.cls, 10) >= 11;
    var stream = senior ? state.stream : "pcmb";
    var track = trackFor(state.cls, state.board);
    var draft = {
      studentName: "Student", classLevel: state.cls + "th", board: state.board,
      goalCategory: "board", stream: stream, targetTrackId: track,
      studentDistrict: "Patna", studentState: "Bihar",
      studyMedium: "hi", dailyTargetGoal: 10, enabledSubjects: ids.slice()
    };
    try {
      localStorage.setItem("bseb_onboarding_profile_v1", JSON.stringify({
        goalCategory: "board", board: state.board, classLevel: state.cls + "th",
        stream: stream, targetTrackId: track,
        district: "Patna", studentState: "Bihar", comingSoonSubjects: []
      }));
      localStorage.setItem("bseb_onboarding_done", "1");
      localStorage.setItem(DEMO_KEY, JSON.stringify({
        enabledSubjects: ids, onboardingDone: true, studentName: "Student",
        studyMedium: "hi", draft: draft
      }));
      sessionStorage.setItem("abhyasos_demo_fresh_v1", "1");
    } catch (e) {
      setStatus("⚠️ localStorage me save nahi ho paya: " + e.message);
      return;
    }
    setStatus("✓ Save ho gaya — dashboard reload ho raha hai…");
    setTimeout(function () { location.reload(); }, 350);
  });

  /* ---- Exact-app wizard: wipe saved profile once (?wizard=1 handled by shim) ---- */
  var wizardBtn = $("demoCSWizard");
  if (wizardBtn) wizardBtn.addEventListener("click", function () {
    try { localStorage.removeItem(DEMO_KEY); } catch (e) {}
    location.href = location.pathname + "?wizard=1" + location.hash;
  });

  /* ---- load the app's own subjects data ---- */
  function onSubjects(all) {
    state.all = all;
    /* If the booted profile's subjects belong to another class/board
       (e.g. first seed), fall back to this class's wizard defaults. */
    var subs = subjectsFor(state.cls, state.board, all);
    var anyInClass = subs.some(function (s) { return state.checked[s.i]; });
    renderAll(!anyInClass);
  }
  try {
    fetch("./notes_data/subjects_index.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (Array.isArray(data) && data.length) onSubjects(data);
        else throw new Error("empty");
      })
      .catch(function () {
        try {
          var x = new XMLHttpRequest();
          x.open("GET", "./notes_data/subjects_index.json", false);
          x.send(null);
          var parsed = JSON.parse(x.responseText || "[]");
          if (parsed.length) onSubjects(parsed);
          else setStatus("⚠️ subjects_index.json load nahi hua — page ko asal app folder se hi kholo.");
        } catch (e2) {
          setStatus("⚠️ subjects_index.json load nahi hua — page ko asal app folder se hi kholo.");
        }
      });
  } catch (e) {
    setStatus("⚠️ subjects_index.json load nahi hua.");
  }

  renderClasses();
  renderSubjects(false);
})();
