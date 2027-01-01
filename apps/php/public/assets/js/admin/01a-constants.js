const SECTION_TITLES = {
  dashboard: 'Dashboard',
  search: 'Content Search',
  chapters: 'Chapters & Notes',
  mcqs: 'MCQ Bank & Tagger',
  'mcq-qa-report': 'MCQ QA Report',
  media: 'Media & Ebooks',
  feeds: 'Feeds & Notices',
  teams: 'Teams & Batches',
  users: 'Users & Roles',
  reports: 'Reports & Moderation',
  'my-reports': 'My Reports',
  'report-submission': 'Submit Report',
  appearance: 'Appearance & Flags',
  tools: 'Tools & Backup',
  settings: 'Settings',
  security: 'Security',
  ai: 'AI Console',
  builder: 'Page Builder',
  'theme-tokens': 'Design Tokens',
  'theme-layout': 'Header, Footer & Nav',
  'theme-presets': 'Presets',
  'theme-css': 'Custom CSS',
  'bilingual-report': 'Bilingual Completeness',
  'import-provenance': 'Safe Import & Provenance',
  'access-reviews': 'Access Reviews',
};

const CAP_DESC = {
  manage_options: 'Site settings, flags, backups & audit logs',
  edit_chapters: 'Create and edit chapter notes, taxonomy & media',
  publish_chapters: 'Publish or unpublish chapters to learners',
  manage_mcqs: 'Edit MCQs, options, topics & difficulty tiers',
  manage_users: 'View users, reset progress & temporary passwords',
  moderate_reports: 'Review and resolve flagged questions & mistakes',
  manage_teams: 'Manage group batches and team test cohorts',
  view_analytics: 'Access system metrics and health diagnostics',
  'chapters.review_assign': 'Assign a reviewer to a chapter',
  'chapters.review_approve': 'Approve or reject a chapter in review',
  'chapters.review_publish': 'Publish an approved chapter',
  'chapters.schedule_publish': 'Schedule or unpublish a chapter',
  'content.bilingual': 'View bilingual completeness / missing-field report',
};

const TIER_LIST = ['foundation', 'board', 'neet', 'jee'];
const TIER_LABELS = { foundation: 'Foundation', board: 'Board', neet: 'NEET', jee: 'JEE' };
const TIER_LAYER = { foundation: 1, board: 2, neet: 3, jee: 4 };
const TIER_LEVEL = { foundation: 'L1', board: 'L2', neet: 'L3', jee: 'L4' };

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  arrowUp: '<polyline points="18 15 12 9 6 15"/>',
  arrowDown: '<polyline points="6 9 12 15 18 9"/>',
  undo: '<path d="M21 12a9 9 0 0 0-9-9 9 9 0 0 0-6 2.1"/><path d="M3 12h18"/><polyline points="21 12 15 18 21 24"/>',
  redo: '<path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6 2.1"/><path d="M21 12H3"/><polyline points="3 12 9 18 3 24"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
};
