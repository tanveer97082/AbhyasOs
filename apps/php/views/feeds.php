<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1 data-i18n="feedsTitle">Official Notices, JEE/NEET Feeds &amp; Ebooks</h1>
    </div>
  </div>

  <div class="tabs tabs-5" role="tablist" aria-label="Official Feeds">
    <button type="button" class="tab is-active" data-feed-tab="notices" role="tab" aria-selected="true" tabindex="0" data-i18n="feedsTabNotices">BSEB 2027 Notices</button>
    <button type="button" class="tab" data-feed-tab="cbse" role="tab" aria-selected="false" tabindex="-1" data-i18n="feedsTabCbse">CBSE &amp; Entrance Notices</button>
    <button type="button" class="tab" data-feed-tab="jee" role="tab" aria-selected="false" tabindex="-1" data-i18n="feedsTabJee">JEE Official Feed</button>
    <button type="button" class="tab" data-feed-tab="neet" role="tab" aria-selected="false" tabindex="-1" data-i18n="feedsTabNeet">NEET Official Feed</button>
    <button type="button" class="tab" data-feed-tab="ebooks" role="tab" aria-selected="false" tabindex="-1" data-i18n="feedsTabEbooks">Official Ebooks</button>
  </div>

  <p id="feedsStatus" class="status alert alert-secondary" role="status"></p>
  <div id="feedsContent" class="stack"></div>
</section>
