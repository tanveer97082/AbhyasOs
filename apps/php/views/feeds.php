<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Verified Updates &amp; Textbooks</p>
      <h1>Official Notices, JEE/NEET Feeds &amp; Ebooks</h1>
    </div>
  </div>

  <div class="tabs tabs-4" role="tablist">
    <button type="button" class="tab is-active" data-feed-tab="notices">BSEB 2027 Notices</button>
    <button type="button" class="tab" data-feed-tab="jee">JEE Official Feed</button>
    <button type="button" class="tab" data-feed-tab="neet">NEET Official Feed</button>
    <button type="button" class="tab" data-feed-tab="ebooks">Official Ebooks</button>
  </div>

  <p id="feedsStatus" class="status" role="status"></p>
  <div id="feedsContent" class="stack"></div>
</section>
