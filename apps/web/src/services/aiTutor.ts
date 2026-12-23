// Offline AI explainer + OCR text extraction extracted from src/main.ts
// (main.ts module split 2.3, docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function
// bodies are moved verbatim; these helpers are pure DOM/string code, so they
// need no shell deps object. main.ts keeps the original wrappers, so no call
// site changed. Native bridge callbacks live in ./nativeBridge.ts.

import type { StudyMedium } from '@shared/types/appTypes';
import { containsUrduScript } from './storage/settingsStore';

export function explainConceptOfflineAasanBhasha(rawText: string, medium: StudyMedium): string {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  const q = clean.toLowerCase();
  const isEn = medium === 'en';
  if (!clean) {
    return isEn
      ? 'Type or scan any formula, derivation, or question first, then tap "Explain Simply".'
      : 'कृपया पहले कोई सूत्र, व्युत्पत्ति या प्रश्न लिखें या 📷 Scan / OCR करें, फिर "आसान भाषा में समझाओ" दबाएँ।';
  }

  const topics: Array<{ keys: string[]; hi: string; en: string }> = [
    {
      keys: ['coulomb', 'कूलॉम', 'कूलंब', 'q1', 'q2', '1/4πε', '1/4pi'],
      hi: '💡 आसान मतलब: दो आवेश (q₁ और q₂) एक-दूसरे को खींचते या धकेलते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. बल (F) दोनों आवेशों के गुणनफल के समानुपाती होता है (F ∝ q₁q₂)।\n2. दूरी (r) बढ़ने पर बल तेजी से घटता है (F ∝ 1/r²)।\n3. सूत्र: F = (1 / 4πε₀) · (q₁q₂ / r²), जहाँ 1/4πε₀ = 9 × 10⁹ N·m²/C²।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे दो चुंबक पास लाने पर ज़ोर से खिंचते हैं और दूर करने पर असर कम हो जाता है।\n\n🎯 BSEB टिप: सदिश रूप और ε₀ का मात्रक (C² N⁻¹ m⁻²) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Two electric charges (q₁ and q₂) attract or repel each other.\n\n🪜 Step-by-Step:\n1. Force grows with charge product (F ∝ q₁q₂).\n2. Force drops rapidly with square of distance (F ∝ 1/r²).\n3. Formula: F = (1 / 4πε₀) · (q₁q₂ / r²), where 1/4πε₀ = 9 × 10⁹ N·m²/C².\n\n🏠 Real-Life Example: Just like two magnets pull strongly when close and weakly when far apart.\n\n🎯 BSEB Tip: Always write the SI unit of ε₀ (C² N⁻¹ m⁻²) for full marks.',
    },
    {
      keys: ['gauss', 'गॉस', 'flux', 'फ्लक्स', 'φ', 'q/ε'],
      hi: '💡 आसान मतलब: किसी बंद सतह से बाहर निकलने वाली कुल विद्युत क्षेत्र रेखाएँ (फ्लक्स Φ) अंदर बंद कुल आवेश पर निर्भर करती हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. सूत्र: Φ = ∮ E·dA = q_inside / ε₀।\n2. सतह छोटी हो या बड़ी — अगर अंदर आवेश वही है तो फ्लक्स बराबर रहेगा।\n3. बाहर रखे आवेश का कुल फ्लक्स में योगदान शून्य (0) होता है।\n\n🏠 रोज़मर्रा का उदाहरण: एक जालीदार बॉक्स के अंदर बल्ब जला दें — बॉक्स छोटा हो या बड़ा, बाहर निकलने वाली कुल रोशनी बराबर होगी।\n\n🎯 BSEB टिप: अनंत लंबे तार या गोलीय खोल के लिए गॉस प्रमेय का अनुप्रयोग 5 अंकों में अक्सर आता है।',
      en: '💡 Simple Meaning: Total electric field lines (flux Φ) leaving any closed surface depends only on the charge trapped inside.\n\n🪜 Step-by-Step:\n1. Formula: Φ = ∮ E·dA = q_inside / ε₀.\n2. Surface shape or size does not change total flux.\n3. Charges outside contribute zero net flux.\n\n🏠 Real-Life Example: A bulb inside a net box emits the exact same total light whether the box is small or huge.\n\n🎯 BSEB Tip: Practice deriving E for a charged sphere or infinite wire (frequent 5-mark question).',
    },
    {
      keys: ['ohm', 'ओम', 'kirchhoff', 'किरचॉफ', 'v=ir', 'resistance', 'प्रतिरोध', 'wheatstone'],
      hi: '💡 आसान मतलब: वोल्टेज (V) करंट (I) को धक्का देता है और प्रतिरोध (R) उसे रोकता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. ओम का नियम: V = I × R (स्थिर ताप पर)।\n2. किरचॉफ प्रथम नियम (KCL): संधि पर आने वाली धारा = जाने वाली धारा (आवेश संरक्षण)।\n3. किरचॉफ द्वितीय नियम (KVL): बंद लूप में सभी विभवांतरों का योग शून्य (ऊर्जा संरक्षण)।\n\n🏠 रोज़मर्रा का उदाहरण: पानी के पाइप में प्रेशर = वोल्टेज (V), पानी का बहाव = धारा (I), और संकरा पाइप = प्रतिरोध (R)।\n\n🎯 BSEB टिप: KCL = आवेश संरक्षण और KVL = ऊर्जा संरक्षण — यह हर साल MCQ में पूछा जाता है।',
      en: '💡 Simple Meaning: Voltage (V) pushes current (I), while Resistance (R) opposes the flow.\n\n🪜 Step-by-Step:\n1. Ohm\'s Law: V = I × R (at constant temperature).\n2. Kirchhoff Current Law (KCL): Current in = Current out (charge conservation).\n3. Kirchhoff Voltage Law (KVL): Sum of voltage drops in a closed loop = 0 (energy conservation).\n\n🏠 Real-Life Example: Water pressure = Voltage, water flow = Current, narrow pipe = Resistance.\n\n🎯 BSEB Tip: Remember KCL → Charge conservation, KVL → Energy conservation (classic 1-mark MCQ).',
    },
    {
      keys: ['raoult', 'राउल्ट', 'osmotic', 'परासरण', 'colligative', 'अणुसंख्यक', 'molarity', 'मोलरता', 'molality'],
      hi: '💡 आसान मतलब: विलयन के अणुसंख्यक गुण (Colligative Properties) विलेय की प्रकृति पर नहीं, बल्कि केवल कणों की संख्या पर निर्भर करते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. राउल्ट का नियम: P_A = P°_A · x_A (वाष्प दाब मोल अंश के समानुपाती)।\n2. 4 मुख्य गुण: वाष्प दाब में अवनमन, क्वथनांक उन्नयन (ΔT_b = K_b·m), हिमांक अवनमन (ΔT_f = K_f·m), परासरण दाब (π = CRT)।\n3. असंगत द्रव्यमान के लिए वांट हॉफ गुणांक (i) से गुणा करें।\n\n🏠 रोज़मर्रा का उदाहरण: बर्फीली सड़कों पर नमक छिड़कने से बर्फ का हिमांक घट जाता है और बर्फ पिघल जाती है।\n\n🎯 BSEB टिप: आदर्श बनाम अनादर्श विलयन का 2-बिंदु अंतर ज़रूर याद रखें।',
      en: '💡 Simple Meaning: Colligative properties depend only on the number of solute particles, not on what chemical they are.\n\n🪜 Step-by-Step:\n1. Raoult\'s Law: P_A = P°_A · x_A.\n2. Four key properties: Relative lowering of vapour pressure, ΔT_b = K_b·m, ΔT_f = K_f·m, and Osmotic pressure π = CRT.\n3. Multiply by van\'t Hoff factor (i) for electrolytes.\n\n🏠 Real-Life Example: Sprinkling salt on icy roads lowers freezing point so ice melts.\n\n🎯 BSEB Tip: Memorize molarity (depends on temp) vs molality (independent of temp).',
    },
    {
      keys: ['nernst', 'नर्नस्ट', 'kohlrausch', 'कोलरॉश', 'faraday', 'फैराडे', 'electrochem', 'विद्युत रसायन', 'emf'],
      hi: '💡 आसान मतलब: नर्नस्ट समीकरण बताता है कि सांद्रता बदलने पर सेल का वोल्टेज (E_cell) कैसे बदलता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. 298 K पर सूत्र: E_cell = E°_cell − (0.0591 / n) log([उत्पाद]/[अभिकारक])।\n2. n = स्थानांतरित इलेक्ट्रॉनों की संख्या।\n3. फैराडे प्रथम नियम: W = Z·I·t (जमा द्रव्यमान धारा और समय के समानुपाती)।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे मोबाइल बैटरी खर्च होने पर अंदर रसायन की सांद्रता घटती है और वोल्टेज धीरे-धीरे कम होने लगता है।\n\n🎯 BSEB टिप: 1 फैराडे = 96500 C और log 10 = 1 लिखकर सीधे अंक पाएँ।',
      en: '💡 Simple Meaning: Nernst equation calculates cell voltage (E_cell) at any ion concentration.\n\n🪜 Step-by-Step:\n1. At 298 K: E_cell = E°_cell − (0.0591 / n) log([Products]/[Reactants]).\n2. n = number of electrons transferred.\n3. Faraday\'s 1st Law: W = Z·I·t (mass deposited ∝ charge passed).\n\n🏠 Real-Life Example: As a battery discharges, chemical concentration drops and voltage gradually falls.\n\n🎯 BSEB Tip: Always state 1 F = 96,500 C in electrochemical numericals.',
    },
    {
      keys: ['dna', 'rna', 'replication', 'प्रतिकृति', 'transcription', 'अनुलेखन', 'translation', 'अनुवादन', 'codon', 'pcr', 'mendel', 'मेंडल'],
      hi: '💡 आसान मतलब: DNA शरीर की मास्टर रेसिपी बुक है — पहले DNA से mRNA (अनुलेखन) बनता है, फिर mRNA से प्रोटीन (अनुवादन) बनता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. DNA → DNA (प्रतिकृति / Replication — अर्ध-संरक्षी, DNA पॉलिमरेज़ 5′→3′)।\n2. DNA → mRNA (अनुलेखन / Transcription)।\n3. mRNA → प्रोटीन (अनुवादन / Translation, राइबोसोम पर; प्रारंभ कोडॉन AUG = मेथिओनिन)।\n\n🏠 रोज़मर्रा का उदाहरण: किताब (DNA) से एक पेज की फोटोकॉपी (mRNA) निकाली और उसे पढ़कर खाना (प्रोटीन) बनाया।\n\n🎯 BSEB टिप: DNA में थायमिन (T) और RNA में यूरेसिल (U) होता है — सबसे ज़्यादा पूछा जाने वाला सवाल!',
      en: '💡 Simple Meaning: DNA is the master recipe book — copied into mRNA (Transcription) and read to build Proteins (Translation).\n\n🪜 Step-by-Step:\n1. DNA → DNA (Semiconservative Replication via DNA polymerase 5′→3′).\n2. DNA → mRNA (Transcription).\n3. mRNA → Protein (Translation on ribosomes; start codon AUG).\n\n🏠 Real-Life Example: Photocopying one recipe page (mRNA) from a library book (DNA) to cook a dish (Protein).\n\n🎯 BSEB Tip: Remember A=T, G≡C in DNA, whereas RNA uses Uracil (U) instead of Thymine (T).',
    },
    {
      keys: ['derivative', 'अवकलन', 'differentiation', 'integration', 'समाकलन', '∫', 'dy/dx', 'matrix', 'आव्यूह', 'determinant', 'सारणिक', 'vector', 'probability', 'प्रायिकता'],
      hi: '💡 आसान मतलब: अवकलन (dy/dx) तुरंत बदलाव की दर (ढाल/गति) बताता है, जबकि समाकलन (∫) छोटे-छोटे हिस्सों को जोड़कर कुल क्षेत्रफल निकालता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. घात नियम (अवकलन): d/dx (xⁿ) = n·xⁿ⁻¹।\n2. घात नियम (समाकलन): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1)।\n3. आव्यूह में |A| ≠ 0 होने पर ही प्रतिलोम A⁻¹ = adj(A)/|A| निकलता है।\n\n🏠 रोज़मर्रा का उदाहरण: बाइक का स्पीडोमीटर = अवकलन (उस पल की गति), और कुल तय दूरी (ओडोमीटर) = समाकलन।\n\n🎯 BSEB टिप: अनिश्चित समाकलन में "+ C" लिखना कभी न भूलें — इससे पूरा 1 अंक बचता है!',
      en: '💡 Simple Meaning: Differentiation (dy/dx) finds instant rate of change (slope), while Integration (∫) adds tiny pieces to get total area.\n\n🪜 Step-by-Step:\n1. Power rule (Derivative): d/dx (xⁿ) = n·xⁿ⁻¹.\n2. Power rule (Integral): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1).\n3. Inverse Matrix exists only if |A| ≠ 0: A⁻¹ = adj(A)/|A|.\n\n🏠 Real-Life Example: A bike speedometer shows derivative (instant speed), while the odometer shows integral (total distance).\n\n🎯 BSEB Tip: Never forget "+ C" in indefinite integrals!',
    },
    {
      keys: ['sn1', 'sn2', 'aldol', 'एल्डोल', 'cannizzaro', 'कैनिजारो', 'reimer', 'kolbe', 'hoffmann', 'गैब्रियल', 'organic', 'कार्बनिक'],
      hi: '💡 आसान मतलब: ऑर्गेनिक अभिक्रियाओं को रटने की बजाय "कहाँ से बॉन्ड टूटा और कौन-सा समूह जुड़ा" बस यह ट्रिक याद रखें।\n\n🪜 स्टेप-बाय-स्टेप:\n1. SN1 (2 चरण, कार्बधनायन मध्यवर्ती, 3° > 2° > 1°) बनाम SN2 (1 चरण, उल्टा विन्यास, 1° > 2° > 3°)।\n2. एल्डोल संघनन: α-H वाले एल्डिहाइड/कीटोन + तनु NaOH।\n3. कैनिजारो अभिक्रिया: बिना α-H वाले एल्डिहाइड (HCHO, C₆H₅CHO) + सांद्र NaOH → एल्कोहॉल + अम्ल लवण।\n\n🏠 रोज़मर्रा का उदाहरण: SN1 = पहले सीट खाली हुई फिर नया व्यक्ति बैठा; SN2 = एक तरफ से धक्का देकर तुरंत जगह बदली।\n\n🎯 BSEB टिप: अभिक्रिया के तीर के ऊपर अभिकर्मक (तनु/सांद्र NaOH, ताप) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Instead of memorizing reactions blindly, track which bond breaks and which reagent attacks.\n\n🪜 Step-by-Step:\n1. SN1 (2 steps, carbocation, 3° > 2° > 1°) vs SN2 (1 step, inversion, 1° > 2° > 3°).\n2. Aldol condensation requires α-hydrogen + dilute NaOH.\n3. Cannizzaro reaction needs NO α-hydrogen (e.g. HCHO, benzaldehyde) + conc. NaOH → alcohol + salt.\n\n🏠 Real-Life Example: SN1 is waiting for a chair to empty first; SN2 is a backside swap in one step.\n\n🎯 BSEB Tip: Always write reagent conditions (dil./conc. NaOH, heat) above the reaction arrow.',
    },
  ];

  for (const item of topics) {
    if (item.keys.some((k) => q.includes(k))) {
      return isEn ? item.en : item.hi;
    }
  }

  const hasFormula = /[=∝∫∑√±^²³λΩμπεΔΦ]|\/|\*/.test(clean);
  const shortPreview = clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
  if (containsUrduScript(clean)) {
    return (
      `💡 آسان اردو میں مطلب:\n"${shortPreview}"\n\n` +
      `🪜 مرحلہ وار سمجھیں:\n` +
      `1. سب سے پہلے سوال کے اصل موضوع، مصنف/شاعر یا مرکزی خیال کی شناخت کریں۔\n` +
      `2. اہم اصطلاحات اور مثالوں کو سادہ 2 تا 3 جملوں میں جوڑیں۔\n` +
      `3. BSEB امتحان میں صاف خوشخط اور نکات (Points) میں جواب لکھیں۔\n\n` +
      `🎯 بورڈ ٹپ: اہم الفاظ کو خط کشیدہ (Underline) کریں تاکہ پورے نمبر ملیں۔`
    );
  }
  if (isEn) {
    return (
      `💡 Simple Meaning:\n"${shortPreview}"\n\n` +
      `🪜 Step-by-Step Logic:\n` +
      `1. Identify what is given and what is being asked${hasFormula ? ' (list each symbol in the formula with its SI unit)' : ''}.\n` +
      `2. Connect the key NCERT principle or rule behind this term.\n` +
      `3. Substitute values step by step and box your final answer clearly.\n\n` +
      `🏠 Everyday Analogy:\nBreak this concept into "Cause → Process → Result", just like following a 3-step recipe so you never have to cram.\n\n` +
      `🎯 BSEB Exam Tip:\nWrite the definition in 2 crisp lines, underline keywords, and add a neat formula or labelled sketch.`
    );
  }
  return (
    `💡 आसान भाषा में मतलब:\n"${shortPreview}"\n\n` +
    `🪜 स्टेप-बाय-स्टेप समझें:\n` +
    `1. सबसे पहले पहचानें कि प्रश्न/विषय में क्या दिया है और क्या निकालना है${hasFormula ? ' (सूत्र के हर प्रतीक का नाम व SI मात्रक अलग लिखें)' : ''}।\n` +
    `2. इसके पीछे का मुख्य NCERT नियम या सिद्धांत 1–2 पंक्तियों में जोड़ें।\n` +
    `3. हर चरण साफ़-साफ़ लिखकर अंतिम उत्तर को बॉक्स में बंद करें।\n\n` +
    `🏠 रोज़मर्रा का उदाहरण:\nकिसी भी कठिन टॉपिक को "कारण → प्रक्रिया → परिणाम" इन 3 हिस्सों में बाँट लें — रटने की ज़रूरत नहीं पड़ेगी।\n\n` +
    `🎯 BSEB बोर्ड टिप:\nमुख्य शब्दों को अंडरलाइन करें और जहाँ संभव हो वहाँ सूत्र या छोटा नामांकित चित्र ज़रूर बनाएँ।`
  );
}

export function extractTextInsideScreenRect(crop: { x: number; y: number; w: number; h: number }): string {
  const left = crop.x;
  const top = crop.y;
  const right = crop.x + crop.w;
  const bottom = crop.y + crop.h;

  const rectIntersects = (r: DOMRect): boolean => {
    if (r.width <= 0 || r.height <= 0) return false;
    const overlapW = Math.min(right, r.right) - Math.max(left, r.left);
    const overlapH = Math.min(bottom, r.bottom) - Math.max(top, r.top);
    if (overlapW <= 0 || overlapH <= 0) return false;
    const minArea = Math.max(1, Math.min(r.width * r.height, crop.w * crop.h));
    return overlapW * overlapH >= minArea * 0.25 || (overlapW >= 6 && overlapH >= 6);
  };

  interface Fragment {
    text: string;
    top: number;
    left: number;
  }
  const fragments: Fragment[] = [];
  const rootEl = document.getElementById('mainViewport') || document.body;
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  const range = document.createRange();

  let node: Node | null = walker.nextNode();
  while (node) {
    const raw = node.textContent || '';
    if (raw.trim()) {
      const parent = node.parentElement;
      if (
        parent &&
        !parent.closest('.screen-crop-overlay, .floating-ai-panel, .floating-ai-bubble, .nav-drawer-backdrop, script, style, noscript')
      ) {
        const style = window.getComputedStyle(parent);
        if (style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || '1') > 0) {
          range.selectNodeContents(node);
          const fullRect = range.getBoundingClientRect();
          if (rectIntersects(fullRect)) {
            const fullyInside =
              fullRect.left >= left - 4 &&
              fullRect.right <= right + 4 &&
              fullRect.top >= top - 4 &&
              fullRect.bottom <= bottom + 4;
            if (fullyInside) {
              fragments.push({ text: raw.replace(/\s+/g, ' ').trim(), top: fullRect.top, left: fullRect.left });
            } else {
              // Extract strictly the words inside the crop rectangle
              const tokenRegex = /\S+/g;
              let m: RegExpExecArray | null = tokenRegex.exec(raw);
              const matchedWords: string[] = [];
              let firstTop = fullRect.top;
              let firstLeft = fullRect.left;
              while (m) {
                range.setStart(node, m.index);
                range.setEnd(node, m.index + m[0].length);
                const wRect = range.getBoundingClientRect();
                if (rectIntersects(wRect)) {
                  if (matchedWords.length === 0) {
                    firstTop = wRect.top;
                    firstLeft = wRect.left;
                  }
                  matchedWords.push(m[0]);
                }
                m = tokenRegex.exec(raw);
              }
              if (matchedWords.length > 0) {
                fragments.push({ text: matchedWords.join(' '), top: firstTop, left: firstLeft });
              }
            }
          }
        }
      }
    }
    node = walker.nextNode();
  }

  // Also check form textareas/inputs or labeled diagrams strictly inside the selection
  rootEl.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input[type="text"]').forEach((field) => {
    if (field.closest('.floating-ai-panel, .screen-crop-overlay')) return;
    const val = field.value.trim();
    if (!val) return;
    const r = field.getBoundingClientRect();
    if (rectIntersects(r)) {
      fragments.push({ text: val, top: r.top, left: r.left });
    }
  });

  if (fragments.length === 0) return '';

  const isUrduSample = containsUrduScript(fragments.map((f) => f.text).join(' '));
  fragments.sort((a, b) => {
    if (Math.abs(a.top - b.top) > 10) return a.top - b.top;
    return isUrduSample ? b.left - a.left : a.left - b.left;
  });

  const lines: string[] = [];
  let curLine: string[] = [];
  let lastTop = fragments[0].top;
  for (const frag of fragments) {
    if (Math.abs(frag.top - lastTop) > 12) {
      if (curLine.length) lines.push(curLine.join(' '));
      curLine = [frag.text];
      lastTop = frag.top;
    } else {
      curLine.push(frag.text);
    }
  }
  if (curLine.length) lines.push(curLine.join(' '));
  return lines.join('\n').trim().slice(0, 1400);
}

export function renderCleanAiIconSvg(size = 18): string {
  return `<svg class="ai-clean-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.4L14.42 9.08L21.1 11.5L14.42 13.92L12 20.6L9.58 13.92L2.9 11.5L9.58 9.08L12 2.4Z" fill="currentColor"/><path d="M18.9 3.4L19.78 5.62L22 6.5L19.78 7.38L18.9 9.6L18.02 7.38L15.8 6.5L18.02 5.62L18.9 3.4Z" fill="currentColor" opacity="0.88"/></svg>`;
}
