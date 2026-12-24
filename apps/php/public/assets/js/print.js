/* AbhyasOS Print Studio helpers.
   Print layout is driven by @media print in app.css. This module exposes a
   small print() helper and registers print buttons wired from the views. */
(() => {
  'use strict';

  window.AbhyasPrint = {
    print: () => { window.print(); },
  };

  // Auto-wire any element with data-print="true" to print the page on click.
  document.querySelectorAll('[data-print="true"]').forEach((node) => {
    node.addEventListener('click', (e) => {
      e.preventDefault();
      window.print();
    });
  });

  // Boot all page modules now that every script (core, notes-reader,
  // cbt-engine, features, print) has loaded. `bootApp` is global (core.js).
  if (typeof bootApp === 'function') {
    bootApp();
  }
})();
