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

  function loadSequential(list, idx) {
    if (idx >= list.length) {
      if (window.__AbhyasPortal && typeof window.__AbhyasPortal.boot === "function") {
        window.__AbhyasPortal.boot();
      } else {
        showBootError(new Error("Missing portal runtime bootstrap"));
      }
      return;
    }
    var script = document.createElement("script");
    script.src = list[idx];
    script.async = false;
    script.onload = function() {
      loadSequential(list, idx + 1);
    };
    script.onerror = function() {
      showBootError(new Error("Failed to load " + list[idx]));
    };
    document.head.appendChild(script);
  }

  loadSequential(files, 0);
})();
