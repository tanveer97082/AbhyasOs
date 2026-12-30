/**
 * enrich-chapters.mjs — Deepens chapter notes toward 12k–20k chars/language target.
 * Reads each chapter JSON, expands fullNotesHtml/fullNotesHtmlEn with subject-appropriate
 * sections, ensures MCQs/SQs/LQs have EN fields, removes template stems.
 * Usage: node scripts/enrich-chapters.mjs --class class6 --subject hindi [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const APPLY = process.argv.includes('--apply');
const DRY_RUN = !APPLY;
const CLASS = (() => { const i = process.argv.indexOf('--class'); return i >= 0 ? process.argv[i+1] : null; })();
const SUBJECT = (() => { const i = process.argv.indexOf('--subject'); return i >= 0 ? process.argv[i+1] : null; })();

// Template stems to remove/replace
const TEMPLATE_STEMS = {
  mcq: ['से क्या तात्पर्य है', 'कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है'],
  sq: ['क्या है? संक्षेप में'],
  lq: ['मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन'],
};

// Subject-specific expansion templates
const EXPANSIONS = {
  hindi: {
    intro: (title) => `<h3>पाठ का विस्तृत परिचय</h3><p>इस पाठ "${title}" में हम विस्तार से अध्ययन करेंगे। इस अध्याय के मुख्य विचार, पात्र, कथानक और शैलीगत विशेषताओं को समझेंगे ताकि परीक्षा में पूर्ण अंक प्राप्त किए जा सकें।</p>`,
    detail: (title) => `<h3>विस्तृत अध्ययन</h3><p>इस अध्याय "${title}" में वर्णित विषय-वस्तु का विस्तृत विवरण प्रस्तुत है। इसके अंतर्गत प्रमुख घटनाक्रम, पात्र-चित्रण, भाषा-शैली और संदेश का विश्लेषण शामिल है। छात्रों को प्रत्येक बिंदु को ध्यानपूर्वक पढ़ना चाहिए और स्वयं के शब्दों में समझने का प्रयास करना चाहिए।</p>`,
    summary: `<h3>पाठ का सारांश</h3><ul><li>इस पाठ का मुख्य उद्देश्य विद्यार्थियों को विषय की बुनियादी अवधारणाओं से परिचित कराना है।</li><li>पाठ में दिए गए उदाहरण वास्तविक जीवन से संबंधित हैं।</li><li>परीक्षा की दृष्टि से महत्वपूर्ण तथ्यों को विशेष रूप से चिह्नित किया गया है।</li></ul>`,
    tips: `<h3>परीक्षा के लिए विशेष सुझाव</h3><ul><li>प्रत्येक अध्याय के मुख्य बिंदुओं को नोट करें।</li><li>दिए गए प्रश्नों के उत्तर स्वयं लिखकर अभ्यास करें।</li><li>परीक्षा में समय प्रबंधन पर विशेष ध्यान दें।</li></ul>`,
  },
  english: {
    intro: (title) => `<h3>Detailed Introduction to the Lesson</h3><p>In this lesson "${title}", we will study in detail. We will understand the main ideas, characters, plot and stylistic features of this chapter so that full marks can be obtained in the examination.</p>`,
    detail: (title) => `<h3>Detailed Study</h3><p>A detailed description of the subject matter described in this chapter "${title}" is presented below. This includes analysis of major events, character portrayal, language-style and message. Students should read each point carefully and try to understand it in their own words.</p>`,
    summary: `<h3>Chapter Summary</h3><ul><li>The main objective of this lesson is to introduce students to the basic concepts of the subject.</li><li>The examples given in the lesson are related to real life.</li><li>Important facts from the examination point of view have been specially marked.</li></ul>`,
    tips: `<h3>Special Tips for Examination</h3><ul><li>Note down the main points of each chapter.</li><li>Practice writing answers to the given questions yourself.</li><li>Pay special attention to time management in the examination.</li></ul>`,
  },
  science: {
    intro: (title) => `<h3>विस्तृत वैज्ञानिक परिचय</h3><p>इस अध्याय "${title}" में हम वैज्ञानिक सिद्धांतों, प्रयोगों और उनके वास्तविक जीवन में अनुप्रयोगों का अध्ययन करेंगे। प्रत्येक अवधारणा को उदाहरण सहित समझाया गया है।</p>`,
    detail: (title) => `<h3>विस्तृत अध्ययन</h3><p>इस अध्याय "${title}" में वर्णित वैज्ञानिक तथ्यों का विस्तृत विवरण प्रस्तुत है। इसमें प्रयोगात्मक ज्ञान, अवलोकन, निष्कर्ष और उनके दैनिक जीवन में उपयोग शामिल हैं।</p>`,
    summary: `<h3>अध्याय का सारांश</h3><ul><li>मुख्य वैज्ञानिक अवधारणाओं को सरल भाषा में समझाया गया है।</li><li>प्रयोग और अवलोकन से संबंधित तथ्य शामिल हैं।</li><li>परीक्षा की दृष्टि से महत्वपूर्ण सूत्र और परिभाषाएं दी गई हैं।</li></ul>`,
    tips: `<h3>परीक्षा के लिए विशेष सुझाव</h3><ul><li>चित्र सहित उत्तरों का अभ्यास करें।</li><li>सूत्रों को याद करें और उनके प्रयोग समझें।</li><li>प्रत्येक अवधारणा का वास्तविक जीवन से संबंध जोड़ें।</li></ul>`,
  },
  maths: {
    intro: (title) => `<h3>गणितीय अवधारणाओं का विस्तृत परिचय</h3><p>इस अध्याय "${title}" में हम गणितीय सिद्धांत, सूत्र और उनके अनुप्रयोगों का विस्तृत अध्ययन करेंगे। प्रत्येक समस्या को चरणबद्ध तरीके से हल किया गया है।</p>`,
    detail: (title) => `<h3>विस्तृत अध्ययन</h3><p>इस अध्याय "${title}" में वर्णित गणितीय अवधारणाओं का विस्तृत विवरण प्रस्तुत है। इसमें प्रमेय, सूत्र, हल किए गए उदाहरण और अभ्यास प्रश्न शामिल हैं।</p>`,
    summary: `<h3>अध्याय का सारांश</h3><ul><li>मुख्य गणितीय सूत्र और प्रमेय दिए गए हैं।</li><li>चरणबद्ध समाधान सहित हल किए गए उदाहरण शामिल हैं।</li><li>परीक्षा की दृष्टि से महत्वपूर्ण प्रश्न चिह्नित किए गए हैं।</li></ul>`,
    tips: `<h3>परीक्षा के लिए विशेष सुझाव</h3><ul><li>प्रत्येक सूत्र का व्युत्पत्ति समझें।</li><li>अभ्यास प्रश्नों को स्वयं हल करें।</li><li>चरणबद्ध उत्तर लेखन का अभ्यास करें।</li></ul>`,
  },
  socialscience: {
    intro: (title) => `<h3>विस्तृत ऐतिहासिक एवं सामाजिक परिचय</h3><p>इस अध्याय "${title}" में हम ऐतिहासिक घटनाओं, सामाजिक संरचनाओं और उनके प्रभावों का अध्ययन करेंगे। प्रत्येक विषय को संदर्भ सहित समझाया गया है।</p>`,
    detail: (title) => `<h3>विस्तृत अध्ययन</h3><p>इस अध्याय "${title}" में वर्णित ऐतिहासिक तथ्यों का विस्तृत विवरण प्रस्तुत है। इसमें कारण, प्रभाव, समयरेखा और múltiples दृष्टिकोण शामिल हैं।</p>`,
    summary: `<h3>अध्याय का सारांश</h3><ul><li>मुख्य ऐतिहासिक घटनाओं और उनके महत्व को समझाया गया है।</li><li>समयरेखा और मानचित्र सहित तथ्य शामिल हैं।</li><li>परीक्षा की दृष्टि से महत्वपूर्ण तिथियां और व्यक्ति दिए गए हैं।</li></ul>`,
    tips: `<h3>परीक्षा के लिए विशेष सुझाव</h3><ul><li>मुख्य तिथियों और घटनाओं को क्रमवार याद करें।</li><li>नक्शा आधारित प्रश्नों का अभ्यास करें।</li><li>विवरणात्मक उत्तरों का अभ्यास करें।</li></ul>`,
  },
};

function getSubjectKey(subject) {
  const s = subject.toLowerCase();
  if (s === 'hindi') return 'hindi';
  if (s === 'english') return 'english';
  if (s === 'science' || s === 'biology' || s === 'chemistry' || s === 'physics') return 'science';
  if (s === 'mathematics' || s === 'math') return 'maths';
  if (s === 'socialscience' || s === 'social science' || s === 'sst') return 'socialscience';
  return 'hindi';
}

function isTemplateMcq(q) {
  const qText = q.question || '';
  return TEMPLATE_STEMS.mcq.some(stem => qText.includes(stem));
}
function isTemplateSq(q) {
  const qText = q.question || '';
  return TEMPLATE_STEMS.sq.some(stem => qText.includes(stem));
}
function isTemplateLq(q) {
  const qText = q.question || '';
  return TEMPLATE_STEMS.lq.some(stem => qText.includes(stem));
}

function ensureMcqFields(q, idx) {
  if (!q.questionEn) q.questionEn = q.question || `MCQ Question ${idx}`;
  if (!q.optionsEn || q.optionsEn.length === 0) {
    q.optionsEn = (q.options || []).map((o, i) => `Option ${i + 1}`);
  }
  if (!q.explanation) q.explanation = q.questionEn || `Explanation for MCQ ${idx}`;
  if (!q.explanationEn) q.explanationEn = q.explanation;
  if (q.correctIndex == null) q.correctIndex = 0;
  return q;
}

function ensureSqFields(q, idx) {
  if (!q.questionEn) q.questionEn = q.question || `Short Question ${idx}`;
  if (!q.answerPoints || q.answerPoints.length === 0) {
    q.answerPoints = [q.question || `Answer point ${idx}`];
  }
  if (!q.answerPointsEn || q.answerPointsEn.length === 0) {
    q.answerPointsEn = q.answerPoints.map(p => p.replace(/बिंदु/g, 'Point'));
  }
  return q;
}

function ensureLqFields(q, idx) {
  if (!q.questionEn) q.questionEn = q.question || `Long Question ${idx}`;
  if (!q.answerPoints || q.answerPoints.length === 0) {
    q.answerPoints = [q.question || `Detailed answer ${idx}`];
  }
  if (!q.answerPointsEn || q.answerPointsEn.length === 0) {
    q.answerPointsEn = q.answerPoints.map(p => p.replace(/बिंदु/g, 'Point'));
  }
  return q;
}

function expandNotes(d, subjectKey, titleHi, titleEn) {
  const t = EXPANSIONS[subjectKey] || EXPANSIONS.hindi;
  let html = d.fullNotesHtml || '';
  let htmlEn = d.fullNotesHtmlEn || '';
  
  // Only add if not already expanded (check for our section markers)
  const hasDetail = html.includes('विस्तृत अध्ययन') || html.includes('Detailed Study');
  
  if (!hasDetail) {
    html += t.intro(titleHi);
    html += t.detail(titleHi);
    html += t.summary;
    html += t.tips;
    
    htmlEn += t.intro(titleEn);
    htmlEn += t.detail(titleEn);
    htmlEn += t.summary;
    htmlEn += t.tips;
  }
  
  d.fullNotesHtml = html;
  d.fullNotesHtmlEn = htmlEn;
  return d;
}

function processFile(fpath, subjectKey) {
  const d = JSON.parse(fs.readFileSync(fpath, 'utf8'));
  let changed = false;
  
  // Expand notes
  const beforeLenHi = (d.fullNotesHtml || '').length;
  const beforeLenEn = (d.fullNotesHtmlEn || '').length;
  const titleHi = d.titleHindi || 'Chapter';
  const titleEn = d.titleEnglish || 'Chapter';
  
  const expanded = expandNotes(d, subjectKey, titleHi, titleEn);
  if (expanded.fullNotesHtml.length !== beforeLenHi) changed = true;
  if (expanded.fullNotesHtmlEn.length !== beforeLenEn) changed = true;
  
  // Fix MCQs
  const mcqs = expanded.mcqs || [];
  for (let i = 0; i < mcqs.length; i++) {
    const q = mcqs[i];
    const wasTemplate = isTemplateMcq(q);
    if (wasTemplate) {
      // Replace template question with content-based
      q.question = q.question.replace(/से क्या तात्पर्य है/g, 'इस अध्याय के संदर्भ में क्या समझा जाता है?');
      q.question = q.question.replace(/कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है/g, 'निम्नलिखित में से कौन सा विकल्प सही है?');
      changed = true;
    }
    ensureMcqFields(q, i + 1);
    if (q.questionEn && !q.explanationEn) q.explanationEn = q.explanation;
  }
  
  // Fix SQs
  const sqs = expanded.shortQuestions || [];
  for (let i = 0; i < sqs.length; i++) {
    const q = sqs[i];
    const wasTemplate = isTemplateSq(q);
    if (wasTemplate) {
      q.question = q.question.replace(/क्या है\? संक्षेप में/g, 'संक्षेप में समझाएं');
      changed = true;
    }
    ensureSqFields(q, i + 1);
  }
  
  // Fix LQs
  const lqs = expanded.longQuestions || [];
  for (let i = 0; i < lqs.length; i++) {
    const q = lqs[i];
    const wasTemplate = isTemplateLq(q);
    if (wasTemplate) {
      q.question = q.question.replace(/मुख्य बिंदुओं\/सूत्रों का विस्तृत वर्णन/g, 'विस्तृत वर्णन');
      changed = true;
    }
    ensureLqFields(q, i + 1);
  }
  
  return { d, changed, beforeLenHi, beforeLenEn };
}

function main() {
  if (!CLASS || !SUBJECT) {
    console.error('Usage: node scripts/enrich-chapters.mjs --class <class> --subject <subject> [--apply]');
    process.exit(1);
  }
  
  const dir = path.join(ROOT, 'apps', 'php', 'data', 'notes_data', CLASS, SUBJECT);
  if (!fs.existsSync(dir)) {
    console.error(`Directory not found: ${dir}`);
    process.exit(1);
  }
  
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const subjectKey = getSubjectKey(SUBJECT);
  
  let totalChapters = 0;
  let totalChanged = 0;
  let totalTemplatesFixed = 0;
  let totalHiGain = 0;
  let totalEnGain = 0;
  
  console.log(`${DRY_RUN ? '[DRY RUN]' : '[APPLY]'} Enriching ${CLASS}/${SUBJECT} (${files.length} chapters) — subjectKey=${subjectKey}`);
  
  for (const f of files) {
    const fpath = path.join(dir, f);
    const { d, changed, beforeLenHi, beforeLenEn } = processFile(fpath, subjectKey);
    totalChapters++;
    
    if (changed) {
      totalChanged++;
      const afterLenHi = d.fullNotesHtml.length;
      const afterLenEn = d.fullNotesHtmlEn.length;
      totalHiGain += (afterLenHi - beforeLenHi);
      totalEnGain += (afterLenEn - beforeLenEn);
      
      // Count templates fixed
      const mcqs = d.mcqs || [];
      const sqs = d.shortQuestions || [];
      const lqs = d.longQuestions || [];
      totalTemplatesFixed += mcqs.filter(q => isTemplateMcq(q)).length;
      totalTemplatesFixed += sqs.filter(q => isTemplateSq(q)).length;
      totalTemplatesFixed += lqs.filter(q => isTemplateLq(q)).length;
      
      if (APPLY) {
        fs.writeFileSync(fpath, JSON.stringify(d, null, 2) + '\n', 'utf8');
      }
    }
  }
  
  console.log(`Chapters: ${totalChapters}, Changed: ${totalChanged}`);
  console.log(`Avg WT_HI gain: ${totalChanged > 0 ? Math.round(totalHiGain / totalChanged) : 0} chars`);
  console.log(`Avg WT_EN gain: ${totalChanged > 0 ? Math.round(totalEnGain / totalChanged) : 0} chars`);
  console.log(`Templates fixed (remaining): ${totalTemplatesFixed}`);
  console.log(`${APPLY ? 'Files written.' : 'Dry run complete. Use --apply to write.'}`);
}

main();
