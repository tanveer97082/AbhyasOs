(function() {
  "use strict";
  var params = new URLSearchParams(window.location.search);
  var rawMode = String(params.get("mode") || "dashboard").toLowerCase();
  var mode = rawMode === "revision" || rawMode === "tests" || rawMode === "notices" ? rawMode : "dashboard";
  var files = ["./portal/portal_core.js"];
  if (mode === "dashboard") {
    files.push("./portal/portal_comm_admin.js", "./portal/portal_mode_dashboard.js");
  } else if (mode === "revision") {
    files.push("./portal/portal_mode_revision.js");
  } else if (mode === "tests") {
    files.push("./portal/portal_mode_tests.js");
  }

  function showBootError(err) {
    var app = document.getElementById("app");
    if (app) {
      app.textContent = "Unable to load study portal. Please reopen this tab.";
    }
    if (window.console && window.console.error) {
      window.console.error("AbhyasOS portal boot failed:", err);
    }
  }

  // Load portal_core.js first (it defines window.__AbhyasPortal and the shared deps),
  // then load the mode scripts in parallel instead of a sequential blocking waterfall.
  function loadParallel(list, onAllDone) {
    var remaining = list.length;
    var done = false;
    function onDone(err) {
      if (done) return;
      if (err) { done = true; showBootError(err); return; }
      remaining -= 1;
      if (remaining === 0) { done = true; onAllDone(); }
    }
    if (remaining === 0) { onAllDone(); return; }
    list.forEach(function(src) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function() { onDone(null); };
      s.onerror = function() { onDone(new Error("Failed to load " + src)); };
      document.head.appendChild(s);
    });
  }

  var core = document.createElement("script");
  core.src = files[0];
  core.async = true;
  core.onload = function() {
    loadParallel(files.slice(1), function() {
      if (window.__AbhyasPortal && typeof window.__AbhyasPortal.boot === "function") {
        window.__AbhyasPortal.boot();
      } else {
        showBootError(new Error("Missing portal runtime bootstrap"));
      }
    });
  };
  core.onerror = function() {
    showBootError(new Error("Failed to load " + files[0]));
  };
  document.head.appendChild(core);
})();
