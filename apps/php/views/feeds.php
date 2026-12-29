<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow" id="feedsEyebrow">Verified Updates &amp; Textbooks</p>
      <h1>Official Notices, JEE/NEET Feeds &amp; Ebooks</h1>
    </div>
  </div>

  <div class="tabs tabs-5" role="tablist" aria-label="Official Feeds">
    <button type="button" class="tab is-active" data-feed-tab="notices" role="tab" aria-selected="true" tabindex="0">BSEB 2027 Notices</button>
    <button type="button" class="tab" data-feed-tab="cbse" role="tab" aria-selected="false" tabindex="-1">CBSE &amp; Entrance Notices</button>
    <button type="button" class="tab" data-feed-tab="jee" role="tab" aria-selected="false" tabindex="-1">JEE Official Feed</button>
    <button type="button" class="tab" data-feed-tab="neet" role="tab" aria-selected="false" tabindex="-1">NEET Official Feed</button>
    <button type="button" class="tab" data-feed-tab="ebooks" role="tab" aria-selected="false" tabindex="-1">Official Ebooks</button>
  </div>

  <p id="feedsStatus" class="status" role="status"></p>
  <div id="feedsContent" class="stack"></div>
</section>
