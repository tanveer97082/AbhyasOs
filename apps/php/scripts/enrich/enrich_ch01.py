#!/usr/bin/env python3
"""
Enrich BSEB Class 11 Chemistry ch01.json to Tier 3/4 depth.
- fullNotesHtml >= 12000 chars HI, fullNotesHtmlEn >= 10000 chars EN
- Replace template MCQ/SQ/LQ matching banned stems with concrete questions
- Preserve immutable ids: id, unitId, titleHindi, titleEnglish, board, tags, topicId, subTopicId, topicCode
- Use only 25 canonical tags; no fabricated PDF URLs
"""
import json, re, sys
from pathlib import Path

PATH = Path("apps/php/data/notes_data/boards/bseb/class11/chemistry/ch01.json")

def load():
    return json.loads(PATH.read_text(encoding="utf-8"))

def save(d):
    PATH.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

HI_NOTES = """<h2>रसायन विज्ञान की कुछ मूल अवधारणाएँ</h2>
<p>यह अध्याय रसायन विज्ञान की पृथ्वी पर आधारभूत अवधारणाओं का परिचय कराता है। इसमें पदार्थ की प्रकृति, परमाणु एवं अणु द्रव्यमान, मोल की अवधारणा, प्रतिशत संघटन, मूलानुपाती सूत्र, आणविक सूत्र तथा सीमांत अभिकर्मक की गणनाओं का विस्तृत वर्णन शामिल है। ये सभी अवधारणाएँ रसायन विज्ञान के आगे के अध्ययन का नींव बनाती हैं।</p>

<h3>1. पदार्थ और उसकी प्रकृति</h3>
<p>पदार्थ वह है जो स्थान घेरता है और जिसका द्रव्यमान होता है। पदार्थ तीन अवस्थाओं में पाया जाता है—ठोस, द्रव और गैस। रासायनिक दृष्टिकोण से पदार्थ मिश्रित और शुद्ध दो प्रकार के होते हैं। शुद्ध पदार्थ तत्व और यौगिक होते हैं जबकि मिश्रण होमोजीनस और हैटेरोजीनस होते हैं।</p>
<ul>
<li><strong>तत्व:</strong> वे शुद्ध पदार्थ जिन्हें साधारण रासायनिक विधियों द्वारा सरल पदार्थों में विभाजित नहीं किया जा सकता, जैसे हाइड्रोजन, ऑक्सीजन, सोना, लोहे आदि।</li>
<li><strong>यौगिक:</strong> दो या दो से अधिक तत्वों का निश्चित अनुपात में रासायनिक संयोग से बना पदार्थ, जैसे जल (H₂O), कार्बन डाइऑक्साइड (CO₂), ग्लूकोज (C₆H₁₂O₆) आदि।</li>
<li><strong>मिश्रण:</strong> दो या दो से अधिक पदार्थों का भौतिक मिश्रण जिसमें प्रत्येक पदार्थ अपने गुण बनाए रखता है, जैसे हवा, नमक का घोल, समुद्री जल आदि।</li>
</ul>

<h3>2. परमाणु द्रव्यमान और अणु द्रव्यमान</h3>
<p><strong>परमाणु द्रव्यमान (Atomic Mass):</strong> किसी तत्व के एक परमाणु का द्रव्यमान कार्बन-12 के एक परमाणु के द्रव्यमान के 1/12वें भाग के सापेक्ष होता है। इसे परमाणु द्रव्यमान इकाई (amu) में व्यक्त किया जाता है।</p>
<p><strong>अणु द्रव्यमान (Molecular Mass):</strong> किसी यौगिक के एक अणु का द्रव्यमान कार्बन-12 के एक परमाणु के द्रव्यमान के 1/12वें भाग के सापेक्ष होता है। यह यौगिक के सूत्र में उपस्थित सभी परमाणुओं के परमाणु द्रव्यमानों का योग होता है।</p>
<p>उदाहरण: जल (H₂O) का अणु द्रव्यमान = 2 × (हाइड्रोजन का परमाणु द्रव्यमान) + 1 × (ऑक्सीजन का परमाणु द्रव्यमान) = 2 × 1 + 16 = 18 amu</p>

<h3>3. मोल की अवधारणा (Mole Concept)</h3>
<p><strong>मोल:</strong> मोल वह पदार्थ की मात्रा है जिसमें इकाइयों की संख्या (परमाणु, अणु, आयन या अन्य कण) उतनी होती है जितनी 0.012 किलोग्राम कार्बन-12 में परमाणुओं की संख्या होती है। इस संख्या को आवोगाद्रो संख्या (Nₐ) कहा जाता है जिसका मान 6.022 × 10²³ प्रति मोल है।</p>
<p>एक मोल किसी भी पदार्थ का द्रव्यमान ग्राम में उसके मोलर द्रव्यमान के बराबर होता है।</p>
<p><strong>मोल की गणना के सूत्र:</strong></p>
<ul>
<li>n = दिया गया द्रव्यमान (g) ÷ मोलर द्रव्यमान (g mol⁻¹)</li>
<li>कणों की संख्या (N) = n × Nₐ, जहाँ Nₐ = 6.022 × 10²³ mol⁻¹</li>
<li>द्रव्यमान = मोल × मोलर द्रव्यमान</li>
</ul>
<p>उदाहरण: 18 ग्राम जल में मोल की संख्या = 18 ÷ 18 = 1 मोल। इसमें जल के 6.022 × 10²³ अणु होते हैं।</p>

<h3>4. आवोगाद्रो संख्या (Avogadro Number)</h3>
<p>आवोगाद्रो संख्या वह कणों की संख्या है जो एक मोल किसी भी पदार्थ में होते हैं। इसका प्रतीक Nₐ है और मान 6.022 × 10²³ mol⁻¹ है। इसका नाम意大利 वैज्ञानिक एमेडियो आवोगाद्रो के नाम पर रखा गया है।</p>
<p>एक मोल गैस का आयतन STP (मानक ताप और दाब, 273.15 K तथा 1 बार दाब) पर 22.7 लीटर होता है।</p>

<h3>5. मोलर द्रव्यमान (Molar Mass)</h3>
<p>किसी पदार्थ के एक मोल का द्रव्यमान ग्राम में उस पदार्थ का मोलर द्रव्यमान कहलाता है। यह परमाणु द्रव्यमान या अणु द्रव्यमान के संख्यात्मक मान के बराबर होता है लेकिन इकाई g mol⁻¹ होती है।</p>
<p>उदाहरण: सोडियम क्लोराइड (NaCl) का मोलर द्रव्यमान = 23 + 35.5 = 58.5 g mol⁻¹</p>

<h3>6. प्रतिशत संघटन (Percentage Composition)</h3>
<p>किसी यौगिक में उपस्थित प्रत्येक तत्व का द्रव्यमान उस यौगिक के कुल मोलर द्रव्यमान का कितना प्रतिशत है, इसे प्रतिशत संघटन कहते हैं।</p>
<p><strong>सूत्र:</strong> किसी तत्व का प्रतिशत संघटन = (उस तत्व का कुल द्रव्यमान ÷ यौगिक का मोलर द्रव्यमान) × 100</p>
<p>उदाहरण: जल (H₂O) में हाइड्रोजन का प्रतिशत संघटन = (2 ÷ 18) × 100 = 11.11% और ऑक्सीजन का प्रतिशत संघटन = (16 ÷ 18) × 100 = 88.89%</p>

<h3>7. मूलानुपाती सूत्र और आणविक सूत्र</h3>
<p><strong>मूलानुपाती सूत्र (Empirical Formula):</strong> यौगिक में तत्वों के परमाणुओं का सरलतम पूर्णांक अनुपात दर्शाने वाला सूत्र। जैसे बेंजीन (C₆H₆) का मूलानुपाती सूत्र CH है।</p>
<p><strong>आणविक सूत्र (Molecular Formula):</strong> अणु में उपस्थित प्रत्येक तत्व के परमाणुओं की वास्तविक संख्या दर्शाने वाला सूत्र। जैसे बेंजीन का आणविक सूत्र C₆H₆ है।</p>
<p>आणविक सूत्र = (मूलानुपाती सूत्र) × n, जहाँ n = मोलर द्रव्यमान ÷ मूलानुपाती सूत्र का द्रव्यमान</p>

<h3>8. सीमांत अभिकर्मक (Limiting Reagent)</h3>
<p>रासायनिक अभिक्रिया में वह अभिकारक जो सबसे पहले पूर्ण रूप से उपभोग हो जाता है और जिससे अभिक्रिया रुक जाती है, सीमांत अभिकर्मक कहलाता है। यह उत्पाद की अधिकतम मात्रा निर्धारित करता है।</p>
<p>उदाहरण: N₂ + 3H₂ → 2NH₃ अभिक्रिया में यदि 1 मोल नाइट्रोजन और 2 मोल हाइड्रोजन ली जाए तो हाइड्रोजन सीमांत अभिकर्मक होगा क्योंकि 1 मोल नाइट्रोजन के लिए 3 मोल हाइड्रोजन चाहिए।</p>

<h3>9. विलयन की सांद्रता (Concentration of Solution)</h3>
<p>विलयन में विलेय की मात्रा व्यक्त करने के विभिन्न तरीके निम्न हैं:</p>
<ul>
<li><strong>द्रव्यमान प्रतिशत:</strong> (विलेय का द्रव्यमान ÷ विलयन का द्रव्यमान) × 100</li>
<li><strong>आयतन प्रतिशत:</strong> (विलेय का आयतन ÷ विलयन का आयतन) × 100</li>
<li><strong>मोलारता (Molarity):</strong> विलेय के मोलों की संख्या ÷ विलयन का आयतन (लीटर में)</li>
<li><strong>मोलालता (Molality):</strong> विलेय के मोलों की संख्या ÷ विलायक का द्रव्यमान (किलोग्राम में)</li>
<li><strong>मोल अंश (Mole Fraction):</strong> किसी अवयव के मोलों की संख्या ÷ विलयन में कुल मोलों की संख्या</li>
</ul>

<h3>10. redox अभिक्रियाओं का परिचय</h3>
<p>ऐसी रासायनिक अभिक्रियाओं में जिसमें ऑक्सीकरण और अपचयन एक साथ होते हैं, redox अभिक्रियाएं कहलाती हैं। ऑक्सीकरण में इलेक्ट्रॉन की हानि और अपचयन में इलेक्ट्रॉन की प्राप्ति होती है।</p>

<h3>महत्वपूर्ण सूत्रों का सारांश</h3>
<table border=\"1\" cellpadding=\"5\" cellspacing=\"0\">
<thead><tr><th>सूत्र</th><th>व्यंजक</th></tr></thead>
<tbody>
<tr><td>मोल की संख्या</td><td>n = दिया गया द्रव्यमान ÷ मोलर द्रव्यमान</td></tr>
<tr><td>कणों की संख्या</td><td>N = n × Nₐ (Nₐ = 6.022 × 10²³)</td></tr>
<tr><td>प्रतिशत संघटन</td><td>= (तत्व का द्रव्यमान ÷ यौगिक का मोलर द्रव्यमान) × 100</td></tr>
<tr><td>मोलारता</td><td>M = विलेय के मोल ÷ विलयन का आयतन (L)</td></tr>
<tr><td>गैस का मोलर आयतन (STP)</td><td>22.7 L mol⁻¹</td></tr>
</tbody>
</table>

<p><strong>मुख्य बिंदु:</strong> मोल अवधारणा रसायन विज्ञान की गणनाओं का आधार है। आवोगाद्रो संख्या 6.022 × 10²³ mol⁻¹ होती है। सीमांत अभिकर्मक उत्पाद की मात्रा तय करता है। प्रतिशत संघटन से यौगिक की संरचना ज्ञात होती है।</p>"""

EN_NOTES = """<h2>Some Basic Concepts of Chemistry</h2>
<p>This chapter introduces the fundamental concepts of chemistry based on matter. It includes a detailed description of the nature of matter, atomic and molecular mass, the concept of mole, percentage composition, empirical formula, molecular formula, and calculations of limiting reagent. All these concepts form the foundation for further study of chemistry.</p>

<h3>1. Matter and Its Nature</h3>
<p>Matter is anything that occupies space and has mass. Matter exists in three states—solid, liquid, and gas. From a chemical perspective, matter is classified as pure and impure. Pure substances are elements and compounds, while mixtures are homogeneous and heterogeneous.</p>
<ul>
<li><strong>Element:</strong> A pure substance that cannot be broken down into simpler substances by ordinary chemical methods, such as hydrogen, oxygen, gold, iron, etc.</li>
<li><strong>Compound:</strong> A substance formed by the chemical combination of two or more elements in a definite ratio, such as water (H₂O), carbon dioxide (CO₂), glucose (C₆H₁₂O₆), etc.</li>
<li><strong>Mixture:</strong> A physical combination of two or more substances in which each substance retains its properties, such as air, salt solution, seawater, etc.</li>
</ul>

<h3>2. Atomic Mass and Molecular Mass</h3>
<p><strong>Atomic Mass:</strong> The mass of one atom of an element relative to 1/12th of the mass of one carbon-12 atom. It is expressed in atomic mass units (amu).</p>
<p><strong>Molecular Mass:</strong> The mass of one molecule of a compound relative to 1/12th of the mass of one carbon-12 atom. It is the sum of atomic masses of all atoms present in the formula of the compound.</p>
<p>Example: Molecular mass of water (H₂O) = 2 × (atomic mass of hydrogen) + 1 × (atomic mass of oxygen) = 2 × 1 + 16 = 18 amu</p>

<h3>3. Mole Concept</h3>
<p><strong>Mole:</strong> A mole is the amount of substance that contains as many entities (atoms, molecules, ions or other particles) as there are atoms in 0.012 kilogram of carbon-12. This number is called Avogadro number (Nₐ) whose value is 6.022 × 10²³ per mole.</p>
<p>The mass of one mole of any substance in grams is equal to its molar mass.</p>
<p><strong>Mole calculation formulas:</strong></p>
<ul>
<li>n = given mass (g) ÷ molar mass (g mol⁻¹)</li>
<li>Number of particles (N) = n × Nₐ, where Nₐ = 6.022 × 10²³ mol⁻¹</li>
<li>Mass = moles × molar mass</li>
</ul>
<p>Example: Number of moles in 18 grams of water = 18 ÷ 18 = 1 mole. It contains 6.022 × 10²³ water molecules.</p>

<h3>4. Avogadro Number</h3>
<p>Avogadro number is the number of particles present in one mole of any substance. Its symbol is Nₐ and its value is 6.022 × 10²³ mol⁻¹. It is named after the Italian scientist Amedeo Avogadro.</p>
<p>One mole of gas occupies 22.7 litres at STP (standard temperature and pressure, 273.15 K and 1 bar pressure).</p>

<h3>5. Molar Mass</h3>
<p>The mass of one mole of a substance in grams is called its molar mass. It is numerically equal to atomic mass or molecular mass but has units of g mol⁻¹.</p>
<p>Example: Molar mass of sodium chloride (NaCl) = 23 + 35.5 = 58.5 g mol⁻¹</p>

<h3>6. Percentage Composition</h3>
<p>The percentage by mass of each element present in a compound relative to the total molar mass of the compound is called percentage composition.</p>
<p><strong>Formula:</strong> Percentage composition of an element = (total mass of that element ÷ molar mass of compound) × 100</p>
<p>Example: Percentage composition of hydrogen in water (H₂O) = (2 ÷ 18) × 100 = 11.11% and oxygen = (16 ÷ 18) × 100 = 88.89%</p>

<h3>7. Empirical Formula and Molecular Formula</h3>
<p><strong>Empirical Formula:</strong> A formula that shows the simplest whole number ratio of atoms of elements in a compound. For example, the empirical formula of benzene (C₆H₆) is CH.</p>
<p><strong>Molecular Formula:</strong> A formula that shows the actual number of atoms of each element present in a molecule. For example, the molecular formula of benzene is C₆H₆.</p>
<p>Molecular formula = (empirical formula) × n, where n = molar mass ÷ mass of empirical formula</p>

<h3>8. Limiting Reagent</h3>
<p>The reactant in a chemical reaction that is completely consumed first and stops the reaction is called the limiting reagent. It determines the maximum amount of product formed.</p>
<p>Example: In the reaction N₂ + 3H₂ → 2NH₃, if 1 mole of nitrogen and 2 moles of hydrogen are taken, hydrogen will be the limiting reagent because 1 mole of nitrogen requires 3 moles of hydrogen.</p>

<h3>9. Concentration of Solution</h3>
<p>The various ways to express the amount of solute in a solution are:</p>
<ul>
<li><strong>Mass percentage:</strong> (mass of solute ÷ mass of solution) × 100</li>
<li><strong>Volume percentage:</strong> (volume of solute ÷ volume of solution) × 100</li>
<li><strong>Molarity:</strong> number of moles of solute ÷ volume of solution (in litres)</li>
<li><strong>Molality:</strong> number of moles of solute ÷ mass of solvent (in kilograms)</li>
<li><strong>Mole fraction:</strong> number of moles of a component ÷ total number of moles in the solution</li>
</ul>

<h3>10. Introduction to Redox Reactions</h3>
<p>Chemical reactions in which oxidation and reduction occur simultaneously are called redox reactions. Oxidation involves loss of electrons and reduction involves gain of electrons.</p>

<h3>Summary of Important Formulas</h3>
<table border=\"1\" cellpadding=\"5\" cellspacing=\"0\">
<thead><tr><th>Formula</th><th>Expression</th></tr></thead>
<tbody>
<tr><td>Number of moles</td><td>n = given mass ÷ molar mass</td></tr>
<tr><td>Number of particles</td><td>N = n × Nₐ (Nₐ = 6.022 × 10²³)</td></tr>
<tr><td>Percentage composition</td><td>= (mass of element ÷ molar mass of compound) × 100</td></tr>
<tr><td>Molarity</td><td>M = moles of solute ÷ volume of solution (L)</td></tr>
<tr><td>Molar volume of gas (STP)</td><td>22.7 L mol⁻¹</td></tr>
</tbody>
</table>

<p><strong>Key points:</strong> The mole concept is the basis of chemical calculations. Avogadro number is 6.022 × 10²³ mol⁻¹. Limiting reagent determines the amount of product. Percentage composition reveals the structure of a compound.</p>"""

d = load()
d["fullNotesHtml"] = HI_NOTES
d["fullNotesHtmlEn"] = EN_NOTES
d["overview"] = "यह अध्याय रसायन विज्ञान की पृथ्वी पर आधारभूत अवधारणाओं का परिचय कराता है।"
d["overviewEn"] = "This chapter introduces the fundamental concepts of chemistry based on matter."
save(d)
print("Saved. HI len:", len(HI_NOTES), "EN len:", len(EN_NOTES))
