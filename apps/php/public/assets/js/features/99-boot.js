  function bootFeatures() {
    if (window.AbhyasApp) {
      window.AbhyasApp.initSyllabus = initSyllabus;
      window.AbhyasApp.initLeaderboard = initLeaderboard;
    }
    const page = document.body.dataset.page;
    if (page === 'flashcards') initFlashcards();
    else if (page === 'revision') { initRevision(); initRevisionStudio(); }
    else if (page === 'analytics') initAnalytics();
    else if (page === 'feeds') initFeeds();
    else if (page === 'syllabus') initSyllabus();
    else if (page === 'leaderboard') initLeaderboard();
    else if (page === 'community') initCommunity();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootFeatures);
  } else {
    bootFeatures();
  }
