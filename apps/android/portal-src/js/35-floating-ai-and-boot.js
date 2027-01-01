  function createFloatingAiTutorAndBoot(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const { updateCountdownDom: _sharedUpdateCountdownDom } = shared;
    let initialOpen = true;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.isFloatingAiBubbleEnabled === "function") {
        initialOpen = Boolean(window.AndroidBridge.isFloatingAiBubbleEnabled());
      }
    } catch (_e) {
    }
    function loadDockPos() {
      try {
        const raw = localStorage.getItem("bseb_floating_ai_dock_v1");
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            side: parsed && parsed.side === "left" ? "left" : "right",
            y: parsed && typeof parsed.y === "number" && Number.isFinite(parsed.y) ? parsed.y : null
          };
        }
      } catch (_e) {
      }
      return { side: "right", y: null };
    }
    function saveDockPos(dock) {
      try {
        localStorage.setItem("bseb_floating_ai_dock_v1", JSON.stringify(dock));
      } catch (_e) {
      }
    }
    const fai = {
      open: initialOpen,
      minimized: true,
      fullscreen: false,
      busy: false,
      input: "",
      status: "",
      localModelReady: false,
      modelLabel: "Fast Offline Smart Engine",
      messages: [],
      dock: loadDockPos(),
      voiceListening: false,
      speechRec: null
    };
    state.fai = fai;
    let host = null;
    function ensureFaiHost() {
      if (host) return host;
      host = document.getElementById("portalFloatingAiHost");
      if (!host) {
        host = document.createElement("div");
        host.id = "portalFloatingAiHost";
        document.body.appendChild(host);
      }
      return host;
    }
    function sanitizePortalAasanReply(raw) {
      var text = String(raw || "");
      var stops = ["<|im_start|>", "<|im_end|>", "</s>", "\nUser:", "\nAssistant:", "\nSystem:", "\nHuman:"];
      var cut = text.length;
      for (var i = 0; i < stops.length; i++) {
        var idx = text.indexOf(stops[i]);
        if (idx >= 0 && idx < cut) cut = idx;
      }
      text = text.slice(0, cut);
      text = text.replace(/<\|im_(start|end)\|>/g, "").replace(/<\/?s>/g, "");
      text = text.replace(/^\s*(user|assistant|system|human)\s*:\s*/i, "");
      return text.replace(/\n{3,}/g, "\n\n").trim();
    }
    function refreshModelBadge() {
      fai.localModelReady = false;
      fai.onlineAiConfigured = false;
      fai.modelLabel = state.studyMedium === "en" ? "Fast Offline Smart Engine" : "तेज़ ऑफ़लाइन स्मार्ट इंजन";
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getOfflineAiModelStatus === "function") {
          const info = JSON.parse(window.AndroidBridge.getOfflineAiModelStatus() || "{}");
          if (info) {
            if (info.onlineAiConfigured) {
              fai.onlineAiConfigured = true;
              fai.localModelReady = true;
            }
            if (info.state === "SMALL_MODEL_ACTIVE" || info.isReady || info.ready) {
              fai.localModelReady = true;
            }
            if (info.statusLabel) fai.modelLabel = String(info.statusLabel);
          }
        }
      } catch (_e) {
      }
    }
    function getPortalAiContext() {
      const isEn = state.studyMedium === "en";
      let subId = state.qrSubjectId || state.subjectsIndex[0] && state.subjectsIndex[0].id || "biology";
      const chId = state.qrChapterId || 1;
      if (MODE === "tests" && state.activeTest && state.activeTest.subjectId) {
        subId = state.activeTest.subjectId;
      }
      const subSum = state.subjectsIndex.find(function(s) {
        return s.id === subId;
      }) || state.subjectsIndex[0] || null;
      if (subSum) subId = subSum.id;
      const fullSub = state.subjectChapterCache.get(subId) || null;
      const chObj = fullSub && fullSub.chapters && (fullSub.chapters.find(function(c) {
        return c.id === chId;
      }) || fullSub.chapters[0]) || null;
      const chSum = subSum && subSum.chapterSummaries && (subSum.chapterSummaries.find(function(c) {
        return c.id === chId;
      }) || subSum.chapterSummaries[0]) || null;
      const isUrdu = fn.isUrduSubjectPortal(subId);
      const subjectName = subSum ? isUrdu ? subSum.nameHindi || "اردو" : isEn ? subSum.nameEnglish : subSum.nameHindi : subId;
      const chapterTitle = chObj ? isUrdu ? chObj.titleHindi || chObj.titleEnglish : isEn ? chObj.titleEnglish || chObj.titleHindi : chObj.titleHindi || chObj.titleEnglish : chSum ? isUrdu ? chSum.titleHindi || chSum.titleEnglish : isEn ? chSum.titleEnglish || chSum.titleHindi : chSum.titleHindi || chSum.titleEnglish : "";
      return {
        subjectId: subId,
        subjectName,
        chapterId: chObj && chObj.id || chSum && chSum.id || chId || 1,
        chapterTitle,
        chapterObj: chObj,
        isUrdu
      };
    }
    function formatPortalInlineMd(raw) {
      const withVec = String(raw || "").replace(/\\vec\{([A-Za-z0-9_']+)\}/g, "@@VEC_S@@$1@@VEC_E@@").replace(/([A-Za-z])\u20D7/g, "@@VEC_S@@$1@@VEC_E@@");
      let html = fn.escMath(withVec);
      html = html.replace(/@@VEC_S@@(.*?)@@VEC_E@@/g, '<span class="math-vec">$1</span>');
      html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
      html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
      return html;
    }
    function formatPortalChatMd(rawText) {
      const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
      const out = [];
      let inUl = false, inOl = false;
      function closeLists() {
        if (inUl) {
          out.push("</ul>");
          inUl = false;
        }
        if (inOl) {
          out.push("</ol>");
          inOl = false;
        }
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) {
          closeLists();
          continue;
        }
        if (/^#{1,4}\s+/.test(line)) {
          closeLists();
          out.push("<h4>" + formatPortalInlineMd(line.replace(/^#{1,4}\s+/, "")) + "</h4>");
          continue;
        }
        if (/^[-•*]\s+/.test(line)) {
          if (inOl) {
            out.push("</ol>");
            inOl = false;
          }
          if (!inUl) {
            out.push("<ul>");
            inUl = true;
          }
          out.push("<li>" + formatPortalInlineMd(line.replace(/^[-•*]\s+/, "")) + "</li>");
          continue;
        }
        if (/^\d+[.)]\s+/.test(line)) {
          if (inUl) {
            out.push("</ul>");
            inUl = false;
          }
          if (!inOl) {
            out.push("<ol>");
            inOl = true;
          }
          out.push("<li>" + formatPortalInlineMd(line.replace(/^\d+[.)]\s+/, "")) + "</li>");
          continue;
        }
        closeLists();
        out.push("<p>" + formatPortalInlineMd(line) + "</p>");
      }
      closeLists();
      return out.join("") || "<p>" + fn.escMath(rawText) + "</p>";
    }
    function simplifyOfflinePortal(text, modeTag, aiCtx) {
      const clean = String(text || "").replace(/\s+/g, " ").trim();
      const q2 = clean.toLowerCase();
      const isEn = state.studyMedium === "en" && !(aiCtx && aiCtx.isUrdu);
      const isUr = aiCtx && aiCtx.isUrdu || fn.containsUrduScript(clean);
      const ch = aiCtx && aiCtx.chapterObj;
      const chLabel = aiCtx && (aiCtx.chapterTitle || aiCtx.subjectName) || "Class 12 BSEB";
      const defs = ch && ch.definitions || [];
      const facts = ch && (isEn && ch.importantFactsEn && ch.importantFactsEn.length ? ch.importantFactsEn : ch.importantFacts) || [];
      const kpGroups = ch && (isEn && ch.keyPointGroupsEn && ch.keyPointGroupsEn.length ? ch.keyPointGroupsEn : ch.keyPointGroups) || [];
      const flatPts = [];
      for (let g = 0; g < kpGroups.length; g++) {
        const pts = kpGroups[g].points || [];
        for (let p = 0; p < pts.length; p++) if (pts[p]) flatPts.push(pts[p]);
      }
      const shorts = ch && ch.shortQuestions || [];
      const longs = ch && ch.longQuestions || [];
      const mcqs = ch && ch.mcqs || [];
      if (modeTag === "two_mark") {
        const s = shorts[0];
        if (s) {
          const qTxt = isEn && s.questionEn || s.question;
          const pts = (isEn && s.answerPointsEn && s.answerPointsEn.length ? s.answerPointsEn : s.answerPoints) || [];
          const ans = isEn && s.answerEn || s.answer || "";
          if (isUr) {
            return "### ✍️ 2 نمبر کا بورڈ جواب (" + chLabel + ")\n**سوال:** " + qTxt + "\n\n" + (pts.length ? pts.slice(0, 3).map(function(p, i) {
              return i + 1 + ". " + p;
            }).join("\n") : ans) + "\n\n**🎯 BSEB ٹپ:** 2 نمبر کے سوال میں 2–3 مختصر نکات یا فارمولا ضرور لکھیں۔";
          }
          return isEn ? "### ✍️ 2-Mark BSEB Answer — " + chLabel + "\n**Q:** " + qTxt + "\n\n" + (pts.length ? pts.slice(0, 3).map(function(p, i) {
            return i + 1 + ". " + p;
          }).join("\n") : ans) + "\n\n**🎯 Board Tip:** Keep 2-mark answers within 35–45 words with 1 crisp definition + 1 formula/example." : "### ✍️ 2-अंक का BSEB बोर्ड उत्तर — " + chLabel + "\n**प्रश्न:** " + qTxt + "\n\n" + (pts.length ? pts.slice(0, 3).map(function(p, i) {
            return i + 1 + ". " + p;
          }).join("\n") : ans) + "\n\n**🎯 बोर्ड टिप:** 2-अंक उत्तर 35–45 शब्दों में 2–3 बुलेट पॉइंट्स और 1 सूत्र/उदाहरण के साथ लिखें।";
        }
      }
      if (modeTag === "five_mark") {
        const l = longs[0];
        if (l) {
          const qTxt = isEn && l.questionEn || l.question;
          const pts = (isEn && l.answerPointsEn && l.answerPointsEn.length ? l.answerPointsEn : l.answerPoints) || [];
          const ans = isEn && l.answerEn || l.answer || "";
          const mid = pts.slice(1, 4).length ? pts.slice(1, 4) : flatPts.slice(0, 3);
          if (isUr) {
            return "### 📝 5 نمبر کا مکمل بورڈ فارمیٹ (" + chLabel + ")\n**سوال:** " + qTxt + "\n\n1. **تعارف / اصول:** " + (pts[0] || ans.slice(0, 140)) + "\n2. **تفصیلی مراحل:**\n" + (mid.length ? mid.map(function(p) {
              return "- " + p;
            }).join("\n") : "- NCERT نکات ترتیب سے لکھیں۔") + "\n3. **نتیجہ:** آخری جواب اور کلیدی الفاظ واضح لکھیں۔";
          }
          return isEn ? "### 📝 5-Mark Board Format — " + chLabel + "\n**Q:** " + qTxt + "\n\n1. **Introduction & Principle:** " + (pts[0] || ans.slice(0, 150) || "Define the core NCERT principle.") + "\n2. **Step-by-Step Derivation / Process:**\n" + (mid.length ? mid.map(function(p) {
            return "- " + p;
          }).join("\n") : "- Write numbered logical steps.") + "\n3. **Diagram:** Draw a neat labelled pencil diagram (1–1.5 marks).\n4. **Conclusion / SI Unit:** Box the final relation." : "### 📝 5-अंक का BSEB बोर्ड उत्तर फॉर्मेट — " + chLabel + "\n**प्रश्न:** " + qTxt + "\n\n1. **परिचय व सिद्धांत:** " + (pts[0] || ans.slice(0, 150) || "मुख्य NCERT सिद्धांत की परिभाषा लिखें।") + "\n2. **क्रमबद्ध व्याख्या:**\n" + (mid.length ? mid.map(function(p) {
            return "- " + p;
          }).join("\n") : "- मुख्य चरणों को क्रमांकित बिंदुओं में लिखें।") + "\n3. **नामांकित चित्र:** पेंसिल से स्वच्छ नामांकित चित्र बनाएँ (1–1.5 अंक)।\n4. **निष्कर्ष / SI मात्रक:** अंतिम सूत्र को बॉक्स में बंद करें।";
        }
      }
      if (modeTag === "trick") {
        const picks = (facts.length ? facts : flatPts).slice(0, 3);
        if (isUr) {
          return "### ⚡ یاد رکھنے کی آسان ٹرک (" + chLabel + ")\n" + (picks.length ? picks.map(function(p, i) {
            return i + 1 + ". **کلیدی نکتہ:** " + p;
          }).join("\n") : "- موضوع کو **سبب → عمل → نتیجہ** میں تقسیم کریں۔") + "\n\n**🧠 میموری ہیک:** کلیدی اصطلاحات کے پہلے حروف سے مختصر کوڈ بنائیں اور سونے سے پہلے 60 سیکنڈ دہرائیں۔";
        }
        return isEn ? "### ⚡ Memory Trick — " + chLabel + "\n" + (picks.length ? picks.map(function(p, i) {
          return i + 1 + ". **Anchor:** " + p;
        }).join("\n") : "- Split into **Cause → Mechanism → Result**.") + "\n\n**🧠 Quick Recall Hack:** Turn the keywords into a 3-word story hook and recall the formula from units (`Unit → Formula`)." : "### ⚡ याद रखने की आसान ट्रिक — " + chLabel + "\n" + (picks.length ? picks.map(function(p, i) {
          return i + 1 + ". **मुख्य तथ्य:** " + p;
        }).join("\n") : "- किसी भी कठिन विषय को **कारण → प्रक्रिया → परिणाम** में बाँटकर समझें।") + "\n\n**🧠 मेमोरी हैक:** मुख्य शब्दों के पहले अक्षरों से छोटा कोड बनाएँ और रात में 60 सेकंड आँखें बंद कर दोहराएँ।";
      }
      if (modeTag === "mcqs") {
        const picked = mcqs.slice(0, 3);
        if (picked.length > 0) {
          const letters = ["A", "B", "C", "D"];
          const blocks = picked.map(function(m, idx) {
            const qTxt = isEn && m.questionEn || m.question;
            const opts = (isEn && m.optionsEn && m.optionsEn.length ? m.optionsEn : m.options) || [];
            const ansL = letters[m.correctIndex] || "A";
            const ansV = opts[m.correctIndex] || "";
            return idx + 1 + ". **" + qTxt + "**\n   - " + opts.map(function(o, oi) {
              return "(" + (letters[oi] || oi + 1) + ") " + o;
            }).join(" · ") + "\n   - **" + (isUr ? "جواب" : isEn ? "Answer" : "उत्तर") + ":** (" + ansL + ") " + ansV;
          });
          return "### ❓ 3 Quick Practice MCQs — " + chLabel + "\n" + blocks.join("\n\n");
        }
        return isEn ? "### ❓ 3 Quick Check Questions — " + chLabel + "\n1. State the core NCERT definition/law of **" + chLabel + "**.\n2. Write the key SI unit and formula from **" + chLabel + "**.\n3. Mention one high-frequency Board exam application." : "### ❓ 3 त्वरित अभ्यास प्रश्न — " + chLabel + "\n1. **" + chLabel + "** का मुख्य NCERT नियम या परिभाषा क्या है?\n2. इस अध्याय से प्रमुख सूत्र और SI मात्रक लिखें।\n3. बोर्ड परीक्षा में इसका मुख्य अनुप्रयोग क्या है?";
      }
      if (modeTag === "explain" && ch) {
        const overview = isEn && ch.overviewEn || ch.overview || "";
        const topPts = (flatPts.length ? flatPts : facts).slice(0, 3);
        if (overview || topPts.length) {
          if (isUr) {
            return "### 💡 آسان اردو خلاصہ — " + chLabel + "\n" + (overview ? overview.slice(0, 260) : "") + "\n\n" + topPts.map(function(p, i) {
              return i + 1 + ". " + p;
            }).join("\n");
          }
          return isEn ? "### 💡 Simple Explanation — " + chLabel + "\n" + (overview ? overview.slice(0, 280) : "") + "\n\n**🪜 Key Takeaways:**\n" + topPts.map(function(p, i) {
            return i + 1 + ". " + p;
          }).join("\n") : "### 💡 आसान भाषा में समझें — " + chLabel + "\n" + (overview ? overview.slice(0, 280) : "") + "\n\n**🪜 मुख्य बिंदु:**\n" + topPts.map(function(p, i) {
            return i + 1 + ". " + p;
          }).join("\n");
        }
      }
      if (isUr) {
        const urPrev = clean.length > 130 ? clean.slice(0, 130) + "…" : clean;
        return '### 💡 آسان اردو وضاحت\n"' + urPrev + '"\n\n1. سوال میں دیے گئے کلیدی نکات یا فارمولا کی علامتیں الگ لکھیں۔\n2. مرکزی NCERT اصول کو 1–2 آسان جملوں میں بیان کریں۔\n3. روزمرہ مثال کے ساتھ آخری نتیجہ نمایاں کریں۔\n\n**🎯 BSEB بورڈ ٹپ:** صاف خط اور کلیدی الفاظ کے نیچے لکیر کھینچیں۔';
      }
      if (q2.includes("coulomb") || q2.includes("कूलॉम") || q2.includes("कूलंब")) {
        return isEn ? "### 💡 Coulomb’s Law Made Simple\nTwo point charges attract or repel with **F = (1/4πε₀)(q₁q₂/r²)** (vector form: `\\vec{F}`).\n- Bigger charges → stronger force.\n- Double the distance → 1/4 the force.\n- **🎯 BSEB Tip:** Write ε₀ unit (`C² N⁻¹ m⁻²`) clearly." : "### 💡 कूलॉम का नियम (आसान भाषा में)\nदो बिंदु आवेशों के बीच बल **F = (1/4πε₀)(q₁q₂/r²)** होता है (सदिश रूप: `\\vec{F}`)।\n- आवेश बढ़ने पर बल बढ़ता है।\n- दूरी दोगुनी होने पर बल 1/4 हो जाता है।\n- **🎯 BSEB टिप:** ε₀ का मात्रक (`C² N⁻¹ m⁻²`) ज़रूर लिखें।";
      }
      if (q2.includes("ohm") || q2.includes("ओम") || q2.includes("kirchhoff") || q2.includes("किरचॉफ")) {
        return isEn ? "### 💡 Ohm & Kirchhoff Laws\n**V = I × R** — Voltage pushes current, Resistance slows it.\n- **KCL:** Conservation of Charge.\n- **KVL:** Conservation of Energy.\n- **🎯 BSEB Tip:** KCL/KVL conservation laws are top 1-mark MCQs." : "### 💡 ओम व किरचॉफ के नियम\n**V = I × R** — वोल्टेज धारा को धक्का देता है और प्रतिरोध रोकता है।\n- **KCL:** आवेश संरक्षण सिद्धांत।\n- **KVL:** ऊर्जा संरक्षण सिद्धांत।\n- **🎯 BSEB टिप:** KCL/KVL संरक्षण नियम हर साल MCQ में आता है।";
      }
      if (q2.includes("dna") || q2.includes("rna") || q2.includes("अनुलेखन") || q2.includes("प्रतिकृति")) {
        return isEn ? "### 💡 Central Dogma (DNA → RNA → Protein)\n1. **Replication:** Semi-conservative DNA copy (5′→3′).\n2. **Transcription:** DNA → mRNA.\n3. **Translation:** mRNA → Protein (Start codon **AUG**)." : "### 💡 सेंट्रल डोग्मा (DNA → RNA → प्रोटीन)\n1. **प्रतिकृति:** DNA की अर्ध-संरक्षी कॉपी (5′→3′)।\n2. **अनुलेखन:** DNA से mRNA बनना।\n3. **अनुवादन:** राइबोसोम पर प्रोटीन बनना (**AUG** प्रारंभ कोडॉन)।";
      }
      if (ch && defs.length) {
        const matched = defs.find(function(d) {
          return d.term && q2.includes(d.term.toLowerCase()) || d.englishTerm && q2.includes(d.englishTerm.toLowerCase());
        });
        if (matched) {
          return "### 💡 " + (isEn ? matched.englishTerm || matched.term : matched.term) + "\n" + matched.definition + "\n\n**🎯 BSEB Tip:** " + (isEn ? "Add 1 formula or example for full marks." : "पूर्ण अंकों के लिए 1 उदाहरण या सूत्र जोड़ें।");
        }
      }
      const preview = clean.length > 130 ? clean.slice(0, 130) + "…" : clean;
      return isEn ? '### 💡 Simple Explanation\n"' + preview + '"\n\n1. Identify given values and formula symbols with SI units.\n2. State the core NCERT principle in 1–2 crisp lines.\n3. Solve step-by-step and box the final answer.' : '### 💡 आसान भाषा में समझें\n"' + preview + '"\n\n1. प्रश्न में दिए मान व सूत्र के प्रतीकों के SI मात्रक लिखें।\n2. मुख्य NCERT सिद्धांत को 1–2 सरल पंक्तियों में लिखें।\n3. चरणबद्ध हल कर अंतिम उत्तर को बॉक्स में लिखें।';
    }
    function scrollFaiFeed() {
      requestAnimationFrame(function() {
        const feed = document.getElementById("faiChatFeed");
        if (feed) feed.scrollTop = feed.scrollHeight;
      });
    }
    function stopPortalVoice(silent) {
      const was = fai.voiceListening;
      fai.voiceListening = false;
      if (fai.speechRec) {
        try {
          fai.speechRec.onend = null;
          fai.speechRec.stop();
        } catch (_e) {
        }
        fai.speechRec = null;
      }
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.stopVoiceDictation === "function") {
          window.AndroidBridge.stopVoiceDictation();
        }
      } catch (_e) {
      }
      if (!silent && was) {
        fai.status = "";
        renderFai();
      }
    }
    function togglePortalVoice() {
      if (fai.voiceListening) {
        stopPortalVoice(false);
        return;
      }
      const aiCtx = getPortalAiContext();
      const isEn = state.studyMedium === "en";
      const langCode = aiCtx.isUrdu ? "ur-IN" : isEn ? "en-IN" : "hi-IN";
      if (window.AndroidBridge && typeof window.AndroidBridge.startVoiceDictation === "function") {
        fai.voiceListening = true;
        fai.status = isEn ? "🎙️ Listening… tap 🎙️ again to stop" : "🎙️ सुन रहे हैं… रोकने के लिए 🎙️ दबाएँ";
        renderFai();
        try {
          window.AndroidBridge.startVoiceDictation("floating_tutor", langCode);
          return;
        } catch (_e) {
          fai.voiceListening = false;
        }
      }
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) {
        fai.status = isEn ? "Voice Ask requires Android mic permission or Chrome." : "बोलकर पूछने के लिए माइक अनुमति आवश्यक है।";
        renderFai();
        return;
      }
      try {
        const rec = new Ctor();
        rec.lang = langCode;
        rec.continuous = false;
        rec.interimResults = true;
        rec.onstart = function() {
          fai.voiceListening = true;
          fai.status = isEn ? "🎙️ Listening… speak clearly" : "🎙️ सुन रहे हैं… स्पष्ट बोलें";
          renderFai();
        };
        rec.onresult = function(ev) {
          let fin = "", inter = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r2 = ev.results[i];
            const seg = r2 && r2[0] && r2[0].transcript || "";
            if (r2.isFinal) fin += seg + " ";
            else inter += seg;
          }
          if (fin.trim()) {
            fai.input = fai.input.trim() ? fai.input.trim() + " " + fin.trim() : fin.trim();
            const inpEl = document.getElementById("faiInput");
            if (inpEl) inpEl.value = fai.input;
          }
          const stEl = document.getElementById("faiStatusBar");
          if (stEl && inter.trim()) stEl.textContent = "🎙️ " + inter.trim();
        };
        rec.onerror = function() {
          fai.voiceListening = false;
          fai.speechRec = null;
          fai.status = isEn ? "Voice paused — tap 🎙️ to retry." : "आवाज़ नहीं मिली — पुनः 🎙️ दबाएँ।";
          renderFai();
        };
        rec.onend = function() {
          fai.voiceListening = false;
          fai.speechRec = null;
          fai.status = fai.input.trim() ? isEn ? "✓ Voice captured! Tap ➤ to ask." : "✓ प्रश्न लिख लिया गया! भेजने के लिए ➤ दबाएँ।" : "";
          renderFai();
        };
        fai.speechRec = rec;
        rec.start();
      } catch (_e) {
        fai.voiceListening = false;
        renderFai();
      }
    }
    function sendPortalAiMessage(rawQuery, modeTag) {
      const isEn = state.studyMedium === "en";
      const aiCtx = getPortalAiContext();
      const trimmed = String(rawQuery || "").trim();
      const chLabel = aiCtx.chapterTitle || aiCtx.subjectName;
      const q2 = trimmed || (modeTag === "explain" ? isEn ? "Explain " + chLabel + " simply" : chLabel + " को आसान भाषा में समझाओ" : modeTag === "two_mark" ? isEn ? "Write a 2-mark board answer from " + chLabel : chLabel + " से 2-अंक का बोर्ड उत्तर लिखो" : modeTag === "five_mark" ? isEn ? "Write a 5-mark board format answer from " + chLabel : chLabel + " से 5-अंक का बोर्ड उत्तर फॉर्मेट लिखो" : modeTag === "trick" ? isEn ? "Give a memory trick for " + chLabel : chLabel + " की याद रखने की ट्रिक बताओ" : modeTag === "mcqs" ? isEn ? "Ask 3 practice MCQs on " + chLabel : chLabel + " पर 3 अभ्यास MCQ पूछो" : "");
      if (!q2) return;
      const isUr = aiCtx.isUrdu || fn.containsUrduScript(q2);
      fai.messages.push({
        id: "u_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        role: "user",
        text: modeTag === "ocr" ? "📷 " + q2 : q2,
        isUrdu: isUr
      });
      if (fai.messages.length > 40) fai.messages = fai.messages.slice(-40);
      fai.input = "";
      fai.status = "";
      refreshModelBadge();
      const shouldCallLocal = fai.localModelReady && window.AndroidBridge && typeof window.AndroidBridge.explainInAasanBhasha === "function" && (fai.onlineAiConfigured || !modeTag || modeTag === "ocr" || modeTag === "explain");
      if (shouldCallLocal) {
        fai.busy = true;
        renderFai();
        scrollFaiFeed();
        try {
          const ctxPrompt = aiCtx.chapterTitle ? "[" + aiCtx.subjectName + " - " + aiCtx.chapterTitle + "] " + q2 : q2;
          window.AndroidBridge.explainInAasanBhasha(ctxPrompt, isUr ? "ur" : state.studyMedium, "portal_" + Date.now());
          return;
        } catch (_e) {
          fai.busy = false;
        }
      }
      const reply = sanitizePortalAasanReply(simplifyOfflinePortal(q2, modeTag, aiCtx));
      fai.busy = false;
      fai.messages.push({
        id: "ai_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        role: "ai",
        text: reply,
        isUrdu: fn.containsUrduScript(reply) || isUr
      });
      renderFai();
      scrollFaiFeed();
    }
    function bindEdgeSnapDrag(bubbleEl) {
      if (!bubbleEl) return;
      let dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
      bubbleEl.addEventListener("pointerdown", function(ev) {
        dragging = true;
        moved = false;
        const r2 = bubbleEl.getBoundingClientRect();
        sx = ev.clientX;
        sy = ev.clientY;
        ox = r2.left;
        oy = r2.top;
        bubbleEl.classList.remove("is-snapping");
        try {
          bubbleEl.setPointerCapture(ev.pointerId);
        } catch (_e) {
        }
      });
      bubbleEl.addEventListener("pointermove", function(ev) {
        if (!dragging) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
        if (!moved) return;
        const maxX = Math.max(10, window.innerWidth - bubbleEl.offsetWidth - 10);
        const maxY = Math.max(14, window.innerHeight - bubbleEl.offsetHeight - 16);
        const nx = Math.min(maxX, Math.max(10, ox + dx));
        const ny = Math.min(maxY, Math.max(14, oy + dy));
        bubbleEl.style.left = Math.round(nx) + "px";
        bubbleEl.style.top = Math.round(ny) + "px";
        bubbleEl.style.right = "auto";
        bubbleEl.style.bottom = "auto";
      });
      const end = function() {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          fai.minimized = false;
          renderFai();
          scrollFaiFeed();
          return;
        }
        const r2 = bubbleEl.getBoundingClientRect();
        const side = r2.left + r2.width / 2 < window.innerWidth / 2 ? "left" : "right";
        const targetLeft = side === "left" ? 10 : Math.max(10, window.innerWidth - r2.width - 10);
        const clampedY = Math.min(Math.max(14, r2.top), Math.max(14, window.innerHeight - r2.height - 16));
        bubbleEl.classList.add("is-snapping");
        bubbleEl.classList.toggle("docked-left", side === "left");
        bubbleEl.classList.toggle("docked-right", side === "right");
        bubbleEl.style.left = Math.round(targetLeft) + "px";
        bubbleEl.style.top = Math.round(clampedY) + "px";
        bubbleEl.style.right = "auto";
        bubbleEl.style.bottom = "auto";
        fai.dock = { side, y: Math.round(clampedY) };
        saveDockPos(fai.dock);
      };
      bubbleEl.addEventListener("pointerup", end);
      bubbleEl.addEventListener("pointercancel", end);
    }
    function extractPortalRectText(rect) {
      const left = rect.x, top = rect.y, right = rect.x + rect.w, bottom = rect.y + rect.h;
      function hits(r2) {
        if (!r2 || r2.width <= 0 || r2.height <= 0) return false;
        const ow = Math.min(right, r2.right) - Math.max(left, r2.left);
        const oh = Math.min(bottom, r2.bottom) - Math.max(top, r2.top);
        if (ow <= 0 || oh <= 0) return false;
        const minA = Math.max(1, Math.min(r2.width * r2.height, rect.w * rect.h));
        return ow * oh >= minA * 0.25 || ow >= 6 && oh >= 6;
      }
      const frags = [];
      const rootNode = document.getElementById("app") || document.body;
      const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let node = walker.nextNode();
      while (node) {
        const raw = node.textContent || "";
        if (raw.trim()) {
          const par = node.parentElement;
          if (par && !par.closest(".screen-crop-overlay, .fai-drawer, .fai-backdrop, .fai-bubble, script, style")) {
            const st = window.getComputedStyle(par);
            if (st.display !== "none" && st.visibility !== "hidden") {
              range.selectNodeContents(node);
              const fr = range.getBoundingClientRect();
              if (hits(fr)) {
                frags.push({ text: raw.replace(/\s+/g, " ").trim(), top: fr.top, left: fr.left });
              }
            }
          }
        }
        node = walker.nextNode();
      }
      if (!frags.length) return "";
      const isUr = fn.containsUrduScript(frags.map(function(f) {
        return f.text;
      }).join(" "));
      frags.sort(function(a, b) {
        if (Math.abs(a.top - b.top) > 10) return a.top - b.top;
        return isUr ? b.left - a.left : a.left - b.left;
      });
      return frags.map(function(f) {
        return f.text;
      }).join(" ").trim().slice(0, 1400);
    }
    function openPortalScreenCropOverlay() {
      const isEn = state.studyMedium === "en";
      const existing = document.getElementById("portalScreenCropOverlay");
      if (existing) existing.remove();
      const vw = window.innerWidth || 360;
      const vh = window.innerHeight || 640;
      const crop = {
        w: Math.round(Math.min(Math.max(vw * 0.78, 210), vw - 28)),
        h: Math.round(Math.min(Math.max(vh * 0.28, 124), vh - 150)),
        x: 0,
        y: 0
      };
      crop.x = Math.round((vw - crop.w) / 2);
      crop.y = Math.round(Math.max(64, (vh - crop.h) / 2 - 20));
      const drawerEl = document.getElementById("faiDrawer");
      const bgEl = document.getElementById("faiBackdrop");
      if (drawerEl) drawerEl.style.display = "none";
      if (bgEl) bgEl.style.display = "none";
      const ov = document.createElement("div");
      ov.id = "portalScreenCropOverlay";
      ov.className = "screen-crop-overlay";
      ov.innerHTML = '<div class="screen-crop-shade" data-cs="top"></div><div class="screen-crop-shade" data-cs="bottom"></div><div class="screen-crop-shade" data-cs="left"></div><div class="screen-crop-shade" data-cs="right"></div><div class="screen-crop-hint">✂️ ' + (isEn ? "Drag box or handles to frame text" : "टेक्स्ट चुनने के लिए बॉक्स या कोने खींचें") + ' · <span id="pCropDims"></span></div><div class="screen-crop-box" id="pCropBox"><div class="screen-crop-grid-h1"></div><div class="screen-crop-grid-h2"></div><div class="screen-crop-grid-v1"></div><div class="screen-crop-grid-v2"></div><div class="screen-crop-handle" data-handle="nw"></div><div class="screen-crop-handle" data-handle="ne"></div><div class="screen-crop-handle" data-handle="sw"></div><div class="screen-crop-handle" data-handle="se"></div><div class="screen-crop-handle" data-handle="n"></div><div class="screen-crop-handle" data-handle="s"></div><div class="screen-crop-handle" data-handle="w"></div><div class="screen-crop-handle" data-handle="e"></div></div><div class="screen-crop-toolbar"><button type="button" class="fai-btn" id="pCropCancel">' + (isEn ? "Cancel" : "रद्द करें") + '</button><button type="button" class="fai-btn fai-btn-primary" id="pCropConfirm">✓ ' + (isEn ? "Ask AI About Selection" : "चयनित भाग AI से पूछें") + "</button></div>";
      document.body.appendChild(ov);
      const box = ov.querySelector("#pCropBox");
      const dims = ov.querySelector("#pCropDims");
      const shT = ov.querySelector('[data-cs="top"]');
      const shB = ov.querySelector('[data-cs="bottom"]');
      const shL = ov.querySelector('[data-cs="left"]');
      const shR = ov.querySelector('[data-cs="right"]');
      function sync() {
        const curVw = window.innerWidth || 360, curVh = window.innerHeight || 640;
        box.style.left = crop.x + "px";
        box.style.top = crop.y + "px";
        box.style.width = crop.w + "px";
        box.style.height = crop.h + "px";
        shT.style.cssText = "left:0;top:0;width:100vw;height:" + Math.max(0, crop.y) + "px;";
        shB.style.cssText = "left:0;top:" + Math.min(curVh, crop.y + crop.h) + "px;width:100vw;height:" + Math.max(0, curVh - (crop.y + crop.h)) + "px;";
        shL.style.cssText = "left:0;top:" + crop.y + "px;width:" + Math.max(0, crop.x) + "px;height:" + Math.max(0, crop.h) + "px;";
        shR.style.cssText = "left:" + Math.min(curVw, crop.x + crop.w) + "px;top:" + crop.y + "px;width:" + Math.max(0, curVw - (crop.x + crop.w)) + "px;height:" + Math.max(0, crop.h) + "px;";
        dims.textContent = Math.round(crop.w) + " × " + Math.round(crop.h) + " px";
      }
      sync();
      let mode = "", sx = 0, sy = 0, orig = null;
      box.addEventListener("pointerdown", function(ev) {
        const hEl = ev.target && ev.target.closest ? ev.target.closest("[data-handle]") : null;
        mode = hEl && hEl.getAttribute("data-handle") || "move";
        sx = ev.clientX;
        sy = ev.clientY;
        orig = { x: crop.x, y: crop.y, w: crop.w, h: crop.h };
        try {
          box.setPointerCapture(ev.pointerId);
        } catch (_e) {
        }
        ev.preventDefault();
      });
      box.addEventListener("pointermove", function(ev) {
        if (!mode || !orig) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        const curVw = window.innerWidth || 360, curVh = window.innerHeight || 640;
        const minW = 70, minH = 42, pad = 8;
        let nx = orig.x, ny = orig.y, nw = orig.w, nh = orig.h;
        if (mode === "move") {
          nx = Math.max(pad, Math.min(curVw - nw - pad, orig.x + dx));
          ny = Math.max(pad, Math.min(curVh - nh - pad, orig.y + dy));
        } else {
          if (mode.indexOf("e") !== -1) nw = Math.max(minW, Math.min(curVw - orig.x - pad, orig.w + dx));
          if (mode.indexOf("s") !== -1) nh = Math.max(minH, Math.min(curVh - orig.y - pad, orig.h + dy));
          if (mode.indexOf("w") !== -1) {
            nx = Math.max(pad, Math.min(orig.x + orig.w - minW, orig.x + dx));
            nw = orig.x + orig.w - nx;
          }
          if (mode.indexOf("n") !== -1) {
            ny = Math.max(pad, Math.min(orig.y + orig.h - minH, orig.y + dy));
            nh = orig.y + orig.h - ny;
          }
        }
        crop.x = Math.round(nx);
        crop.y = Math.round(ny);
        crop.w = Math.round(nw);
        crop.h = Math.round(nh);
        sync();
      });
      box.addEventListener("pointerup", function() {
        mode = "";
      });
      box.addEventListener("pointercancel", function() {
        mode = "";
      });
      const cropCancelBtn = ov.querySelector("#pCropCancel");
      const cropConfirmBtn = ov.querySelector("#pCropConfirm");
      if (cropCancelBtn) cropCancelBtn.onclick = function() {
        ov.remove();
        renderFai();
      };
      if (cropConfirmBtn) cropConfirmBtn.onclick = function() {
        const curVw = Math.max(1, window.innerWidth || 360);
        const curVh = Math.max(1, window.innerHeight || 640);
        const extracted = extractPortalRectText(crop);
        ov.remove();
        fai.minimized = false;
        fn.closeAllPortalModals();
        fai.open = true;
        fai.minimized = false;
        if (extracted) {
          sendPortalAiMessage(extracted, "ocr");
          return;
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.captureScreenAreaOcr === "function") {
          fai.status = isEn ? "🔍 Running ML Kit / Urdu OCR on selected area..." : "🔍 चयनित भाग पर ML Kit / उर्दू OCR चल रहा है...";
          renderFai();
          try {
            window.AndroidBridge.captureScreenAreaOcr(crop.x / curVw, crop.y / curVh, crop.w / curVw, crop.h / curVh);
            return;
          } catch (_e) {
          }
        }
        fai.status = isEn ? "No text found inside selection. Try 📷 Snap Question." : "इस भाग में टेक्स्ट नहीं मिला। कृपया 📷 प्रश्न स्कैन उपयोग करें।";
        renderFai();
      };
    }
    function renderFai() {
      const faiHost = ensureFaiHost();
      refreshModelBadge();
      if (!fai.open || state.portalXpModalOpen || fn.isPortalExamActive() || !fn.isPortalFeatureActive("ai_tutor")) {
        faiHost.innerHTML = "";
        fn.syncPortalOverlayScrollLockAndFocus();
        return;
      }
      const isEn = state.studyMedium === "en";
      if (fai.minimized) {
        const dockClass = fai.dock.side === "left" ? "docked-left" : "docked-right";
        const hStyle = fai.dock.side === "left" ? "left:10px;right:auto;" : "right:10px;left:auto;";
        const vStyle = typeof fai.dock.y === "number" && Number.isFinite(fai.dock.y) ? "top:" + Math.round(fai.dock.y) + "px;bottom:auto;" : "";
        faiHost.innerHTML = '<button type="button" class="fai-bubble ' + dockClass + '" id="faiBubble" style="' + hStyle + vStyle + '" aria-label="Open BSEB AI Tutor"><span class="fai-bubble-emoji" aria-hidden="true">🤖</span><span class="fai-bubble-label">AI</span><span class="fai-status-dot ' + (fai.localModelReady ? "is-local" : "is-smart") + '" aria-hidden="true"></span></button>';
        bindEdgeSnapDrag(document.getElementById("faiBubble"));
        fn.syncPortalOverlayScrollLockAndFocus();
        return;
      }
      const aiCtx = getPortalAiContext();
      const ctxLabel = aiCtx.chapterTitle ? aiCtx.subjectName + " · Ch " + aiCtx.chapterId + ": " + aiCtx.chapterTitle : aiCtx.subjectName;
      const isInpUr = fn.containsUrduScript(fai.input) || aiCtx.isUrdu;
      const msgsHtml = fai.messages.length ? fai.messages.map(function(m) {
        const rtlCls = m.isUrdu ? " rtl-urdu" : "";
        const rtlAttr = m.isUrdu ? ' dir="rtl" lang="ur"' : "";
        if (m.role === "user") {
          return '<div class="fai-msg-row user"><div class="fai-msg-bubble' + rtlCls + '"' + rtlAttr + ">" + fn.esc(m.text) + "</div></div>";
        }
        const speakingThis = state.portalTtsPlaying && state.portalTtsSource === "floating_ai_" + m.id;
        return '<div class="fai-msg-row ai"><div class="fai-msg-bubble' + rtlCls + '"' + rtlAttr + ">" + formatPortalChatMd(m.text) + '</div><div class="fai-msg-tools"><button type="button" class="fai-tool-btn' + (speakingThis ? " is-active" : "") + '" data-pfai-speak="' + fn.esc(m.id) + '">' + (speakingThis ? "⏹ " + (isEn ? "Stop" : "रोकें") : "🔊 " + (isEn ? "Listen" : "सुनें")) + '</button><button type="button" class="fai-tool-btn' + (m.copied ? " is-done" : "") + '" data-pfai-copy="' + fn.esc(m.id) + '">' + (m.copied ? "✓ " + (isEn ? "Copied" : "कॉपी हुआ") : "📋 " + (isEn ? "Copy" : "कॉपी")) + '</button><button type="button" class="fai-tool-btn' + (m.savedCard ? " is-done" : "") + '" data-pfai-save="' + fn.esc(m.id) + '">' + (m.savedCard ? "✓ " + (isEn ? "Saved" : "सहेजा गया") : "🃏 " + (isEn ? "Save to Flashcards" : "फ़्लैशकार्ड में सहेजें")) + "</button></div></div>";
      }).join("") : '<div class="fai-welcome-card"><div class="fai-welcome-icon" aria-hidden="true">🤖</div><div class="fai-welcome-title">' + (isEn ? "Ask Anything About Class 12 BSEB" : "कक्षा 12 BSEB का कोई भी प्रश्न पूछें") + '</div><div class="fai-welcome-sub">' + fn.esc(isEn ? "Tap a quick chip below for " + (aiCtx.chapterTitle || aiCtx.subjectName) + ", snap a photo with 📷, or speak your doubt with 🎙️." : (aiCtx.chapterTitle || aiCtx.subjectName) + " के लिए नीचे दिए गए चिप दबाएँ, 📷 से प्रश्न स्कैन करें या 🎙️ से बोलकर पूछें।") + "</div></div>";
      const typingHtml = fai.busy ? '<div class="fai-msg-row ai"><div class="fai-msg-bubble"><div class="fai-typing-dots"><span></span><span></span><span></span></div></div></div>' : "";
      faiHost.innerHTML = '<div class="fai-backdrop" id="faiBackdrop"></div><section class="fai-drawer' + (fai.fullscreen ? " is-fullscreen" : "") + '" id="faiDrawer" role="dialog" aria-modal="true" aria-label="BSEB AI Tutor"><div class="fai-sheet-grabber" aria-hidden="true"></div><header class="fai-drawer-head"><div class="fai-head-left"><div class="fai-head-title-row"><span class="fai-head-title">🤖 ' + (isEn ? "BSEB AI Tutor" : "BSEB AI ट्यूटर") + "</span>" + (fai.onlineAiConfigured ? '<span class="fai-model-badge is-local">🌐 OpenCode</span>' : fai.localModelReady ? '<span class="fai-model-badge is-local">⚡ Lite AI</span>' : '<button type="button" class="fai-model-badge is-setup" id="faiSetupModel">⚙️ ' + (isEn ? "Setup Model" : "मॉडल सेटअप") + "</button>") + '</div><div class="fai-context-pill" title="' + fn.esc(ctxLabel) + '"><span class="fai-context-dot"></span><span>' + fn.esc(ctxLabel) + '</span></div></div><div class="fai-head-actions"><button type="button" class="fai-icon-btn" id="faiClear" title="' + (isEn ? "Clear chat" : "चैट साफ़ करें") + '">🧹</button><button type="button" class="fai-icon-btn" id="faiExpand" title="' + (fai.fullscreen ? "Exit fullscreen" : "Fullscreen") + '">' + (fai.fullscreen ? "⤡" : "⤢") + '</button><button type="button" class="fai-icon-btn" id="faiMin" title="' + (isEn ? "Minimize" : "बंद करें") + '">✕</button></div></header><div class="fai-chat-feed" id="faiChatFeed">' + msgsHtml + typingHtml + "</div>" + (fai.status ? '<div class="fai-status-bar" id="faiStatusBar">' + fn.esc(fai.status) + "</div>" : "") + '<div class="fai-prompt-rail"><button type="button" class="fai-prompt-chip" data-pfai-chip="explain">💡 ' + (isEn ? "Explain Simply" : "आसान भाषा में") + '</button><button type="button" class="fai-prompt-chip" data-pfai-chip="two_mark">✍️ ' + (isEn ? "2-Mark Answer" : "2-अंक उत्तर") + '</button><button type="button" class="fai-prompt-chip" data-pfai-chip="five_mark">📝 ' + (isEn ? "5-Mark Board Format" : "5-अंक बोर्ड फॉर्मेट") + '</button><button type="button" class="fai-prompt-chip" data-pfai-chip="trick">⚡ ' + (isEn ? "Memory Trick" : "याद करने की ट्रिक") + '</button><button type="button" class="fai-prompt-chip" data-pfai-chip="mcqs">❓ ' + (isEn ? "Ask 3 MCQs" : "3 MCQ पूछो") + '</button></div><div class="fai-composer">' + (fn.isPortalFeatureActive("ocr_tools") ? '<input type="file" id="faiWebOcrFile" accept="image/*" capture="environment" style="display:none;" /><button type="button" class="fai-composer-btn" id="faiOcr" title="' + (isEn ? "Snap Question (OCR)" : "प्रश्न स्कैन करें (OCR)") + '">📷</button><button type="button" class="fai-composer-btn" id="faiSelectArea" title="' + (isEn ? "Crop Screen Area" : "स्क्रीन भाग चुनें") + '">✂️</button>' : "") + '<button type="button" class="fai-composer-btn' + (fai.voiceListening ? " is-listening" : "") + '" id="faiVoice" title="' + (isEn ? "Voice Ask" : "बोलकर पूछें") + '">' + (fai.voiceListening ? "⏹" : "🎙️") + '</button><textarea class="fai-composer-input' + (isInpUr ? " rtl-urdu" : "") + '" id="faiInput" rows="1"' + (isInpUr ? ' dir="rtl" lang="ur"' : "") + ' placeholder="' + (isEn ? "Ask any Class 12 doubt, formula, or question..." : "कक्षा 12 का कोई भी प्रश्न या सूत्र पूछें...") + '">' + fn.esc(fai.input) + '</textarea><button type="button" class="fai-send-btn" id="faiSend"' + (fai.busy ? " disabled" : "") + ' title="' + (isEn ? "Send" : "भेजें") + '">➤</button></div></section>';
      function minimizeDrawer() {
        stopPortalVoice(true);
        fai.minimized = true;
        fai.fullscreen = false;
        renderFai();
      }
      state.portalMinimizeFaiDrawer = function() {
        if (fai.open && !fai.minimized) {
          stopPortalVoice(true);
          fai.minimized = true;
          fai.fullscreen = false;
          renderFai();
        }
      };
      state.portalIsFaiExpanded = function() {
        return Boolean(fai.open && !fai.minimized);
      };
      fn.syncPortalOverlayScrollLockAndFocus();
      const bd = document.getElementById("faiBackdrop");
      if (bd) bd.addEventListener("click", minimizeDrawer);
      const minBtn = document.getElementById("faiMin");
      if (minBtn) minBtn.addEventListener("click", minimizeDrawer);
      const expToggle = document.getElementById("faiExpand");
      if (expToggle) expToggle.addEventListener("click", function() {
        fai.fullscreen = !fai.fullscreen;
        renderFai();
        scrollFaiFeed();
      });
      const clearBtn = document.getElementById("faiClear");
      if (clearBtn) clearBtn.addEventListener("click", function() {
        fn.stopSpeechReadAloud();
        stopPortalVoice(true);
        fai.messages = [];
        fai.status = "";
        renderFai();
      });
      const setupBtn = document.getElementById("faiSetupModel");
      if (setupBtn) setupBtn.addEventListener("click", function() {
        if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === "function") {
          window.AndroidBridge.openSettings();
        } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettingsFromWeb === "function") {
          window.AndroidBridge.openSettingsFromWeb();
        }
      });
      faiHost.querySelectorAll("[data-pfai-chip]").forEach(function(chip) {
        chip.addEventListener("click", function() {
          sendPortalAiMessage(fai.input, chip.getAttribute("data-pfai-chip") || "explain");
        });
      });
      faiHost.querySelectorAll("[data-pfai-speak]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const id = btn.getAttribute("data-pfai-speak");
          const m = fai.messages.find(function(x) {
            return x.id === id;
          });
          if (!m) return;
          const srcKey = "floating_ai_" + m.id;
          if (state.portalTtsPlaying && state.portalTtsSource === srcKey) {
            fn.stopSpeechReadAloud();
            renderFai();
            return;
          }
          const plain = String(m.text || "").replace(/[#*`]/g, "").replace(/\s+/g, " ").trim();
          if (!plain) return;
          const lang = m.isUrdu ? "ur" : isEn ? "en" : "hi";
          fn.speakPortalOffline(plain, lang, srcKey);
          renderFai();
        });
      });
      faiHost.querySelectorAll("[data-pfai-copy]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const id = btn.getAttribute("data-pfai-copy");
          const m = fai.messages.find(function(x) {
            return x.id === id;
          });
          if (!m) return;
          const plain = String(m.text || "").replace(/^#{1,4}\s+/gm, "").replace(/\*\*/g, "").trim();
          function done() {
            m.copied = true;
            renderFai();
            setTimeout(function() {
              m.copied = false;
              if (fai.open && !fai.minimized) renderFai();
            }, 1800);
          }
          if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(plain).then(done).catch(done);
          } else {
            done();
          }
        });
      });
      faiHost.querySelectorAll("[data-pfai-save]").forEach(function(btn) {
        btn.addEventListener("click", function() {
          const id = btn.getAttribute("data-pfai-save");
          const idx = fai.messages.findIndex(function(x) {
            return x.id === id;
          });
          if (idx < 0) return;
          const aiM = fai.messages[idx];
          let prevU = null;
          for (let k = idx - 1; k >= 0; k--) {
            if (fai.messages[k].role === "user") {
              prevU = fai.messages[k];
              break;
            }
          }
          const curCtx = getPortalAiContext();
          const front = String(prevU && prevU.text || curCtx.chapterTitle || curCtx.subjectName).replace(/^📷\s*/, "").replace(/\s+/g, " ").trim().slice(0, 140);
          const back = String(aiM.text || "").replace(/[#*`]/g, "").trim().slice(0, 650);
          const list = fn.loadCustomFlashcardsPortal();
          list.unshift({
            id: "ai_fc_" + Date.now(),
            subjectId: curCtx.subjectId,
            chapterId: curCtx.chapterId,
            front: front || curCtx.subjectName,
            back,
            isUrdu: Boolean(aiM.isUrdu || fn.containsUrduScript(front + " " + back)),
            createdAt: Date.now()
          });
          fn.saveCustomFlashcardsPortal(list);
          aiM.savedCard = true;
          fai.status = isEn ? "✓ Saved to Flashcards (" + curCtx.subjectName + ")!" : "✓ फ़्लैशकार्ड में सहेजा गया (" + curCtx.subjectName + ")!";
          renderFai();
        });
      });
      const inp = document.getElementById("faiInput");
      if (inp) {
        let autoSize = function() {
          inp.style.height = "auto";
          inp.style.height = Math.min(112, Math.max(40, inp.scrollHeight)) + "px";
        };
        autoSize();
        inp.addEventListener("input", function() {
          fai.input = inp.value;
          autoSize();
        });
        inp.addEventListener("keydown", function(ev) {
          if (ev.key === "Enter" && !ev.shiftKey) {
            ev.preventDefault();
            if (fai.input.trim()) sendPortalAiMessage(fai.input);
          }
        });
      }
      const webOcrFile = document.getElementById("faiWebOcrFile");
      if (webOcrFile) {
        webOcrFile.addEventListener("change", async function() {
          const file = webOcrFile.files && webOcrFile.files[0];
          if (!file) return;
          fai.status = isEn ? "📷 Scanning question photo..." : "📷 प्रश्न की फ़ोटो स्कैन हो रही है...";
          renderFai();
          let found = "";
          try {
            if (typeof window.TextDetector === "function" && typeof createImageBitmap === "function") {
              const bmp = await createImageBitmap(file);
              const blocks = await new window.TextDetector().detect(bmp);
              found = blocks.map(function(b) {
                return String(b && b.rawValue || "").trim();
              }).filter(Boolean).join("\n").trim();
            }
          } catch (_e) {
          }
          if (found) {
            sendPortalAiMessage(found, "ocr");
          } else {
            fai.status = isEn ? "📷 Photo loaded. Full ML Kit OCR runs in the Android app." : "📷 फ़ोटो लोड हुई। पूर्ण ML Kit OCR Android ऐप में चलता है।";
            renderFai();
          }
        });
      }
      const ocrBtn = document.getElementById("faiOcr");
      if (ocrBtn) {
        ocrBtn.addEventListener("click", function() {
          if (typeof fn.canUseChatImageQuotaPortal === "function" && !fn.canUseChatImageQuotaPortal()) {
            const qCheck = fn.getChatImgQuotaPortal();
            fai.status = isEn ? `📷 Daily photo limit reached (${qCheck.used}/${qCheck.limit} at Lv.${fn.getPortalXpUnlocks().level}). Level up in XP Hub!` : `📷 आज की फ़ोटो सीमा पूर्ण (${qCheck.used}/${qCheck.limit}, Lv.${fn.getPortalXpUnlocks().level})। XP Hub में लेवल बढ़ाएँ!`;
            renderFai();
            return;
          }
          if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === "function") {
            if (typeof fn.consumeChatImageQuotaPortal === "function") fn.consumeChatImageQuotaPortal();
            fai.status = isEn ? "📷 Opening OCR Scanner (Hindi / English / Urdu)..." : "📷 OCR स्कैनर खुल रहा है (हिंदी / English / उर्दू)...";
            renderFai();
            try {
              window.AndroidBridge.captureAndRecognizeAnswer("floating_tutor");
              return;
            } catch (_e) {
            }
          }
          if (webOcrFile) {
            webOcrFile.value = "";
            webOcrFile.click();
          }
        });
      }
      const selectAreaBtn = document.getElementById("faiSelectArea");
      if (selectAreaBtn) selectAreaBtn.addEventListener("click", openPortalScreenCropOverlay);
      const voiceBtn = document.getElementById("faiVoice");
      if (voiceBtn) voiceBtn.addEventListener("click", togglePortalVoice);
      const sendBtn = document.getElementById("faiSend");
      if (sendBtn) sendBtn.addEventListener("click", function() {
        if (fai.input.trim()) sendPortalAiMessage(fai.input);
        else {
          fai.status = isEn ? "Type a doubt, snap with 📷, or tap a quick chip." : "अपना प्रश्न लिखें, 📷 से स्कैन करें या चिप दबाएँ।";
          renderFai();
        }
      });
      window.__faiExplainNow = function() {
        if (fai.input.trim()) sendPortalAiMessage(fai.input);
      };
    }
    function bootPortalRuntimeLifecycle() {
      document.addEventListener("click", function(ev) {
        if (state.portalViewAsMenuOpen && !(ev.target && ev.target.closest && ev.target.closest("#portalViewAsPillWrap"))) {
          state.portalViewAsMenuOpen = false;
          fn.renderPortalGlobalOverlays();
        }
        const target = ev.target && ev.target.closest ? ev.target.closest('button, a[href="#"]') : null;
        if (!target) return;
        if (target.tagName === "BUTTON") {
          const typeAttr = (target.getAttribute("type") || "").toLowerCase();
          if (typeAttr !== "submit") {
            ev.preventDefault();
          }
        } else if (target.tagName === "A" && target.getAttribute("href") === "#") {
          ev.preventDefault();
        }
      }, false);
      document.addEventListener("submit", function(ev) {
        ev.preventDefault();
      }, false);
      try {
        if (window.AndroidBridge) {
          const initialTheme = window.AndroidBridge.getThemeMode ? window.AndroidBridge.getThemeMode() : window.AndroidBridge.isDarkThemeActive && window.AndroidBridge.isDarkThemeActive() ? "amoled" : "light";
          const initialAccent = window.AndroidBridge.getCustomAccentHex ? window.AndroidBridge.getCustomAccentHex() : "";
          fn.applyAppAppearance(initialTheme, initialAccent, false);
        }
      } catch (e) {
        console.error("Could not apply saved app theme", e);
      }
      fn.loadSubjectsIndex();
      if (MODE === "tests") {
        fn.loadModelPapers();
        fn.renderTestsView();
      } else if (MODE === "revision") {
        fn.renderRevisionView();
      } else if (MODE === "notices") {
        fn.renderNoticesView();
      } else {
        fn.renderDashboard();
        const portalCountdownHandle = setInterval(function() {
          // No document.hidden guard: chat embeds / WebViews can report
          // hidden while the countdown is on screen, which froze the timer.
          if (MODE !== "dashboard") return;
          const slots = fn.getPortalCountdownSlots(state.countdownExamYear);
          if (!Array.isArray(slots) || slots.length === 0) return;
          const activeCd = slots.find((x) => x.subjectId === state.countdownSubjectId) || slots[0];
          if (!activeCd) return;
          _sharedUpdateCountdownDom(activeCd.examIso, "pCdDays", "pCdHours", "pCdMins", "cd-days", "cd-hours", "cd-mins");
        }, 1e3);
        const portalLiveSyncHandle = setInterval(function() {
          if (document.hidden) return;
          const activeEl = document.activeElement;
          const isTyping = activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT");
          if (MODE === "dashboard" && !state.activeTest && !state.pendingExamPortal && !isTyping && typeof fn.requestPortalCommunitySync === "function") {
            fn.requestPortalCommunitySync();
          }
        }, 45e3);
        window.addEventListener("pagehide", function() {
          clearInterval(portalCountdownHandle);
          clearInterval(portalLiveSyncHandle);
        });
      }
      window.addEventListener("pagehide", function() {
        try {
          fn.stopQrSprintTimer();
        } catch (_e) {
        }
        try {
          fn.stopQrAutoPlay();
        } catch (_e) {
        }
        try {
          fn.stopSpeechReadAloud();
        } catch (_e) {
        }
        try {
          if (typeof fn.stopTeamTestTimers === "function") fn.stopTeamTestTimers();
        } catch (_e) {
        }
        try {
          if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
          }
        } catch (_e) {
        }
        try {
          if (fn.portalFocusTimer && fn.portalFocusTimer.handle) {
            clearInterval(fn.portalFocusTimer.handle);
            fn.portalFocusTimer.handle = null;
          }
        } catch (_e) {
        }
      });
      document.addEventListener("visibilitychange", function() {
        if (document.hidden) {
          fn.recordExamFocusViolationPortal("tab_hidden");
        } else {
          if (state.pendingExamPortal || state.pendingSprintPortal) {
            state.examEnvPortal = fn.readExamEnvPortal();
            if (typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
          }
          if (MODE === "dashboard" && !state.activeTest && !state.pendingExamPortal && typeof fn.requestPortalCommunitySync === "function") {
            fn.requestPortalCommunitySync();
          }
        }
      });
      window.addEventListener("blur", function() {
        fn.recordExamFocusViolationPortal("window_blur");
      });
      window.addEventListener("online", function() {
        state.examEnvPortal = fn.readExamEnvPortal();
        if ((state.pendingExamPortal || state.pendingSprintPortal) && typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
      });
      window.addEventListener("offline", function() {
        state.examEnvPortal = fn.readExamEnvPortal();
        if ((state.pendingExamPortal || state.pendingSprintPortal) && typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
      });
      fn.syncNativeCompletedTestsCountPortal();
      window.__refreshPortalFai = renderFai;
      renderFai();
      fn.refreshPortalDigitalWellbeing();
      fn.fetchPortalRemoteConfigsOnStartup();
      fn.startPortalUninstallLockListener();
      fn.renderPortalGlobalOverlays();
      if (typeof fn.requestPortalCommunitySync === "function") fn.requestPortalCommunitySync();
    }
    const api = {
      sanitizePortalAasanReply,
      scrollFaiFeed,
      stopPortalVoice,
      sendPortalAiMessage,
      renderFai,
      bootPortalRuntimeLifecycle
    };
    ctx.registerFn(api);
    return api;
  }
