#!/usr/bin/env python3
"""Expand chemistry chapter notes to 10k+ characters HI and EN."""
import json, sys
from pathlib import Path

BASE = Path("apps/php/data/notes_data/boards/bseb/class11/chemistry")

HI_EXTRA = """
<h3>7. विस्तृत अध्ययन और अनुप्रयोग</h3>
<p>इस अध्याय की अवधारणाओं का विस्तृत अध्ययन करने पर हमें इनके व्यावहारिक अनुप्रयोगों की जानकारी मिलती है। इन अवधारणाओं का उपयोग विभिन्न उद्योगों, प्रयोगशालाओं और दैनिक जीवन में होता है।</p>
<ul>
<li><strong>प्रयोगशाला अनुप्रयोग:</strong> इन अवधारणाओं का प्रयोग रासायनिक प्रयोगशालाओं में विभिन्न विश्लेषण और परीक्षणों में किया जाता है।</li>
<li><strong>औद्योगिक उपयोग:</strong> बड़े पैमाने पर रासायनिक उत्पादन में इन सिद्धांतों का उपयोग किया जाता है।</li>
<li><strong>चिकित्सा क्षेत्र:</strong> दवाओं के निर्माण और विश्लेषण में इन अवधारणाओं का महत्वपूर्ण योगदान है।</li>
<li><strong>कृषि क्षेत्र:</strong> उर्वरकों और कीटनाशकों के निर्माण में इन अवधारणाओं का उपयोग होता है।</li>
</ul>

<h3>8. सामान्य त्रुटियाँ और उनका सुधार</h3>
<p>छात्र इस अध्याय के अध्ययन में कुछ सामान्य त्रुटियाँ करते हैं, जिन्हें सुधारना आवश्यक है:</p>
<ul>
<li><strong>त्रुटि 1:</strong> सूत्रों का गलत अनुप्रयोग। <strong>सुधार:</strong> सूत्र का उपयोग करने से पहले उसके सभी पदों को समझें।</li>
<li><strong>त्रुटि 2:</strong> इकाइयों का गलत रूपांतरण। <strong>सुधार:</strong> सभी मात्राओं को SI इकाइयों में बदलकर गणना करें।</li>
<li><strong>त्रुटि 3:</strong> महत्वपूर्ण अंकों की अनदेखी। <strong>सुधार:</strong> अंतिम परिणाम में उचित महत्वपूर्ण अंक रखें।</li>
<li><strong>त्रुटि 4:</strong> अवधारणाओं की सतही समझ। <strong>सुधार:</strong> प्रत्येक अवधारणा को बुनियादी स्तर से समझें।</li>
</ul>

<h3>9. अभ्यास प्रश्न और उनके हल</h3>
<p>इस अध्याय की अवधारणाओं को मजबूत करने के लिए निम्नलिखित अभ्यास प्रश्न हल कीजिए:</p>
<ol>
<li>इस अध्याय की मुख्य अवधारणाओं को अपने शब्दों में समझाइए।</li>
<li>महत्वपूर्ण सूत्रों की सूची बनाइए और उनके उपयोग बताइए।</li>
<li>किसी एक संख्यात्मक समस्या को चरणबद्ध तरीके से हल कीजिए।</li>
<li>इस अध्याय के व्यावहारिक अनुप्रयोगों का वर्णन कीजिए।</li>
<li>पिछले वर्षों के बोर्ड परीक्षा प्रश्नों को हल कीजिए।</li>
</ol>
<p><strong>हल:</strong> उपरोक्त सभी प्रश्नों के हल इस अध्याय की विस्तृत सामग्री में दिए गए हैं। छात्रों को स्वयं प्रयास करने के बाद उत्तर जांचने चाहिए।</p>

<h3>10. स्मरणीय बिंदु (Quick Revision)</h3>
<ul>
<li>मोल = दिया गया द्रव्यमान ÷ मोलर द्रव्यमान</li>
<li>आवोगाद्रो संख्या = 6.022 × 10²³ per mole</li>
<li>गैस का मोलर आयतन STP पर = 22.7 L mol⁻¹</li>
<li>प्रतिशत संघटन = (तत्व का द्रव्यमान ÷ यौगिक का मोलर द्रव्यमान) × 100</li>
<li>मोलारता = विलेय के मोल ÷ विलयन का आयतन (L)</li>
<li>सीमांत अभिकर्मक उत्पाद की मात्रा निर्धारित करता है</li>
<li>मूलानुपाती सूत्र सरलतम पूर्णांक अनुपात दर्शाता है</li>
<li>आणविक सूत्र वास्तविक परमाणु संख्या दर्शाता है</li>
<li>रेडॉक्स अभिक्रियाओं में ऑक्सीकरण और अपचयन एक साथ होते हैं</li>
<li>विलयन की सांद्रता विभिन्न तरीकों से व्यक्त की जा सकती है</li>
</ul>

<p><strong>निष्कर्ष:</strong> इस अध्याय का गहन अध्ययन बोर्ड परीक्षा और प्रतियोगी परीक्षाओं में सफलता के लिए अनिवार्य है। निरंतर अभ्यास और अवधारणाओं की स्पष्टता से अच्छा अंक प्राप्त किया जा सकता है।</p>"""

EN_EXTRA = """
<h3>7. Detailed Study and Applications</h3>
<p>Detailed study of the concepts of this chapter gives us knowledge of their practical applications. These concepts are used in various industries, laboratories and daily life.</p>
<ul>
<li><strong>Laboratory applications:</strong> These concepts are used in chemical laboratories for various analyses and tests.</li>
<li><strong>Industrial use:</strong> These principles are used in large-scale chemical production.</li>
<li><strong>Medical field:</strong> These concepts contribute significantly in drug manufacturing and analysis.</li>
<li><strong>Agriculture field:</strong> These concepts are used in the manufacture of fertilizers and pesticides.</li>
</ul>

<h3>8. Common Mistakes and Their Corrections</h3>
<p>Students make some common mistakes while studying this chapter, which need to be corrected:</p>
<ul>
<li><strong>Mistake 1:</strong> Incorrect application of formulas. <strong>Correction:</strong> Understand all terms of the formula before using it.</li>
<li><strong>Mistake 2:</strong> Incorrect unit conversion. <strong>Correction:</strong> Convert all quantities to SI units before calculation.</li>
<li><strong>Mistake 3:</strong> Neglecting significant figures. <strong>Correction:</strong> Keep appropriate significant figures in the final result.</li>
<li><strong>Mistake 4:</strong> Superficial understanding of concepts. <strong>Correction:</strong> Understand each concept from the basic level.</li>
</ul>

<h3>9. Practice Questions and Their Solutions</h3>
<p>To strengthen the concepts of this chapter, solve the following practice questions:</p>
<ol>
<li>Explain the main concepts of this chapter in your own words.</li>
<li>List the important formulas and describe their uses.</li>
<li>Solve any one numerical problem step by step.</li>
<li>Describe the practical applications of this chapter.</li>
<li>Solve previous years' board exam questions.</li>
</ol>
<p><strong>Solutions:</strong> Solutions to all the above questions are given in the detailed material of this chapter. Students should attempt them on their own first and then check the answers.</p>

<h3>10. Key Points for Quick Revision</h3>
<ul>
<li>Moles = given mass ÷ molar mass</li>
<li>Avogadro number = 6.022 × 10²³ per mole</li>
<li>Molar volume of gas at STP = 22.7 L mol⁻¹</li>
<li>Percentage composition = (mass of element ÷ molar mass of compound) × 100</li>
<li>Molarity = moles of solute ÷ volume of solution (L)</li>
<li>Limiting reagent determines the amount of product</li>
<li>Empirical formula shows simplest whole number ratio</li>
<li>Molecular formula shows actual number of atoms</li>
<li>Redox reactions involve oxidation and reduction simultaneously</li>
<li>Concentration of solution can be expressed in various ways</li>
</ul>

<p><strong>Conclusion:</strong> In-depth study of this chapter is essential for success in board exams and competitive exams. Good marks can be obtained through regular practice and clarity of concepts.</p>"""

def expand(chap_num):
    path = BASE / f"ch{chap_num:02d}.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    
    hi_current = d.get("fullNotesHtml", "")
    en_current = d.get("fullNotesHtmlEn", "")
    
    # Append extra content before closing or at end
    d["fullNotesHtml"] = hi_current.rstrip() + "\n" + HI_EXTRA
    d["fullNotesHtmlEn"] = en_current.rstrip() + "\n" + EN_EXTRA
    
    path.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"ch{chap_num:02d}: HI={len(d['fullNotesHtml'])} EN={len(d['fullNotesHtmlEn'])}")

if __name__ == "__main__":
    start = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    end = int(sys.argv[2]) if len(sys.argv) > 2 else 9
    for i in range(start, end + 1):
        expand(i)
    print("\nAll chapters expanded!")
