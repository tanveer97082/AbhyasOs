const SECTION_TITLES = {
  dashboard: 'Dashboard',
  chapters: 'Chapters & Notes',
  mcqs: 'MCQ Bank & Tagger',
  media: 'Media & Ebooks',
  feeds: 'Feeds & Notices',
  teams: 'Teams & Batches',
  users: 'Users & Roles',
  reports: 'Reports & Moderation',
  appearance: 'Appearance & Flags',
  tools: 'Tools & Backup',
  settings: 'Settings',
  ai: 'AI Console',
  builder: 'Page Builder',
  'theme-layout': 'Header, Footer & Nav',
  'theme-presets': 'Presets',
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
};

const SECTION_TITLES_HI = {
  dashboard: 'डैशबोर्ड',
  chapters: 'अध्याय और नोट्स',
  mcqs: 'MCQ बैंक और टैगर',
  media: 'मीडिया और ईबुक',
  feeds: 'फ़ीड्स और सूचनाएँ',
  teams: 'टीम्स और बैच',
  users: 'यूज़र्स और रोल्स',
  reports: 'रिपोर्ट और मॉडरेशन',
  appearance: 'फ़ीचर फ्लैग्स',
  tools: 'टूल्स और बैकअप',
  settings: 'सेटिंग्स',
  ai: 'AI कंसोल',
  builder: 'पेज बिल्डर',
};

const ADMIN_I18N = {
  en: {
    groups: { Overview: 'Overview', Content: 'Content', Community: 'Community', System: 'System' },
    newBtn: 'New',
    quick_chapters: 'Edit Chapter Notes',
    quick_mcqs: 'Tag MCQ Bank',
    quick_feeds: 'Publish Notice',
    quick_teams: 'New Team Test',
    cmd_palette_title: 'Command Palette',
    cmd_palette_desc: 'Quick jump to chapters, users, settings, notices, and admin tasks',
    cmd_palette_empty: 'No matching admin sections',
    ready: 'Ready',
    signIn: 'Sign In',
    logOut: 'Log Out',
    visitPortal: 'Visit Portal',
    breadcrumbPrefix: 'Admin /',
    users_status_active: 'Active',
    users_status_suspended: 'Suspended',
    confirm_btn: 'Confirm',
    theme_system: 'System',
    theme_light: 'Light',
    theme_dark: 'Dark',
    tbl_code: 'Code',
    tbl_team_name: 'Team Name',
    tbl_track: 'Track',
    tbl_members: 'Members',
    btn_edit: 'Edit',
    btn_delete: 'Delete',
    btn_open: 'Open',
    btn_manage: 'Manage',
    btn_password: 'Password',
    btn_reset: 'Reset',
    btn_retry: 'Retry',
    users_table_user: 'User',
    users_table_email: 'Email',
    users_table_status: 'Status',
    users_portal_user: 'Portal user',
    mcq_options_hi: 'Options (Hindi)',
    mcq_options_en: 'Options (English)',
    tax_topic_id: 'Topic ID',
    tax_topic_code: 'Topic Code',
    tax_remove: 'Remove',
    tax_add_subtopic: '+ Subtopic',
    tax_move_up: 'Move up',
    tax_move_down: 'Move down',
    tax_order_updated: 'Topic order updated.',
    cms_no_chapters: 'No matching chapters',
    cms_chars: 'chars',
    pg_prev: 'Prev',
    pg_next: 'Next',
    // KPI labels (wpGlanceGrid)
    kpi_total_students: 'Total Students',
    kpi_active_teachers: 'Active Teachers',
    kpi_indexed_chapters: 'Indexed Chapters',
    kpi_today_quizzes: 'Today Quiz Attempts',
    kpi_total_quizzes: 'Total Quiz Attempts',
    kpi_pending_reports: 'Pending Reports',
    kpi_active_teams: 'Active Teams',
    kpi_avg_accuracy: 'Avg Accuracy',
    kpi_notices: 'Total Notices',
    // Dashboard panel labels
    dashboard_panel_quick_notice: 'Quick Notice',
    dashboard_panel_recent_activity: 'Recent Activity',
    dashboard_panel_recent_activity_desc: 'Admin, CMS, and moderation actions.',
    dashboard_panel_pending_reports: 'Pending Reports',
    dashboard_panel_pending_reports_desc: 'Flagged questions & mistakes awaiting moderation.',
    dashboard_order_label: 'Panel order',
    dashboard_reorder_title: 'Reorder panel',
    dashboard_order_updated: 'Panel order saved.',
    // Dashboard
    dashboard_quick_notice: 'Quick Notice',
    dashboard_quick_notice_desc: 'Publish an official BSEB, NEET, or JEE update straight to student feeds.',
    dashboard_notice_title: 'Notice Title',
    dashboard_category: 'Category',
    dashboard_circular_no: 'Circular No',
    dashboard_official_url: 'Official URL',
    dashboard_summary: 'Summary',
    dashboard_publish_notice: 'Publish Notice',
    dashboard_recent_activity: 'Recent Activity',
    dashboard_audit_logs: 'Audit Logs',
    dashboard_pending_reports: 'Pending Reports',
    dashboard_review_all: 'Review All',
    // Chapters & Notes CMS
    cms_class: 'Class',
    cms_subject: 'Subject',
    cms_find_chapter: 'Find Chapter',
    cms_chapter: 'Chapter',
    cms_load_chapter: 'Load Chapter',
    cms_title_en: 'Title (English)',
    cms_title_hi: 'Title (Hindi)',
    cms_publish_status: 'Publish Status',
    cms_status_published: 'Published',
    cms_status_draft: 'Draft',
    cms_status_in_review: 'In Review',
    cms_status_approved: 'Approved',
    cms_status_scheduled: 'Scheduled',
    cms_status_archived: 'Archived',
    cms_status_trash: 'Trash',
    cms_publish_at: 'Publish At',
    cms_overview: 'Chapter Overview',
    cms_lang_hi: 'Primary / Hindi HTML',
    cms_lang_en: 'English HTML',
    cms_view_write: 'Write',
    cms_view_split: 'Split',
    cms_view_preview: 'Preview',
    cms_rte_bold: 'Bold',
    cms_rte_italic: 'Italic',
    cms_rte_h2: 'Heading 2',
    cms_rte_h3: 'Heading 3',
    cms_rte_formula: 'Formula',
    cms_rte_callout: 'Callout',
    cms_rte_list: 'Bullet list',
    cms_rte_table: 'Table',
    cms_rte_link: 'Link',
    cms_rte_image: 'Image',
    cms_rte_format_html: 'Format HTML',
    cms_save_notes: 'Save Chapter Notes',
    cms_taxonomy: 'Topic Taxonomy Editor',
    cms_taxonomy_desc: 'Visual topic cards & JSON synced bidirectionally for Notes and MCQ filtering',
    cms_add_topic: 'Add Topic',
    cms_raw_taxonomy: 'Raw Taxonomy JSON',
    cms_raw_taxonomy_desc: 'Full subject taxonomy JSON',
    cms_validate_format: 'Validate & Format',
    cms_save_taxonomy: 'Save Taxonomy',
    // MCQ Bank
    mcq_load: 'Load',
    mcq_add: 'Add MCQ',
    mcq_import: 'Import',
    mcq_csv: 'CSV',
    mcq_json: 'JSON',
    mcq_save_tags: 'Save Tags',
    mcq_save_all: 'Save Full Chapter',
    mcq_tier_all: 'All',
    mcq_tier_foundation: 'Foundation',
    mcq_tier_board: 'Board',
    mcq_tier_neet: 'NEET',
    mcq_tier_jee: 'JEE',
    mcq_bulk_topic: 'Apply topicId...',
    mcq_bulk_tier: 'Apply tier...',
    mcq_bulk_apply: 'Apply to Selected',
    mcq_bulk_clear: 'Clear',
    mcq_question_hi: 'Question (Hindi)',
    mcq_question_en: 'Question (English)',
    mcq_options_bilingual: 'Bilingual Options A–D (select radio for correct answer — synced across HI & EN)',
    mcq_explanation_hi: 'Explanation (Hindi)',
    mcq_explanation_en: 'Explanation (English)',
    mcq_topic: 'Topic (topicId)',
    mcq_delete: 'Delete MCQ',
    mcq_save: 'Save MCQ',
    // Media & Ebooks
    media_upload_title: 'Upload Media or Diagram',
    media_upload_desc: 'Allowed: PDF, PNG, JPG, JPEG, WEBP up to 5 MB.',
    media_choose_file: 'Choose a PDF or image file',
    media_no_file: 'No file selected',
    media_upload_btn: 'Upload File',
    media_uploaded_assets: 'Uploaded Assets',
    media_all_folders: 'All folders',
    media_no_match: 'No matching files',
    media_search_placeholder: 'Search files, folders, or extensions...',
    media_ebook_title: 'Official Ebook Entry',
    media_ebook_desc: 'Add or update a textbook chapter link in official_ebooks.json.',
    media_chapter_no: 'Chapter #',
    media_title_en: 'Title (English)',
    media_title_hi: 'Title (Hindi)',
    media_url_en: 'English PDF URL',
    media_url_hi: 'Hindi PDF URL',
    media_save_ebook: 'Save Ebook Entry',
    media_ebook_chapters: 'Official Ebook Chapters',
    media_en_pdf: 'EN PDF',
    media_hi_pdf: 'HI PDF',
    media_edit: 'Edit',
    // Feeds & Notices
    feeds_title: 'Published Notices',
    feeds_desc: 'Official announcements synced to bseb_2027_notices.json.',
    feeds_new: 'New Notice',
    feeds_edit: 'Edit',
    feeds_delete: 'Delete',
    feeds_source: 'Source',
    // Teams & Batches
    teams_title: 'Active Teams & Batches',
    teams_desc: 'Group test cohorts and invite codes across classes.',
    teams_new: 'New Team / Batch',
    teams_hub: 'Team Hub',
    teams_team_name: 'Team / Batch Name',
    teams_max_members: 'Max Members',
    teams_save: 'Save Team',
    // Users & Roles
    users_all_roles: 'All Roles',
    users_matrix_title: 'Roles & Capabilities Matrix',
    users_matrix_desc: 'Manage built-in permissions and create or clone custom staff roles.',
    users_new_role: 'New Custom Role',
    users_role_key: 'Role Key',
    users_display_name: 'Display Name',
    users_clone_from: 'Clone Capabilities From (optional)',
    users_capabilities: 'Capabilities',
    users_clone_placeholder: 'Custom checkboxes below',
    users_clone_label: 'Clone:',
    users_table_role: 'Role',
    users_table_type: 'Type',
    users_table_caps: 'Capabilities',
    users_table_actions: 'Actions',
    users_type_system: 'System',
    users_type_custom: 'Custom',
    users_no_admin_access: 'No admin access',
    users_manage_user: 'Manage User',
    users_assigned_role: 'Assigned Role',
    users_suspend_account: 'Suspend Account',
    users_suspend_desc: 'Blocks sign-in and portal access until lifted',
    users_suspend_reason: 'Suspension Reason',
    users_cancel: 'Cancel',
    users_save_changes: 'Save Changes',
    users_reset_pw: 'Reset User Password',
    users_new_pw: 'New Password (8–128 chars)',
    users_update_pw: 'Update Password',
    users_add_user: 'Add New User',
    users_add_user_desc: 'Create a student or staff account directly.',
    users_full_name: 'Full Name',
    users_email: 'Email Address',
    users_password: 'Password (8–128 chars)',
    users_role: 'Role',
    users_class: 'Class',
    users_board: 'Board',
    users_create_user: 'Create User',
    users_student: 'Student',
    users_edit_notice: 'Edit Notice',
    users_notice_desc: 'Update official circular or notice details.',
    users_notice_title_en: 'Title (English)',
    users_notice_title_hi: 'Title (Hindi)',
    users_notice_category: 'Category',
    users_notice_circular: 'Circular No',
    users_notice_issued: 'Issued Date',
    users_notice_url: 'Official URL',
    users_notice_summary: 'Summary',
    users_save_notice: 'Save Notice',
    teams_modal_title: 'New Team / Batch',
    teams_modal_desc: 'Configure cohort track, tier, and capacity.',
    teams_modal_team_name: 'Team / Batch Name',
    teams_modal_class: 'Class',
    teams_modal_subject: 'Subject',
    teams_modal_tier: 'Tier',
    teams_modal_max_members: 'Max Members',
    teams_confirm_title: 'Confirm Action',
    image_modal_title: 'Insert Image or Diagram',
    image_modal_desc: 'Paste an image URL or choose from uploaded assets.',
    image_url: 'Image URL',
    image_alt: 'Alt Text / Caption',
    image_pick: 'Pick from Uploaded Media',
    image_insert: 'Insert Image',
    import_modal_title: 'Import MCQs (CSV / JSON)',
    import_modal_desc: 'Upload a file or paste JSON array / CSV with headers: question, questionEn, optA..optD, optAEn..optDEn, correctIndex, explanation, explanationEn, topicId, tier.',
    import_choose_file: 'Choose CSV or JSON file',
    import_paste: 'Or paste CSV / JSON content',
    import_mode: 'Import Mode',
    import_mode_append: 'Append to existing chapter MCQs',
    import_mode_replace: 'Replace all chapter MCQs',
    import_btn: 'Import MCQs',
    // Reports
    reports_pending: 'Pending',
    reports_all: 'All',
    reports_approved: 'Approved',
    reports_resolved: 'Resolved',
    reports_rejected: 'Rejected',
    reports_refresh: 'Refresh',
    reports_no_reports: 'No reports found',
    // Content Quality Checks (sub-phase 7.1)
    content_checks_title: 'Content Quality Checks',
    content_checks_desc: 'Automated validation of chapter JSONs: schema, required fields, media URLs, duplicate IDs, translations, and unsafe markup.',
    content_checks_run: 'Run Checks',
    content_checks_refresh: 'Refresh',
    content_checks_file: 'File',
    content_checks_class: 'Class',
    content_checks_subject: 'Subject',
    content_checks_chapter: 'Chapter',
    content_checks_status: 'Status',
    content_checks_passed: 'Passed',
    content_checks_failed: 'Failed',
    content_checks_issues: 'Issues',
    content_checks_no_issues: 'No issues',
    content_checks_empty: 'No chapters found',
    content_checks_empty_desc: 'No chapter JSONs match the selected filters. Try a different subject, class, or severity.',
    content_checks_severity_all: 'All',
    content_checks_severity_error: 'Errors',
    content_checks_severity_warning: 'Warnings',
    content_checks_summary_total: 'Total chapters',
    content_checks_summary_checked: 'Checked',
    content_checks_summary_passed: 'Passed',
    content_checks_summary_failed: 'Failed',
    content_checks_summary_errors: 'Errors',
    content_checks_summary_warnings: 'Warnings',
    content_checks_check_json: 'JSON valid',
    content_checks_check_required: 'Required fields',
    content_checks_check_media: 'Media URLs',
    content_checks_check_dup_ids: 'Duplicate IDs',
    content_checks_check_translations: 'Translations',
    content_checks_check_markup: 'Safe markup',
    content_checks_code_json_invalid: 'Invalid JSON',
    content_checks_code_missing_required_field: 'Missing required field',
    content_checks_code_broken_media_url: 'Missing media file',
    content_checks_code_duplicate_chapter_id: 'Duplicate chapter ID',
    content_checks_code_duplicate_mcq_id: 'Duplicate MCQ ID',
    content_checks_code_empty_translation_en: 'Missing English translation',
    content_checks_code_empty_translation_hi: 'Missing Hindi translation',
    content_checks_code_unsupported_markup: 'Unsafe markup',
    content_checks_audit_ran: 'Content quality checks ran.',
    // Appearance & Feature Flags
    appearance_title: 'Appearance & Feature Flags',
    appearance_desc: 'Control banners, guest preview access, and default CBT exam parameters.',
    appearance_maintenance: 'Maintenance Mode',
    appearance_maintenance_desc: 'Show a maintenance banner across learner pages',
    appearance_countdown: 'Exam Countdown Banner',
    appearance_countdown_desc: 'Display upcoming BSEB/NEET/JEE countdown on portal home',
    appearance_guest: 'Guest Notes & Quiz Preview',
    appearance_guest_desc: 'Allow visitors to read notes and try quizzes before signing in',
    appearance_countdown_text_en: 'Countdown Banner Text (English)',
    appearance_countdown_text_hi: 'Countdown Banner Text (Hindi)',
    appearance_countdown_date: 'Countdown Target Date',
    appearance_theme: 'Default Theme',
    appearance_cbt_tier: 'Default CBT Tier',
    appearance_cbt_count: 'Default CBT Question Count',
    appearance_save: 'Save Feature Flags',
    // Design Tokens (Phase 6.1)
    theme_tokens_title: 'Design Tokens',
    theme_tokens_desc: 'Named, versioned design tokens for colors, typography, spacing, radius, shadows, and layout. Stored in site_settings and consumable as CSS custom properties (--tt-*).',
    theme_tokens_server_authoritative: 'The server remains authoritative: values are validated and sanitized before persistence.',
    theme_tokens_not_saved_yet: 'No tokens stored yet — bundled defaults are shown. Save to persist your changes.',
    theme_tokens_token: 'Token',
    theme_tokens_type: 'Type',
    theme_tokens_value: 'Value',
    theme_tokens_default: 'Default',
    theme_tokens_reset_one: 'Reset to default',
    theme_tokens_reset_all: 'Reset All to Defaults',
    theme_tokens_save: 'Save Draft',
    theme_tokens_save_hint: 'Edits are saved as an unpublished draft. Publish to make them live.',
    theme_tokens_save_no_cap: 'You need the settings.save capability (manage_options) to edit tokens.',
    theme_tokens_invalid: 'Please fix the highlighted errors before saving.',
    theme_tokens_saved: 'Draft saved.',
    theme_tokens_inherit: 'Inherit default',
    theme_tokens_reset_confirm: 'Reset all tokens to bundled defaults? Changes are not persisted until you save.',
    theme_tokens_source_stored: 'Stored in settings',
    theme_tokens_source_defaults: 'Bundled defaults',
    // Design Tokens live preview (Phase 6.2)
    theme_preview_title: 'Live preview',
    theme_preview_desc: 'Draft edits apply to this preview only. The published theme stays unchanged until you publish.',
    theme_preview_size: 'Preview size',
    theme_preview_desktop: 'Desktop',
    theme_preview_tablet: 'Tablet',
    theme_preview_mobile: 'Mobile',
    theme_preview_source_draft: 'Draft (unpublished)',
    theme_preview_status_published: 'Published',
    theme_preview_status_dirty: 'Draft',
    theme_preview_dirty: 'Unpublished changes — preview only. Publish to make them live.',
    theme_preview_publish: 'Publish',
    theme_preview_reset_draft: 'Reset draft',
    theme_preview_discard: 'Discard',
    theme_preview_refresh: 'Refresh tokens',
    theme_preview_beforeunload: 'You have unpublished theme changes. Leaving this page will discard them.',
    theme_published: 'Theme published.',
    theme_publish_failed: 'Failed to publish theme.',
    theme_draft_reset: 'Draft reset.',
    theme_discard_title: 'Discard edits?',
    theme_discard_body: 'Unpublished edits will be reverted to the last published tokens. Continue?',
    theme_discarded: 'Edits discarded.',
    // Tools & Backup
    tools_backup_title: 'Database Backup & Export',
    tools_backup_desc: 'Full backup of database (users without password hashes, roles, settings, teams, reports, audit logs), notes/content files, media metadata, page builder layout, and theme config.',
    tools_download_backup: 'Download Backup JSON',
    tools_restore_title: 'Restore / Import JSON',
    tools_restore_desc: 'Restore settings, custom roles, teams, report statuses, layout, theme, notes/content, and media metadata from a verified backup JSON. Select which sections to restore.',
    tools_restore_btn: 'Restore / Import JSON',
    tools_preview_title: 'Backup restore preview',
    tools_preview_confirm: 'Confirm restore',
    tools_section_database: 'Database (users, roles, teams, reports, audit logs)',
    tools_section_settings: 'Settings (feature flags & branding)',
    tools_section_layouts: 'Page builder layout',
    tools_section_theme: 'Theme config',
    tools_section_notes_content: 'Notes & content files',
    tools_section_media: 'Media metadata (binaries not restorable)',
    tools_health_title: 'Data Health Check',
    tools_health_desc: 'Runtime driver and required notes_data files.',
    tools_audit_title: 'Audit Logs',
    tools_audit_desc: 'Chronological record of admin, CMS, and moderation actions.',
    tools_present: 'Present',
    tools_missing: 'Missing',
    tools_audit_when: 'When',
    tools_audit_actor: 'Actor',
    tools_audit_action: 'Action',
    tools_audit_target: 'Target',
    tools_no_audit_logs: 'No audit logs yet',
    tools_audit_desc2: 'Actions performed by staff accounts will be recorded here.',
    // Settings
    settings_title: 'General Settings',
    settings_desc: 'Core branding, default language, and team invitation link configuration.',
    settings_site_title: 'Site Title',
    settings_invite_url: 'Team Invite Base URL',
    settings_logo_url: 'Site Logo URL',
    settings_favicon_url: 'Site Favicon URL',
    settings_default_lang: 'Default Language',
    settings_hi: 'Hindi (हिंदी)',
    settings_en: 'English',
    settings_save: 'Save Settings',
    // Page Builder (sub-phase 5.1)
    builder_title: 'Page Builder',
    builder_desc: 'Compose pages from widgets — drag blocks onto the canvas, arrange them, and save.',
    builder_widgets: 'Widgets',
    builder_outline: 'Outline / Layers',
    builder_canvas_empty: 'Empty canvas. Add a widget from the palette to begin composing.',
    builder_block_settings: 'Block settings',
    builder_no_selection: 'Select a block on the canvas to edit its properties.',
    builder_undo: 'Undo (Ctrl+Z)',
    builder_redo: 'Redo (Ctrl+Y)',
    builder_preview_desktop: 'Desktop',
    builder_preview_tablet: 'Tablet',
    builder_preview_mobile: 'Mobile',
    builder_save: 'Save Layout',
    builder_publish: 'Publish',
    builder_saving: 'Saving layout…',
    builder_saved: 'Layout saved.',
    builder_save_failed: 'Failed to save layout.',
    builder_published: 'Layout published.',
    builder_publish_failed: 'Failed to publish layout.',
    builder_delete: 'Delete block',
    builder_delete_confirm: 'Delete this block?',
    builder_undone: 'Undone.',
    builder_redone: 'Redone.',
    builder_block_added: 'Block added.',
    builder_block_removed: 'Block removed.',
    // Widget types (palette labels)
    widget_heading: 'Heading',
    widget_richtext: 'Rich Text',
    widget_image: 'Image',
    widget_button: 'Button',
    widget_card: 'Card',
    widget_iconlist: 'Icon List',
    widget_notice: 'Notice / Banner',
    widget_subjectgrid: 'Subject / Exam Grid',
    widget_faq: 'FAQ',
    widget_cta: 'Call to Action',
    // Block property labels
    prop_text: 'Text',
    prop_title: 'Title',
    prop_body: 'Body',
    prop_level: 'Level',
    prop_align: 'Align',
    prop_url: 'Link URL',
    prop_alt: 'Alt Text',
    prop_width: 'Width',
    prop_loading: 'Loading',
    loading_lazy: 'Lazy',
    loading_eager: 'Eager',
    // Page Builder (sub-phase 5.4 — draft, preview, publish)
    builder_status_draft: 'Draft',
    builder_status_published: 'Published',
    builder_status_scheduled: 'Scheduled',
    builder_preview: 'Preview',
    builder_preview_title: 'Preview — {page}',
    builder_revisions: 'Revision History',
    builder_revision_none: 'No revisions yet.',
    builder_restore: 'Restore this revision',
    builder_restore_confirm: 'Restore this revision? It will become a new draft.',
    builder_publish_confirm_title: 'Publish layout?',
    builder_publish_confirm_body: 'Publishing makes this layout live on the site. Continue?',
    builder_publishing: 'Publishing…',
    builder_conflict_title: 'Layout changed',
    builder_conflict_body: 'Another session modified this layout. Reload to resolve, or overwrite anyway.',
    builder_overwrite: 'Overwrite anyway',
    builder_reload: 'Reload layout',
    builder_last_saved: 'Last saved',
    // Templates (sub-phase 5.5)
    builder_template_name: 'Template name',
    builder_template_category: 'Category',
    builder_template_description: 'Description',
    builder_template_save: 'Save as template',
    builder_template_apply: 'Apply template',
    builder_template_delete: 'Delete template',
    builder_template_list: 'Template Library',
    builder_template_no_templates: 'No templates yet.',
    builder_template_apply_confirm: 'Apply this template? It will replace the current layout.',
    builder_template_creating: 'Creating template…',
    builder_template_saved: 'Template saved.',
    builder_template_deleted: 'Template deleted.',
    builder_template_import: 'Import template',
    builder_template_export: 'Export template',
    // Consistent rendering (sub-phase 5.6)
    builder_render: 'Render',
    builder_render_fallback: 'Fallback render',
    builder_render_consistent: 'Consistent rendering',
    builder_unsuported_widget: 'Unsupported widget',
    builder_fallback_div: 'Fallback div',
    // Builder quality (sub-phase 5.7)
    builder_contrast_check: 'Contrast check',
    builder_reduced_motion: 'Reduced motion',
    builder_accessible_heading: 'Accessible heading',
    builder_keyboard_nav: 'Keyboard navigation',
    builder_contrast_passed: 'Contrast passed',
    builder_contrast_failed: 'Contrast failed',
    builder_reduced_on: 'Reduced motion enabled',
    builder_reduced_off: 'Reduced motion disabled',
    prop_variant: 'Variant',
    prop_kind: 'Notice type',
    prop_message: 'Message',
    prop_question: 'Question',
    prop_answer: 'Answer',
    prop_button_text: 'Button text',
    prop_class: 'Class',
    prop_subject: 'Subject',
    prop_items: 'Items (comma-separated)',
    prop_caption: 'Caption',
    prop_footer: 'Footer',
    prop_cols: 'Columns',
    align_left: 'Left',
    align_center: 'Center',
    align_right: 'Right',
    variant_primary: 'Primary',
    variant_outline: 'Outline',
    variant_ghost: 'Ghost',
    notice_info: 'Info',
    notice_warn: 'Warning',
    notice_danger: 'Danger',
    notice_success: 'Success',
    // Auth Gate
    auth_setup_title: 'First-Run Super Admin Setup',
    auth_setup_desc: 'No Super Admin exists yet. Create the owner account to lock this setup form.',
    auth_full_name: 'Full Name',
    auth_email: 'Email Address',
    auth_password: 'Password (min 10 characters)',
    auth_setup_token: 'Setup Token',
    auth_claim: 'Claim Super Admin',
    auth_signin_title: 'Sign in to AbhyasOS Admin',
    auth_signin_desc: 'Use any authorized staff account to access content, exams, users, and settings.',
    auth_login_email: 'Email Address',
    auth_login_password: 'Password',
    auth_login_btn: 'Log In',
    saving: 'Saving…',
    field_required: 'This field is required.',
  },
  hi: {
    groups: { Overview: 'अवलोकन', Content: 'सामग्री', Community: 'समुदाय', System: 'सिस्टम' },
    newBtn: 'नया',
    quick_chapters: 'अध्याय नोट्स संपादित करें',
    quick_mcqs: 'MCQ बैंक टैग करें',
    quick_feeds: 'सूचना प्रकाशित करें',
    quick_teams: 'नया टीम टेस्ट',
    cmd_palette_title: 'कमांड पैलेट',
    cmd_palette_desc: 'अध्याय, उपयोगकर्ता, सेटिंग्स, सूचनाएं और प्रशासनिक कार्यों पर तेज़ी से जाएं',
    cmd_palette_empty: 'कोई मेल खाता प्रशासनिक अनुभाग नहीं',
    ready: 'तैयार',
    signIn: 'साइन इन',
    logOut: 'लॉग आउट',
    visitPortal: 'पोर्टल देखें',
    breadcrumbPrefix: 'एडमिन /',
    users_status_active: 'सक्रिय',
    users_status_suspended: 'निलंबित',
    confirm_btn: 'पुष्टि करें',
    theme_system: 'सिस्टम',
    theme_light: 'हल्का',
    theme_dark: 'गहरा',
    tbl_code: 'कोड',
    tbl_team_name: 'टीम नाम',
    tbl_track: 'ट्रैक',
    tbl_members: 'सदस्य',
    btn_edit: 'संपादित करें',
    btn_delete: 'हटाएं',
    btn_open: 'खोलें',
    btn_manage: 'प्रबंधित करें',
    btn_password: 'पासवर्ड',
    btn_reset: 'रीसेट',
    btn_retry: 'पुनः प्रयास करें',
    users_table_user: 'उपयोगकर्ता',
    users_table_email: 'ईमेल',
    users_table_status: 'स्थिति',
    users_portal_user: 'पोर्टल उपयोगकर्ता',
    mcq_options_hi: 'विकल्प (हिन्दी)',
    mcq_options_en: 'विकल्प (अंग्रेज़ी)',
    tax_topic_id: 'विषय आईडी',
    tax_topic_code: 'विषय कोड',
    tax_remove: 'हटाएं',
    tax_add_subtopic: '+ उप-विषय',
    tax_move_up: 'ऊपर ले जाएं',
    tax_move_down: 'नीचे ले जाएं',
    tax_order_updated: 'विषय क्रम अपडेट किया गया.',
    cms_no_chapters: 'कोई मेल खाता अध्याय नहीं',
    cms_chars: 'वर्ण',
    pg_prev: 'पिछला',
    pg_next: 'अगला',
    // KPI labels (wpGlanceGrid)
    kpi_total_students: 'कुल छात्र',
    kpi_active_teachers: 'सक्रिय शिक्षक',
    kpi_indexed_chapters: 'अनुक्रमित अध्याय',
    kpi_today_quizzes: 'आज के क्विज़ प्रयास',
    kpi_total_quizzes: 'कुल क्विज़ प्रयास',
    kpi_pending_reports: 'लंबित रिपोर्टें',
    kpi_active_teams: 'सक्रिय टीमें',
    kpi_avg_accuracy: 'औसत सटीकता',
    kpi_notices: 'कुल सूचनाएं',
    // Dashboard panel labels
    dashboard_panel_quick_notice: 'त्वरित सूचना',
    dashboard_panel_recent_activity: 'हाल की गतिविधि',
    dashboard_panel_recent_activity_desc: 'एडमिन, सीएमएस और मॉडरेशन क्रियाएं।',
    dashboard_panel_pending_reports: 'लंबित रिपोर्टें',
    dashboard_panel_pending_reports_desc: 'मॉडरेशन की प्रतीक्षा में झंडाबद्ध प्रश्न और गलतियां।',
    dashboard_order_label: 'पैनल क्रम',
    dashboard_reorder_title: 'पैनल पुन: क्रमित करें',
    dashboard_order_updated: 'पैनल क्रम सहेजा गया।',
    // Dashboard
    dashboard_quick_notice: 'त्वरित सूचना',
    dashboard_quick_notice_desc: 'आधिकारिक बीएसईबी, नीट, या जेईई अपडेट सीधे छात्र फीड्स पर प्रकाशित करें।',
    dashboard_notice_title: 'सूचना शीर्षक',
    dashboard_category: 'श्रेणी',
    dashboard_circular_no: 'परिपत्र संख्या',
    dashboard_official_url: 'आधिकारिक URL',
    dashboard_summary: 'सारांश',
    dashboard_publish_notice: 'सूचना प्रकाशित करें',
    dashboard_recent_activity: 'हाल की गतिविधि',
    dashboard_audit_logs: 'ऑडिट लॉग',
    dashboard_pending_reports: 'लंबित रिपोर्टें',
    dashboard_review_all: 'सभी समीक्षा करें',
    // Chapters & Notes CMS
    cms_class: 'कक्षा',
    cms_subject: 'विषय',
    cms_find_chapter: 'अध्याय खोजें',
    cms_chapter: 'अध्याय',
    cms_load_chapter: 'अध्याय लोड करें',
    cms_title_en: 'शीर्षक (अंग्रेज़ी)',
    cms_title_hi: 'शीर्षक (हिन्दी)',
    cms_publish_status: 'प्रकाशन स्थिति',
    cms_status_published: 'प्रकाशित',
    cms_status_draft: 'ड्राफ़्ट',
    cms_status_in_review: 'समीक्षा में',
    cms_status_approved: 'स्वीकृत',
    cms_status_scheduled: 'निर्धारित',
    cms_status_archived: 'संग्रहीत',
    cms_status_trash: 'कचरा',
    cms_publish_at: 'प्रकाशन समय',
    cms_overview: 'अध्याय अवलोकन',
    cms_lang_hi: 'प्राथमिक / हिन्दी एचटीएमएल',
    cms_lang_en: 'अंग्रेज़ी एचटीएमएल',
    cms_view_write: 'लिखें',
    cms_view_split: 'विभाजित',
    cms_view_preview: 'पूर्वावलोकन',
    cms_rte_bold: 'बोल्ड',
    cms_rte_italic: 'इटैलिक',
    cms_rte_h2: 'शीर्षक 2',
    cms_rte_h3: 'शीर्षक 3',
    cms_rte_formula: 'सूत्र',
    cms_rte_callout: 'कॉलआउट',
    cms_rte_list: 'बुलेट सूची',
    cms_rte_table: 'तालिका',
    cms_rte_link: 'लिंक',
    cms_rte_image: 'छवि',
    cms_rte_format_html: 'एचटीएमएल प्रारूपित करें',
    cms_save_notes: 'अध्याय नोट्स सहेजें',
    cms_taxonomy: 'विषय टैक्सोनॉमी संपादक',
    cms_taxonomy_desc: 'विषय कार्ड और जेसन नोट्स और एमसीक्यू फ़िल्टरिंग के लिए द्वि-दिशात्मक सिंक',
    cms_add_topic: 'विषय जोड़ें',
    cms_raw_taxonomy: 'कच्चा टैक्सोनॉमी जेसन',
    cms_raw_taxonomy_desc: 'पूरा विषय टैक्सोनॉमी जेसन',
    cms_validate_format: 'सत्यापित और प्रारूपित करें',
    cms_save_taxonomy: 'टैक्सोनॉमी सहेजें',
    // MCQ Bank
    mcq_load: 'लोड करें',
    mcq_add: 'एमसीक्यू जोड़ें',
    mcq_import: 'आयात करें',
    mcq_csv: 'सीएसवी',
    mcq_json: 'जेसन',
    mcq_save_tags: 'टैग सहेजें',
    mcq_save_all: 'पूरा अध्याय सहेजें',
    mcq_tier_all: 'सभी',
    mcq_tier_foundation: 'फाउंडेशन',
    mcq_tier_board: 'बोर्ड',
    mcq_tier_neet: 'नीट',
    mcq_tier_jee: 'जेईई',
    mcq_bulk_topic: 'विषय आईडी लागू करें...',
    mcq_bulk_tier: 'स्तर लागू करें...',
    mcq_bulk_apply: 'चयनित पर लागू करें',
    mcq_bulk_clear: 'साफ़ करें',
    mcq_question_hi: 'प्रश्न (हिन्दी)',
    mcq_question_en: 'प्रश्न (अंग्रेज़ी)',
    mcq_options_bilingual: 'द्विभाषी विकल्प ए–डी (सही उत्तर के लिए रेडियो चुनें — एचआई और एन में सिंक)',
    mcq_explanation_hi: 'व्याख्या (हिन्दी)',
    mcq_explanation_en: 'व्याख्या (अंग्रेज़ी)',
    mcq_topic: 'विषय (विषयआईडी)',
    mcq_delete: 'एमसीक्यू हटाएं',
    mcq_save: 'एमसीक्यू सहेजें',
    // Media & Ebooks
    media_upload_title: 'मीडिया या आरेख अपलोड करें',
    media_upload_desc: 'अनुमत: पीडीएफ, पीएनजी, जेपीजी, जेपीईजी, वेबपी 5 एमबी तक।',
    media_choose_file: 'पीडीएफ या छवि फ़ाइल चुनें',
    media_no_file: 'कोई फ़ाइल नहीं चुनी गई',
    media_upload_btn: 'फ़ाइल अपलोड करें',
    media_uploaded_assets: 'अपलोड की गई संपत्तियां',
    media_all_folders: 'सभी फ़ोल्डर',
    media_no_match: 'कोई मिलान वाली फ़ाइल नहीं',
    media_search_placeholder: 'फ़ाइलें, फ़ोल्डर या एक्सटेंशन खोजें',
    media_ebook_title: 'आधिकारिक ईबुक प्रविष्टि',
    media_ebook_desc: 'आधिकारिक_ईबुक्स.जेसन में पाठ्यपुस्तक अध्याय लिंक जोड़ें या अपडेट करें।',
    media_chapter_no: 'अध्याय #',
    media_title_en: 'शीर्षक (अंग्रेज़ी)',
    media_title_hi: 'शीर्षक (हिन्दी)',
    media_url_en: 'अंग्रेज़ी पीडीएफ यूआरएल',
    media_url_hi: 'हिन्दी पीडीएफ यूआरएल',
    media_save_ebook: 'ईबुक प्रविष्टि सहेजें',
    media_ebook_chapters: 'आधिकारिक ईबुक अध्याय',
    media_en_pdf: 'एन पीडीएफ',
    media_hi_pdf: 'एचआई पीडीएफ',
    media_edit: 'संपादित करें',
    // Feeds & Notices
    feeds_title: 'प्रकाशित सूचनाएं',
    feeds_desc: 'बीएसईबी_2027_नोटिसेस.जेसन से सिंक की गई आधिकारिक घोषणाएं।',
    feeds_new: 'नई सूचना',
    feeds_edit: 'संपादित करें',
    feeds_delete: 'हटाएं',
    feeds_source: 'स्रोत',
    // Teams & Batches
    teams_title: 'सक्रिय टीमें और बैच',
    teams_desc: 'कक्षाओं में समूह परीक्षण समूह और आमंत्रण कोड।',
    teams_new: 'नई टीम / बैच',
    teams_hub: 'टीम हब',
    teams_team_name: 'टीम / बैच नाम',
    teams_max_members: 'अधिकतम सदस्य',
    teams_save: 'टीम सहेजें',
    // Users & Roles
    users_all_roles: 'सभी भूमिकाएं',
    users_matrix_title: 'भूमिका और क्षमता मैट्रिक्स',
    users_matrix_desc: 'अंतर्निहित अनुमतियाँ प्रबंधित करें और कस्टम स्टाफ भूमिकाएँ बनाएं या क्लोन करें।',
    users_new_role: 'नई कस्टम भूमिका',
    users_role_key: 'भूमिका कुंजी',
    users_display_name: 'प्रदर्शन नाम',
    users_clone_from: 'क्षमताओं को क्लोन करें (वैकल्पिक)',
    users_capabilities: 'क्षमताएं',
    users_clone_placeholder: 'नीचे कस्टम चेकबॉक्स',
    users_clone_label: 'क्लोन करें:',
    users_table_role: 'भूमिका',
    users_table_type: 'प्रकार',
    users_table_caps: 'क्षमताएं',
    users_table_actions: 'क्रियाएं',
    users_type_system: 'सिस्टम',
    users_type_custom: 'कस्टम',
    users_no_admin_access: 'कोई एडमिन एक्सेस नहीं',
    users_manage_user: 'उपयोगकर्ता प्रबंधित करें',
    users_assigned_role: 'निर्दिष्ट भूमिका',
    users_suspend_account: 'खाता निलंबित करें',
    users_suspend_desc: 'हटाए जाने तक साइन-इन और पोर्टल एक्सेस ब्लॉक करता है',
    users_suspend_reason: 'निलंबन कारण',
    users_cancel: 'रद्द करें',
    users_save_changes: 'परिवर्तन सहेजें',
    users_reset_pw: 'उपयोगकर्ता पासवर्ड रीसेट करें',
    users_new_pw: 'नया पासवर्ड (8–128 वर्ण)',
    users_update_pw: 'पासवर्ड अपडेट करें',
    users_add_user: 'नया उपयोगकर्ता जोड़ें',
    users_add_user_desc: 'सीधे छात्र या स्टाफ खाता बनाएं।',
    users_full_name: 'पूरा नाम',
    users_email: 'ईमेल पता',
    users_password: 'पासवर्ड (8–128 वर्ण)',
    users_role: 'भूमिका',
    users_class: 'कक्षा',
    users_board: 'बोर्ड',
    users_create_user: 'उपयोगकर्ता बनाएं',
    users_student: 'छात्र',
    users_edit_notice: 'सूचना संपादित करें',
    users_notice_desc: 'आधिकारिक परिपत्र या सूचना विवरण अपडेट करें।',
    users_notice_title_en: 'शीर्षक (अंग्रेज़ी)',
    users_notice_title_hi: 'शीर्षक (हिन्दी)',
    users_notice_category: 'श्रेणी',
    users_notice_circular: 'परिपत्र संख्या',
    users_notice_issued: 'जारी तिथि',
    users_notice_url: 'आधिकारिक URL',
    users_notice_summary: 'सारांश',
    users_save_notice: 'सूचना सहेजें',
    teams_modal_title: 'नई टीम / बैच',
    teams_modal_desc: 'समूह ट्रैक, स्तर और क्षमता कॉन्फ़िगर करें।',
    teams_modal_team_name: 'टीम / बैच नाम',
    teams_modal_class: 'कक्षा',
    teams_modal_subject: 'विषय',
    teams_modal_tier: 'स्तर',
    teams_modal_max_members: 'अधिकतम सदस्य',
    teams_confirm_title: 'क्रिया की पुष्टि करें',
    image_modal_title: 'छवि या आरेख डालें',
    image_modal_desc: 'एक छवि यूआरएल पेस्ट करें या अपलोड की गई संपत्तियों में से चुनें।',
    image_url: 'छवि यूआरएल',
    image_alt: 'वैकल्पिक पाठ / शीर्षक',
    image_pick: 'अपलोड की गई संपत्तियों से चुनें',
    image_insert: 'छवि डालें',
    import_modal_title: 'एमसीक्यू आयात करें (सीएसवी / जेसन)',
    import_modal_desc: 'एक फ़ाइल अपलोड करें या जेसन सरणी / सीएसवी पेस्ट करें जिसमें हेडर हों: प्रश्न, प्रश्नएन, विकल्पए..विकल्पडी, विकल्पएएन..विकल्पडीएन, सहीसूचकांक, व्याख्या, व्याख्याएन, विषयआईडी, स्तर।',
    import_choose_file: 'सीएसवी या जेसन फ़ाइल चुनें',
    import_paste: 'या सीएसवी / जेसन सामग्री पेस्ट करें',
    import_mode: 'आयात मोड',
    import_mode_append: 'मौजूदा अध्याय एमसीक्यू में जोड़ें',
    import_mode_replace: 'सभी अध्याय एमसीक्यू बदलें',
    import_btn: 'एमसीक्यू आयात करें',
    // Reports
    reports_pending: 'लंबित',
    reports_all: 'सभी',
    reports_approved: 'स्वीकृत',
    reports_resolved: 'हल किया गया',
    reports_rejected: 'अस्वीकृत',
    reports_refresh: 'ताज़ा करें',
    reports_no_reports: 'कोई रिपोर्ट नहीं मिली',
    // Content Quality Checks (उप-चरण 7.1)
    content_checks_title: 'सामग्री गुणवत्ता जाँच',
    content_checks_desc: 'अध्याय जेसनों का स्वचालित सत्यापन: स्कीमा, अनिवार्य फ़ील्ड, मीडिया यूआरएल, डुप्लीकेट आईडी, अनुवाद और असुरक्षित मार्कअप।',
    content_checks_run: 'जाँच चलाएं',
    content_checks_refresh: 'ताज़ा करें',
    content_checks_file: 'फ़ाइल',
    content_checks_class: 'कक्षा',
    content_checks_subject: 'विषय',
    content_checks_chapter: 'अध्याय',
    content_checks_status: 'स्थिति',
    content_checks_passed: 'पास हुआ',
    content_checks_failed: 'विफल',
    content_checks_issues: 'समस्याएं',
    content_checks_no_issues: 'कोई समस्या नहीं',
    content_checks_empty: 'कोई अध्याय नहीं मिला',
    content_checks_empty_desc: 'चयनित फ़िल्टर से कोई भी अध्याय जेसन मेल नहीं खाता। कोई अन्य विषय, कक्षा या गंभीरता आज़माएं।',
    content_checks_severity_all: 'सभी',
    content_checks_severity_error: 'त्रुटियां',
    content_checks_severity_warning: 'चेतावनियां',
    content_checks_summary_total: 'कुल अध्याय',
    content_checks_summary_checked: 'जाँचे गए',
    content_checks_summary_passed: 'पास हुए',
    content_checks_summary_failed: 'विफल',
    content_checks_summary_errors: 'त्रुटियां',
    content_checks_summary_warnings: 'चेतावनियां',
    content_checks_check_json: 'जेसन वैध',
    content_checks_check_required: 'अनिवार्य फ़ील्ड',
    content_checks_check_media: 'मीडिया यूआरएल',
    content_checks_check_dup_ids: 'डुप्लीकेट आईडी',
    content_checks_check_translations: 'अनुवाद',
    content_checks_check_markup: 'सुरक्षित मार्कअप',
    content_checks_code_json_invalid: 'अमान्य जेसन',
    content_checks_code_missing_required_field: 'अनिवार्य फ़ील्ड गायब',
    content_checks_code_broken_media_url: 'मीडिया फ़ाइल गायब',
    content_checks_code_duplicate_chapter_id: 'डुप्लीकेट अध्याय आईडी',
    content_checks_code_duplicate_mcq_id: 'डुप्लीकेट एमसीक्यू आईडी',
    content_checks_code_empty_translation_en: 'अंग्रेज़ी अनुवाद गायब',
    content_checks_code_empty_translation_hi: 'हिन्दी अनुवाद गायब',
    content_checks_code_unsupported_markup: 'असुरक्षित मार्कअप',
    content_checks_audit_ran: 'सामग्री गुणवत्ता जाँच चलाई गई।',
    // Appearance & Feature Flags
    appearance_title: 'स्वरूप और फीचर फ़्लैग',
    appearance_desc: 'बैनर, अतिथि पूर्वावलोकन एक्सेस और डिफ़ॉल्ट सीबीटी परीक्षा पैरामीटर नियंत्रित करें।',
    appearance_maintenance: 'रखरखाव मोड',
    appearance_maintenance_desc: 'शिक्षार्थी पृष्ठों पर रखरखाव बैनर दिखाएं',
    appearance_countdown: 'परीक्षा उलटी गिनती बैनर',
    appearance_countdown_desc: 'पोर्टल होम पर आगामी बीएसईबी/नीट/जेईई उलटी गिनती प्रदर्शित करें',
    appearance_guest: 'अतिथि नोट्स और क्विज़ पूर्वावलोकन',
    appearance_guest_desc: 'आगंतुकों को साइन इन करने से पहले नोट्स पढ़ने और क्विज़ आज़माने की अनुमति दें',
    appearance_countdown_text_en: 'उलटी गिनती बैनर पाठ (अंग्रेज़ी)',
    appearance_countdown_text_hi: 'उलटी गिनती बैनर पाठ (हिन्दी)',
    appearance_countdown_date: 'उलटी गिनती लक्ष्य तिथि',
    appearance_theme: 'डिफ़ॉल्ट थीम',
    appearance_cbt_tier: 'डिफ़ॉल्ट सीबीटी स्तर',
    appearance_cbt_count: 'डिफ़ॉल्ट सीबीटी प्रश्न संख्या',
    appearance_save: 'फीचर फ़्लैग सहेजें',
    // Design Tokens (Phase 6.1)
    theme_tokens_title: 'डिज़ाइन टोकन',
    theme_tokens_desc: 'नामित, संस्करणबद्ध डिज़ाइन टोकन रंग, टाइपोग्राफी, स्पेसिंग, त्रिज्या, छाया और लेआउट के लिए. site_settings में संग्रहीत और CSS कस्टम गुण (--tt-*) के रूप में उपभोग्य.',
    theme_tokens_server_authoritative: 'सर्वर प्राधिकारी रहता है: मान सहेजने से पहले मान्य और साफ़ किए जाते हैं.',
    theme_tokens_not_saved_yet: 'अभी तक कोई टोकन संग्रहीत नहीं — बंडल डिफ़ॉल्ट दिखाए गए हैं. परिवर्तन सहेजने के लिए सेव करें.',
    theme_tokens_token: 'टोकन',
    theme_tokens_type: 'प्रकार',
    theme_tokens_value: 'मूल्य',
    theme_tokens_default: 'डिफ़ॉल्ट',
    theme_tokens_reset_one: 'डिफ़ॉल्ट पर रीसेट करें',
    theme_tokens_reset_all: 'सभी को डिफ़ॉल्ट पर रीसेट करें',
    theme_tokens_save: 'ड्राफ़्ट सहेजें',
    theme_tokens_save_hint: 'संपादन एक अनप्रकाशित ड्राफ़्ट के रूप में सहेजे जाते हैं. लाइव करने के लिए प्रकाशित करें.',
    theme_tokens_save_no_cap: 'टोकन संपादित करने के लिए settings.save क्षमता (manage_options) की आवश्यकता है.',
    theme_tokens_invalid: 'सहेजने से पहले हाइलाइट त्रुटियों को ठीक करें.',
    theme_tokens_saved: 'ड्राफ़्ट सहेजा गया.',
    theme_tokens_inherit: 'डिफ़ॉल्ट प्राप्त करें',
    theme_tokens_reset_confirm: 'सभी टोकन को बंडल डिफ़ॉल्ट पर रीसेट करें? परिवर्तन सहेजने तक संग्रहीत नहीं किए जाते.',
    theme_tokens_source_stored: 'सेटिंग्स में संग्रहीत',
    theme_tokens_source_defaults: 'बंडल डिफ़ॉल्ट',
    // Design Tokens live preview (Phase 6.2)
    theme_preview_title: 'लाइव पूर्वावलोकन',
    theme_preview_desc: 'ड्राफ़्ट संपादन केवल इस पूर्वावलोकन पर लागू होते हैं. प्रकाशित थीम तब तक अपरिवर्तित रहती है जब तक आप प्रकाशित नहीं करते.',
    theme_preview_size: 'पूर्वावलोकन आकार',
    theme_preview_desktop: 'डेस्कटॉप',
    theme_preview_tablet: 'टैबलेट',
    theme_preview_mobile: 'मोबाइल',
    theme_preview_source_draft: 'ड्राफ़्ट (अप्रकाशित)',
    theme_preview_status_published: 'प्रकाशित',
    theme_preview_status_dirty: 'ड्राफ़्ट',
    theme_preview_dirty: 'अप्रकाशित परिवर्तन — केवल पूर्वावलोकन. लाइव करने के लिए प्रकाशित करें.',
    theme_preview_publish: 'प्रकाशित करें',
    theme_preview_reset_draft: 'ड्राफ़्ट रीसेट करें',
    theme_preview_discard: 'त्यागें',
    theme_preview_refresh: 'टोकन रीफ़्रेश करें',
    theme_preview_beforeunload: 'आपके पास अप्रकाशित थीम परिवर्तन हैं. इस पृष्ठ को छोड़ने पर वे त्याग दिए जाएंगे.',
    theme_published: 'थीम प्रकाशित की गई.',
    theme_publish_failed: 'थीम प्रकाशित करने में विफल.',
    theme_draft_reset: 'ड्राफ़्ट रीसेट किया गया.',
    theme_discard_title: 'संपादन त्यागें?',
    theme_discard_body: 'अप्रकाशित संपादन अंतिम प्रकाशित टोकन पर वापस आ जाएंगे. जारी रखें?',
    theme_discarded: 'संपादन त्याग दिए गए.',
    // Tools & Backup
    tools_backup_title: 'डेटाबेस बैकअप और निर्यात',
    tools_backup_desc: 'पूरा बैकअप: डेटाबेस (उपयोगकर्ता बिना पासवर्ड हैश, भूमिकाएँ, सेटिंग्स, टीमें, रिपोर्ट, ऑडिट लॉग), नोट्स/सामग्री फ़ाइलें, मीडिया मेटाडेटा, पेज बिल्डर लेआउट और थीम कॉन्फ़िग।',
    tools_download_backup: 'बैकअप जेसन डाउनलोड करें',
    tools_restore_title: 'बहाल करें / जेसन आयात करें',
    tools_restore_desc: 'सत्यापित बैकअप जेसन से सेटिंग्स, कस्टम भूमिकाएँ, टीमें, रिपोर्ट स्थितियाँ, लेआउट, थीम, नोट्स/सामग्री और मीडिया मेटाडेटा बहाल करें। बहाल करने वाले अनुभाग चुनें।',
    tools_restore_btn: 'बहाल करें / जेसन आयात करें',
    tools_preview_title: 'बैकअप बहाली पूर्वावलोकन',
    tools_preview_confirm: 'बहाली की पुष्टि करें',
    tools_section_database: 'डेटाबेस (उपयोगकर्ता, भूमिकाएँ, टीमें, रिपोर्ट, ऑडिट लॉग)',
    tools_section_settings: 'सेटिंग्स (फीचर फ़्लैग और ब्रांडिंग)',
    tools_section_layouts: 'पेज बिल्डर लेआउट',
    tools_section_theme: 'थीम कॉन्फ़िग',
    tools_section_notes_content: 'नोट्स और सामग्री फ़ाइलें',
    tools_section_media: 'मीडिया मेटाडेटा (बाइनरी बहाल नहीं किए जा सकते)',
    tools_health_title: 'डेटा स्वास्थ्य जांच',
    tools_health_desc: 'रनटाइम ड्राइवर और आवश्यक नोट्स_डेटा फ़ाइलें।',
    tools_audit_title: 'ऑडिट लॉग',
    tools_audit_desc: 'एडमिन, सीएमएस और मॉडरेशन कार्यों का कालानुक्रमिक रिकॉर्ड।',
    tools_present: 'उपस्थित',
    tools_missing: 'गायब',
    tools_audit_when: 'कब',
    tools_audit_actor: 'अभिनेता',
    tools_audit_action: 'क्रिया',
    tools_audit_target: 'लक्ष्य',
    tools_no_audit_logs: 'अभी तक कोई ऑडिट लॉग नहीं',
    tools_audit_desc2: 'कर्मचारी खातों द्वारा किए गए कार्यों को यहाँ दर्ज किया जाएगा।',
    // Settings
    settings_title: 'सामान्य सेटिंग्स',
    settings_desc: 'मूल ब्रांडिंग, डिफ़ॉल्ट भाषा और टीम आमंत्रण लिंक कॉन्फ़िगरेशन।',
    settings_site_title: 'साइट शीर्षक',
    settings_invite_url: 'टीम आमंत्रण आधार यूआरएल',
    settings_logo_url: 'साइट लोगो यूआरएल',
    settings_favicon_url: 'साइट फ़ेविकॉन यूआरएल',
    settings_default_lang: 'डिफ़ॉल्ट भाषा',
    settings_hi: 'हिन्दी (हिन्दी)',
    settings_en: 'अंग्रेज़ी',
    settings_save: 'सेटिंग्स सहेजें',
    // Page Builder (sub-phase 5.1)
    builder_title: 'पेज बिल्डर',
    builder_desc: 'विजेट्स से पेज बनाएं — ब्लॉक्स को कैनवस पर खींचें, व्यवस्थित करें और सहेजें।',
    builder_widgets: 'विजेट',
    builder_outline: 'रूपरेखा / परतें',
    builder_canvas_empty: 'खाली कैनवस. रचना शुरू करने के लिए पैलेट से एक विजेट जोड़ें।',
    builder_block_settings: 'ब्लॉक सेटिंग्स',
    builder_no_selection: 'गुण संपादित करने के लिए कैनवस पर कोई ब्लॉक चुनें।',
    builder_undo: 'पूर्ववत करें (Ctrl+Z)',
    builder_redo: 'फिर से करें (Ctrl+Y)',
    builder_preview_desktop: 'डेस्कटॉप',
    builder_preview_tablet: 'टैबलेट',
    builder_preview_mobile: 'मोबाइल',
    builder_save: 'लेआउट सहेजें',
    builder_publish: 'प्रकाशित करें',
    builder_saving: 'लेआउट सहेजा जा रहा है…',
    builder_saved: 'लेआउट सहेजा गया।',
    builder_save_failed: 'लेआउट सहेजने में विफल।',
    builder_published: 'लेआउट प्रकाशित किया गया।',
    builder_publish_failed: 'प्रकाशित करने में विफल।',
    builder_delete: 'ब्लॉक हटाएं',
    builder_delete_confirm: 'इस ब्लॉक को हटाएं?',
    builder_undone: 'पूर्ववत किया गया।',
    builder_redone: 'फिर से किया गया।',
    builder_block_added: 'ब्लॉक जोड़ा गया।',
    builder_block_removed: 'ब्लॉक हटाया गया।',
    // Widget types (palette labels)
    widget_heading: 'शीर्षक',
    widget_richtext: 'रिच टेक्स्ट',
    widget_image: 'छवि',
    widget_button: 'बटन',
    widget_card: 'कार्ड',
    widget_iconlist: 'आइकन सूची',
    widget_notice: 'सूचना / बैनर',
    widget_subjectgrid: 'विषय / परीक्षा ग्रिड',
    widget_faq: 'एफएक्यू',
    widget_cta: 'कार्रवाई का आह्वान',
    // Block property labels
    prop_text: 'पाठ',
    prop_title: 'शीर्षक',
    prop_body: 'मुख्य भाग',
    prop_level: 'स्तर',
    prop_align: 'संरेखण',
    prop_url: 'लिंक यूआरएल',
    prop_alt: 'वैकल्पिक पाठ',
    prop_width: 'चौड़ाई',
    prop_loading: 'लोडिंग',
    loading_lazy: 'लेजी',
    loading_eager: 'तुरंत',
    // Page Builder (sub-phase 5.4 — ड्राफ़्ट, पूर्वावलोकन, प्रकाशित करें)
    builder_status_draft: 'ड्राफ़्ट',
    builder_status_published: 'प्रकाशित',
    builder_status_scheduled: 'अनुसूचित',
    builder_preview: 'पूर्वावलोकन',
    builder_preview_title: 'पूर्वावलोकन — {page}',
    builder_revisions: 'संशोधन इतिहास',
    builder_revision_none: 'अभी तक कोई संशोधन नहीं।',
    builder_restore: 'इस संशोधन को बहाल करें',
    builder_restore_confirm: 'इस संशोधन को बहाल करें? यह एक नया ड्राफ़्ट बनेगा।',
    builder_publish_confirm_title: 'लेआउट प्रकाशित करें?',
    builder_publish_confirm_body: 'प्रकाशित करने पर यह लेआउट साइट पर लाइव हो जाएगा। जारी रखें?',
    builder_publishing: 'प्रकाशित किया जा रहा है…',
    builder_conflict_title: 'लेआउट बदल गया',
    builder_conflict_body: 'एक अन्य सत्र ने इस लेआउट को संशोधित किया है। समाधान करने के लिए पुनः लोड करें, या फिर भी ओवरराइट करें।',
    builder_overwrite: 'फिर भी ओवरराइट करें',
    builder_reload: 'लेआउट पुनः लोड करें',
    builder_last_saved: 'अंतिम सहेजा गया',
    // Templates (sub-phase 5.5)
    builder_template_name: 'टेम्पलेट नाम',
    builder_template_category: 'श्रेणी',
    builder_template_description: 'विवरण',
    builder_template_save: 'टेम्पलेट के रूप में सहेजें',
    builder_template_apply: 'टेम्पलेट लागू करें',
    builder_template_delete: 'टेम्पलेट हटाएं',
    builder_template_list: 'टेम्पलेट लाइब्रेरी',
    builder_template_no_templates: 'नहीं टेम्पलेट अभी तक।',
    builder_template_apply_confirm: 'इस टेम्पलेट को लागू करें? यह वर्तमान लेआउट को बदल देगा।',
    builder_template_creating: 'टेम्पलेट बनाया जा रहा है…',
    builder_template_saved: 'टेम्पलेट सहेजा गया।',
    builder_template_deleted: 'टेम्पलेट हटाया गया।',
    builder_template_import: 'टेम्पलेट आयात करें',
    builder_template_export: 'टेम्पलेट निर्यात करें',
    // Consistent rendering (sub-phase 5.6)
    builder_render: 'रेंडर करें',
    builder_render_fallback: 'फॉलबैक प्रदर्शन',
    builder_render_consistent: 'संगत रेंडरिंग',
    builder_unsuported_widget: 'असमर्थ विजेट',
    builder_fallback_div: 'फ़ॉलबैक DIV',
    // Builder quality (sub-phase 5.7)
    builder_contrast_check: 'कंट्रास्ट जाँच',
    builder_reduced_motion: 'कम गति',
    builder_accessible_heading: 'पहुंच योग्य शीर्षक',
    builder_keyboard_nav: 'कीबोर्ड नेविगेशन',
    builder_contrast_passed: 'कंट्रास्ट पास',
    builder_contrast_failed: 'कंट्रास्ट विफल',
    builder_reduced_on: 'कम गति सक्षम',
    builder_reduced_off: 'कम गति अक्षम',
    prop_variant: 'प्रकार',
    prop_kind: 'सूचना प्रकार',
    prop_message: 'संदेश',
    prop_question: 'प्रश्न',
    prop_answer: 'उत्तर',
    prop_button_text: 'बटन पाठ',
    prop_class: 'कक्षा',
    prop_subject: 'विषय',
    prop_items: 'आइटम (अल्पविराम से अलग करें)',
    prop_caption: 'कैप्शन',
    prop_footer: 'फुटर',
    prop_cols: 'कॉलम',
    align_left: 'बायां',
    align_center: 'केंद्र',
    align_right: 'दायां',
    variant_primary: 'प्राथमिक',
    variant_outline: 'आउटलाइन',
    variant_ghost: 'भूतिया',
    notice_info: 'जानकारी',
    notice_warn: 'चेतावनी',
    notice_danger: 'खतरा',
    notice_success: 'सफलता',
    // Auth Gate
    auth_setup_title: 'प्रथम-रन सुपर एडमिन सेटअप',
    auth_setup_desc: 'अभी तक कोई सुपर एडमिन मौजूद नहीं है। इस सेटअप फॉर्म को लॉक करने के लिए मालिक खाता बनाएं।',
    auth_full_name: 'पूरा नाम',
    auth_email: 'ईमेल पता',
    auth_password: 'पासवर्ड (न्यूनतम 10 वर्ण)',
    auth_setup_token: 'सेटअप टोकन',
    auth_claim: 'सुपर एडमिन दावा करें',
    auth_signin_title: 'अभ्यासओएस एडमिन में साइन इन करें',
    auth_signin_desc: 'सामग्री, परीक्षाओं, उपयोगकर्ताओं और सेटिंग्स तक पहुंचने के लिए कोई भी अधिकृत स्टाफ खाता उपयोग करें।',
    auth_login_email: 'ईमेल पता',
    auth_login_password: 'पासवर्ड',
    auth_login_btn: 'लॉग इन करें',
    saving: 'सहेजा जा रहा है…',
    field_required: 'यह फ़ील्ड अनिवार्य है।',
  },
};

// In-memory state (login persists via HttpOnly PHP session cookie; zero tokens in web storage)
let authToken = null;
let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || null;
let currentUser = null;
let allowedTabs = [];
let currentCaps = [];
let currentCan = {};
let allRoles = [];
let allCapabilities = [];
let activeTab = 'dashboard';
let uiLang = 'en';
try { uiLang = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

function t(key) { const d = ADMIN_I18N[uiLang] || ADMIN_I18N.en; return d[key] ?? ADMIN_I18N.en[key] ?? key; }

// Client-side mirror of the server `can(...)` action rules exposed via
// /api/admin/overview (`overview.can`). UI hide/show for individual actions
// should derive from this same set, never from a client-guessed role.
function can(action) {
  return !!currentCan[action];
}

// ---- Dashboard panel & KPI role config (sub-phase 1.5) ----
// Canonical dashboard panel ids. Default order here; admins may override via sessionStorage.
const DASHBOARD_PANELS = [
  { id: 'quick-notice', labelKey: 'dashboard_panel_quick_notice', cap: 'manage_options' },
  { id: 'recent-activity', labelKey: 'dashboard_panel_recent_activity', cap: null },   // visible to all staff
  { id: 'pending-reports', labelKey: 'dashboard_panel_pending_reports', cap: 'moderate_reports' },
];

// Canonical KPI strip cards. cap: capability required to show the card (null = always show).
const DASHBOARD_KPIS = [
  { key: 'users', labelKey: 'kpi_total_students', cap: 'manage_users' },
  { key: 'notices', labelKey: 'kpi_notices', cap: 'publish_chapters' },
  { key: 'activeTeachers', labelKey: 'kpi_active_teachers', cap: 'manage_users' },
  { key: 'indexedChapters', labelKey: 'kpi_indexed_chapters', cap: 'edit_chapters' },
  { key: 'pendingReports', labelKey: 'kpi_pending_reports', cap: 'moderate_reports' },
  { key: 'teams', labelKey: 'kpi_active_teams', cap: 'manage_teams' },
  { key: 'todayQuizzes', labelKey: 'kpi_today_quizzes', cap: 'view_analytics' },
  { key: 'avgAccuracyPct', labelKey: 'kpi_avg_accuracy', cap: 'view_analytics', pct: true },
];

const DASHBOARD_ORDER_KEY = 'admin:dashboard:panelOrder';

function loadDashboardPanelOrder() {
  try {
    const raw = sessionStorage.getItem(DASHBOARD_ORDER_KEY);
    const ids = raw ? JSON.parse(raw) : null;
    if (Array.isArray(ids) && ids.length) {
      const known = new Set(DASHBOARD_PANELS.map((p) => p.id));
      const filtered = ids.filter((id) => known.has(id));
      // Append any known panels missing from the saved order (end, default relative order).
      for (const p of DASHBOARD_PANELS) {
        if (!filtered.includes(p.id)) filtered.push(p.id);
      }
      return filtered;
    }
  } catch {
    /* ignore storage errors */
  }
  return DASHBOARD_PANELS.map((p) => p.id);
}

function persistDashboardPanelOrder(ids) {
  try {
    sessionStorage.setItem(DASHBOARD_ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* ignore storage errors */
  }
}

// Catalog state for cascading Class -> Subject -> Chapter selectors
const subjectsCache = {};
let cmsChaptersList = [];
let mcqChaptersList = [];
let cmsActiveLang = 'hi';
let cmsPreviewMode = 'katex';
let cmsChapterObj = null;
let cmsTaxSubjectKey = 'physics';
let previewTimer = null;
let ebooksCache = { subjects: {}, subjectIndex: [] };
let loadedMediaFiles = [];
let mediaTotalBytes = 0;
let mediaPage = 1;
const MEDIA_PER_PAGE = 50;
let loadedNotices = [];
let loadedTeams = [];

// MCQ editor state
let mcqChapterObj = null;
let loadedMcqs = [];
let mcqTopicsList = [];
let mcqTierFilter = '';
let mcqSearchQuery = '';
let mcqPage = 1;
const MCQ_PER_PAGE = 10;
const mcqSelectedIds = new Set();

// Users pagination & filter state
let allUsersLoaded = [];
let userRoleFilter = '';
let userStatusFilter = '';
let userPage = 1;
const USERS_PER_PAGE = 12;
let userSearchTimer = null;

// ---- Persistent List State (sessionStorage) ----
// Preserves search, filters, sorting, and pagination per panel across refresh
// and back navigation. Keyed by panel id, e.g. admin:list:users.
const LIST_STATE_PREFIX = 'admin:list:';

const ListState = {
  key(panelId) {
    return LIST_STATE_PREFIX + panelId;
  },
  save(panelId, patch) {
    try {
      const existing = this.load(panelId) || {};
      const merged = { ...existing, ...patch, updatedAt: Date.now() };
      sessionStorage.setItem(this.key(panelId), JSON.stringify(merged));
    } catch {
      /* ignore storage errors */
    }
  },
  load(panelId) {
    try {
      const raw = sessionStorage.getItem(this.key(panelId));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  clear(panelId) {
    try {
      sessionStorage.removeItem(this.key(panelId));
    } catch {
      /* ignore */
    }
  },
  clearAll() {
    try {
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && String(k).startsWith(LIST_STATE_PREFIX)) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      /* ignore */
    }
  },
};

// Pending restored list state applied before a panel's load function runs.
// Keyed by panel id; holds { search, filter, tier, page, ... }.
const listRestorePending = {};

function restoreListState(panelId) {
  const saved = ListState.load(panelId);
  if (!saved) return null;
  listRestorePending[panelId] = saved;
  return saved;
}

// Modal state
let confirmCallback = null;
let lastFocusedEl = null;

// ---- Safe DOM Helpers ----
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

function svgIcon(name, sizeClass = 'wp-svg wp-svg-sm') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', sizeClass);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const raw = ICONS[name] || ICONS.alert;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<svg xmlns="${SVG_NS}">${raw}</svg>`, 'image/svg+xml');
  Array.from(doc.documentElement.childNodes).forEach((n) => svg.appendChild(document.importNode(n, true)));
  return svg;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

// ---- Toast Notifications (success/error/loading/warn; optional retry; auto-dismiss) ----
function showToast(message, type = 'info', { retry, dismissMs } = {}) {
  const sr = document.getElementById('wpStatus');
  if (sr) sr.textContent = message;
  const region = document.getElementById('wpToastRegion');
  if (!region) return;
  const normalized = type === 'ok' ? 'success' : type;
  const iconName = normalized === 'success' ? 'check' : 'alert';
  const typeClass = {
    success: 'wp-toast--success',
    error: 'wp-toast--error',
    loading: 'wp-toast--loading',
    warn: 'wp-toast--warn',
    info: '',
  }[normalized] || '';
  const closeBtn = el('button', { type: 'button', class: 'wp-toast-close', 'aria-label': 'Dismiss' }, svgIcon('x', 'wp-svg wp-svg-sm'));
  let retryBtn = null;
  if (retry && typeof retry === 'function') {
    retryBtn = el('button', {
      type: 'button',
      class: 'wp-toast-retry',
      text: t('btn_retry'),
      onclick: (ev) => { ev.stopPropagation(); try { retry(); } catch { /* ignore */ } },
    });
  }
  const spinner = normalized === 'loading' ? el('span', { class: 'wp-spinner', 'aria-hidden': 'true' }) : null;
  const card = el('div', { class: `wp-toast ${typeClass}`.trim(), role: 'status', 'aria-live': 'polite' },
    spinner,
    svgIcon(iconName, 'wp-svg wp-svg-sm'),
    el('div', { class: 'wp-toast-msg', text: message }),
    retryBtn,
    closeBtn
  );
  const remove = () => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 220);
  };
  closeBtn.addEventListener('click', remove);
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
  if (normalized !== 'loading') {
    setTimeout(remove, dismissMs ?? (normalized === 'error' ? 6800 : 4200));
  }
  return { remove };
}

function toast(msg, type = 'info') {
  showToast(msg, type);
}

function setStatus(msg, type = '') {
  toast(msg, type || 'info');
}

// ---- Button busy / loading state ----
function setBtnBusy(btn, busy) {
  if (!btn) return;
  if (busy) {
    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    if (btn.dataset.wpBtnHtml === undefined) btn.dataset.wpBtnHtml = btn.innerHTML;
    btn.innerHTML = '';
    btn.appendChild(el('span', { class: 'wp-spinner', 'aria-hidden': 'true' }));
    btn.appendChild(el('span', { text: t('saving') }));
  } else {
    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    if (btn.dataset.wpBtnHtml !== undefined) {
      btn.innerHTML = btn.dataset.wpBtnHtml;
      delete btn.dataset.wpBtnHtml;
    }
  }
}

// ---- Inline field validation ----
function clearFieldError(field) {
  if (!field) return;
  field.removeAttribute('aria-invalid');
  const wrap = field.closest('.wp-field');
  if (wrap) {
    const err = wrap.querySelector('.wp-field-error');
    if (err) err.remove();
  }
}

function showFieldError(field, message) {
  if (!field) return;
  field.setAttribute('aria-invalid', 'true');
  const wrap = field.closest('.wp-field');
  if (!wrap) return;
  clearFieldError(field);
  wrap.appendChild(el('span', { class: 'wp-field-error', text: message, role: 'alert' }));
}

function validateForm(form) {
  if (!form) return true;
  let valid = true;
  for (const field of form.elements) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) continue;
    if (field.disabled || field.hidden) continue;
    if (field.hasAttribute('required') && !String(field.value || '').trim()) {
      showFieldError(field, t('field_required'));
      valid = false;
    } else {
      clearFieldError(field);
    }
  }
  return valid;
}

// ---- Skeletons & Empty States ----
function renderSkeletonRows(container, count = 5) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-row' }));
  container.appendChild(wrap);
}

function renderSkeletonCards(container, count = 3) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
  container.appendChild(wrap);
}

function renderEmpty(title, desc, actionNode = null) {
  return el('div', { class: 'wp-empty' }, el('strong', { text: title }), el('span', { text: desc }), actionNode);
}

function renderErrorEmpty(title, desc, onRetry) {
  const retry = el('button', {
    type: 'button',
    class: 'wp-btn wp-btn-sm wp-btn-primary',
    text: t('btn_retry'),
    onclick: onRetry ? () => { onRetry(); } : undefined,
  });
  return el('div', { class: 'wp-empty' },
    el('strong', { text: title }),
    el('span', { text: desc }),
    retry
  );
}

function renderPagination(container, page, total, perPage, onPage) {
  clear(container);
  if (total <= 0) return;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage + 1;
  const end = Math.min(total, page * perPage);
  const info = el('span', { class: 'wp-tabular', text: uiLang === 'hi' ? `दिखा रहे हैं ${start}–${end} / ${total}` : `Showing ${start}–${end} of ${total}` });
  const btns = el('div', { class: 'wp-page-btns' });

  const addBtn = (label, target, disabled, active) => {
    btns.appendChild(el('button', {
      type: 'button',
      class: `wp-page-btn${active ? ' is-active' : ''}`,
      text: label,
      disabled,
      onclick: () => onPage(target),
    }));
  };

  addBtn(t('pg_prev'), page - 1, page <= 1, false);
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, from + 4);
  for (let p = from; p <= to; p++) addBtn(String(p), p, false, p === page);
  addBtn(t('pg_next'), page + 1, page >= totalPages, false);

  container.appendChild(info);
  container.appendChild(btns);
}

// ---- Modals ----
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocusedEl = document.activeElement;
  modal.hidden = false;
  const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button:not(.wp-modal-close)');
  if (firstInput) setTimeout(() => firstInput.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
}

function askConfirm(title, message, okLabel, onConfirm) {
  document.getElementById('wpConfirmTitle').textContent = title;
  document.getElementById('wpConfirmBody').textContent = message;
  const okBtn = document.getElementById('wpConfirmOkBtn');
  okBtn.textContent = okLabel || t('confirm_btn');
  confirmCallback = onConfirm;
  openModal('wpConfirmModal');
}

// ---- Mobile Drawer Helpers ----
function setMobileDrawer(open) {
  const sb = document.getElementById('wpSidebar');
  const bd = document.getElementById('wpSidebarBackdrop');
  const toggle = document.getElementById('wpSidebarToggle');
  sb?.classList.toggle('is-open', open);
  toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (bd) {
    if (open) {
      bd.hidden = false;
      requestAnimationFrame(() => bd.classList.add('is-visible'));
    } else {
      bd.classList.remove('is-visible');
      setTimeout(() => { bd.hidden = true; }, 200);
    }
  }
}

// ---- API Wrapper (Persistent PHP Session Cookie + CSRF + 15s Timeout) ----
async function api(path, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const headers = Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, opts.headers || {});
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const controller = new AbortController();
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      signal: controller.signal,
      body: opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out after 15 seconds. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response.' }));
  if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
    csrfToken = data.csrfToken;
  }
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `HTTP ${res.status}`);
  }
  return data;
}

function applyAdminLang() {
  const dict = ADMIN_I18N[uiLang] || ADMIN_I18N.en;
  const titles = uiLang === 'hi' ? SECTION_TITLES_HI : SECTION_TITLES;
  document.getElementById('wpLangToggle').textContent = uiLang === 'hi' ? 'हिं → EN' : 'EN → हिं';
  document.getElementById('wpSectionTitle').textContent = titles[activeTab] || activeTab;
  document.getElementById('wpBreadcrumbLeaf').textContent = titles[activeTab] || activeTab;

  const prefixEl = document.getElementById('wpBreadcrumbPrefix');
  if (prefixEl) prefixEl.textContent = dict.breadcrumbPrefix;

  const newBtnLabel = document.getElementById('wpNewBtnLabel');
  if (newBtnLabel) newBtnLabel.textContent = dict.newBtn;

  const healthLabel = document.getElementById('wpHealthLabel');
  if (healthLabel) healthLabel.textContent = dict.ready;

  const visitLabel = document.getElementById('wpVisitPortalLabel');
  if (visitLabel) visitLabel.textContent = dict.visitPortal;

  const authLabel = document.getElementById('wpAuthBtnLabel');
  if (authLabel) authLabel.textContent = currentUser ? dict.logOut : dict.signIn;

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n;
    if (key && dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll('.wp-menu-group[data-i18n-group]').forEach((grp) => {
    const key = grp.dataset.i18nGroup;
    if (key && dict.groups[key]) grp.textContent = dict.groups[key];
  });
  document.querySelectorAll('[data-wp-nav]').forEach((b) => {
    const lbl = b.querySelector('.wp-menu-label');
    if (lbl && titles[b.dataset.wpNav]) lbl.textContent = titles[b.dataset.wpNav];
  });
}

// ---- Catalog Cascading Dropdowns (Class -> Subject -> Chapter) ----
async function fetchSubjectsForClass(classId) {
  if (subjectsCache[classId]) return subjectsCache[classId];
  try {
    const data = await api(`/api/subjects?class=${encodeURIComponent(classId)}`);
    const list = Array.isArray(data.subjects) ? data.subjects : [];
    subjectsCache[classId] = list;
    return list;
  } catch {
    return [];
  }
}

function baseSubjectKey(subjectId) {
  return String(subjectId || 'physics')
    .toLowerCase()
    .replace(/(bseb|cb)?(6|7|8|9|10|11|12)$/, '');
}

function renderChapterOptions(selectEl, chapters, filterText, preferredId) {
  clear(selectEl);
  const q = String(filterText || '').trim().toLowerCase();
  const matches = chapters.filter((ch) => {
    if (!q) return true;
    return String(ch.i).includes(q)
      || String(ch.e || '').toLowerCase().includes(q)
      || String(ch.h || '').toLowerCase().includes(q);
  });
  if (!matches.length) {
    selectEl.appendChild(el('option', { value: '1', text: t('cms_no_chapters') }));
    return;
  }
  let foundPreferred = false;
  for (const ch of matches) {
    const title = ch.e || ch.h || `Chapter ${ch.i}`;
    const opt = el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${title}` });
    if (String(ch.i) === String(preferredId)) {
      opt.selected = true;
      foundPreferred = true;
    }
    selectEl.appendChild(opt);
  }
  if (!foundPreferred && selectEl.options.length > 0) selectEl.options[0].selected = true;
}

async function syncSubjectAndChapters(prefix, autoLoadFn) {
  const clsEl = document.getElementById(`${prefix}Class`);
  const subjEl = document.getElementById(`${prefix}Subject`);
  const chSel = document.getElementById(`${prefix}ChapterSelect`);
  const chHidden = document.getElementById(`${prefix}ChapterId`);
  const searchEl = document.getElementById(`${prefix}ChapterSearch`);
  if (!clsEl || !subjEl || !chSel) return;

  const list = await fetchSubjectsForClass(clsEl.value);
  const prevSubj = subjEl.value;
  if (list.length) {
    clear(subjEl);
    let matched = false;
    for (const s of list) {
      const label = s.e || s.i;
      const opt = el('option', { value: s.i, text: label });
      if (s.i === prevSubj) { opt.selected = true; matched = true; }
      subjEl.appendChild(opt);
    }
    if (!matched) subjEl.options[0].selected = true;
  }

  const activeEntry = list.find((s) => s.i === subjEl.value) || list[0];
  const chapters = activeEntry && Array.isArray(activeEntry.c) ? activeEntry.c : [{ i: 1, e: 'Chapter 1' }];
  if (prefix === 'cms') cmsChaptersList = chapters;
  else mcqChaptersList = chapters;

  renderChapterOptions(chSel, chapters, searchEl?.value || '', chHidden?.value || '1');
  if (chHidden) chHidden.value = chSel.value || '1';
  if (autoLoadFn) autoLoadFn();
}

function updateChaptersForSubject(prefix) {
  const clsEl = document.getElementById(`${prefix}Class`);
  const subjEl = document.getElementById(`${prefix}Subject`);
  const chSel = document.getElementById(`${prefix}ChapterSelect`);
  const chHidden = document.getElementById(`${prefix}ChapterId`);
  const searchEl = document.getElementById(`${prefix}ChapterSearch`);
  const list = subjectsCache[clsEl?.value] || [];
  const entry = list.find((s) => s.i === subjEl?.value);
  const chapters = entry && Array.isArray(entry.c) ? entry.c : [{ i: 1, e: 'Chapter 1' }];
  if (prefix === 'cms') cmsChaptersList = chapters;
  else mcqChaptersList = chapters;
  renderChapterOptions(chSel, chapters, searchEl?.value || '', '1');
  if (chHidden) chHidden.value = chSel?.value || '1';
}
