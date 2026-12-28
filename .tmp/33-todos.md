## Sub-phase 3.3: Upload and Output Safety

- [ ] 1. Create shared UrlValidator.php support class (standardize URL validation, reject javascript:/data:/vbscript:/protocol-relative)
- [ ] 2. Create shared UploadSecurity.php support class (MIME/size/extension/safe filename/path confinement/serve headers)
- [ ] 3. Harden CmsController::uploadMedia() (upload-specific rate limit, max files/bytes, UploadSecurity, realpath confinement)
- [ ] 4. Use UrlValidator in CmsController::saveEbook()
- [ ] 5. Use UrlValidator in AdminController::updateFeed()/updateFeedItem()
- [ ] 6. URL-validate site_logo/site_favicon/invite_base_url in RolesAndSettingsController::saveSettings()/importBackup()
- [ ] 7. Add /uploads/* safe serving route in apps/php/public/index.php (Content-Type, X-Content-Type-Options, Content-Disposition, nosniff, realpath confinement)
- [ ] 8. Extend scripts/verify-php-data.php with upload/URL/output safety invariants
- [ ] 9. Extend scripts/security-check.mjs with PHP upload/URL/output escaping checks
- [ ] 10. Run php -l, node --check, npm run verify and report results
- [ ] 11. Tick [x] on 3.3 in docs/upgradation-plan.md
