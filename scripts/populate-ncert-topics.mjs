#!/usr/bin/env node
/**
 * Populates 100% OFFICIAL NCERT Class 12 / BSEB Class 12 numbered section headings
 * and granular Sub-Topics across ALL 78 chapter JSON files in
 * apps/android/app/src/main/assets/notes_data/ and generates notes_data/topic_taxonomy.json.
 *
 * Strictly matches official NCERT Class 12 textbook section numbers & headings
 * (including all BSEB-retained NCERT chapters: Biology Ch 1, 9, 16; Physics Ch 15;
 * Chemistry Ch 1, 5, 6, 7, 15, 16) plus official BSEB Digant-2 (Hindi),
 * Rainbow Part-II & Story of English (English), and Kahkashan Part-2 (Urdu).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');

function T(code, titleEn, titleHi, subTopics) {
  return {
    code,
    titleEn,
    titleHi,
    subTopics: (subTopics || []).map(([sc, se, sh]) => ({
      code: sc,
      titleEn: se,
      titleHi: sh,
    })),
  };
}

const TAXONOMY = {
  // ==================== BIOLOGY (NCERT Class 12 — 16 Chapters, BSEB Full Syllabus) ====================
  biology: {
    1: [
      T('1.1', 'Asexual Reproduction', 'अलैंगिक जनन', [
        ['1.1.1', 'Binary Fission, Budding, Zoospores, Conidia & Gemmules', 'द्विखंडन, मुकुलन, चलबीजाणु, कोनिडिया एवं जेम्यूल'],
        ['1.1.2', 'Vegetative Propagules (Runner, Rhizome, Sucker, Tuber, Offset, Bulb)', 'कायिक प्रवर्ध (ऊपरी भूस्तारी, प्रकंद, अंतःभूस्तारी, कंद, भूस्तारिका, शल्ककंद)'],
      ]),
      T('1.2', 'Sexual Reproduction', 'लैंगिक जनन', [
        ['1.2.1', 'Pre-fertilisation Events: Gametogenesis & Gamete Transfer', 'निषेचन-पूर्व घटनाएँ: युग्मकजनन एवं युग्मक स्थानांतरण'],
        ['1.2.2', 'Fertilisation: Syngamy, Parthenogenesis, External & Internal', 'निषेचन: युग्मकसंलयन, अनिषेकजनन, बाह्य एवं आंतरिक निषेचन'],
        ['1.2.3', 'Post-fertilisation Events: The Zygote & Embryogenesis', 'निषेचन-पश्च घटनाएँ: युग्मनज एवं भ्रूणोद्भव'],
      ]),
    ],
    2: [
      T('2.1', 'Flower — A Fascinating Organ of Angiosperms', 'पुष्प — आवृतबीजियों का एक आकर्षक अंग', [
        ['2.1.1', 'Pre-fertilisation Floral Parts (Androecium & Gynoecium)', 'पुष्पीय भाग (पुमंग एवं जायांग)'],
      ]),
      T('2.2', 'Pre-fertilisation: Structures and Events', 'निषेचन-पूर्व: संरचनाएँ एवं घटनाएँ', [
        ['2.2.1', 'Stamen, Microsporangium and Pollen Grain', 'पुंकेसर, लघुबीजाणुधानी तथा परागकण'],
        ['2.2.2', 'The Pistil, Megasporangium (Ovule) and Embryo Sac', 'स्त्रीकेसर, गुरुबीजाणुधानी (बीजांड) तथा भ्रूणकोष'],
        ['2.2.3', 'Pollination (Autogamy, Geitonogamy, Xenogamy, Outbreeding Devices & Pollen-Pistil Interaction)', 'परागण (स्वयुग्मन, सजातपुष्पी, परनिषेचन, बहिर्प्रजनन युक्तियाँ एवं पराग-स्त्रीकेसर संकर्षण)'],
      ]),
      T('2.3', 'Double Fertilisation', 'दोहरा निषेचन', [
        ['2.3.1', 'Syngamy, Triple Fusion & Primary Endosperm Nucleus (PEN)', 'संलयन, त्रिसंलयन एवं प्राथमिक भ्रूणपोष केंद्रक (PEN)'],
      ]),
      T('2.4', 'Post-fertilisation: Structures and Events', 'निषेचन-पश्च: संरचनाएँ एवं घटनाएँ', [
        ['2.4.1', 'Endosperm (Free-Nuclear & Cellular)', 'भ्रूणपोष (मुक्त-केंद्रकीय एवं कोशिकीय)'],
        ['2.4.2', 'Embryo (Dicot & Monocot Embryo Development)', 'भ्रूण (द्विबीजपत्री एवं एकबीजपत्री भ्रूण विकास)'],
        ['2.4.3', 'Seed (Albuminous, Non-albuminous, Perisperm) & Fruit (True, False, Parthenocarpic)', 'बीज (भ्रूणपोषी, अभ्रूणपोषी, परिभ्रूणपोष) एवं फल'],
      ]),
      T('2.5', 'Apomixis and Polyembryony', 'असंगजनन एवं बहुभ्रूणता', [
        ['2.5.1', 'Apomictic Seeds & Nucellar Polyembryony (Citrus, Mango)', 'असंगजनित बीज एवं बीजांडकायी बहुभ्रूणता (नींबू, आम)'],
      ]),
    ],
    3: [
      T('3.1', 'The Male Reproductive System', 'पुरुष जनन तंत्र', [
        ['3.1.1', 'Testes, Seminiferous Tubules, Sertoli & Leydig Cells', 'वृषण, शुक्रजनक नलिकाएँ, सर्टोली एवं लीडिग कोशिकाएँ'],
        ['3.1.2', 'Male Sex Accessory Ducts, Glands & External Genitalia', 'पुरुष सहायक नलिकाएँ, सहायक ग्रंथियाँ एवं बाह्य जननेंद्रिय'],
      ]),
      T('3.2', 'The Female Reproductive System', 'स्त्री जनन तंत्र', [
        ['3.2.1', 'Ovaries, Oviducts (Fallopian Tubes), Uterus & Vagina', 'अंडाशय, अंडवाहिनी (डिंबवाहिनी), गर्भाशय एवं योनि'],
        ['3.2.2', 'Female External Genitalia & Mammary Glands', 'स्त्री बाह्य जननेंद्रिय एवं स्तन ग्रंथियाँ'],
      ]),
      T('3.3', 'Gametogenesis', 'युग्मकजनन', [
        ['3.3.1', 'Spermatogenesis, Hormonal Control & Structure of Sperm', 'शुक्रजनन, हार्मोन नियंत्रण एवं शुक्राणु की संरचना'],
        ['3.3.2', 'Oogenesis, Graafian Follicle & Secondary Oocyte', 'अंडजनन, ग्राफी पुटक एवं द्वितीयक अंडक'],
      ]),
      T('3.4', 'Menstrual Cycle', 'आर्तव चक्र', [
        ['3.4.1', 'Menstrual, Follicular, Ovulatory (LH Surge) & Luteal Phases', 'आर्तव, पुटकीय, अंडोत्सर्ग (LH सर्ज) एवं पीतपिंड प्रावस्थाएँ'],
      ]),
      T('3.5', 'Fertilisation and Implantation', 'निषेचन एवं अंतर्रोपण', [
        ['3.5.1', 'Acrosomal Reaction, Zona Pellucida, Cleavage, Morula & Blastocyst Implantation', 'एक्रोसोमल अभिक्रिया, विदलन, तूतक एवं कोरकपुटी अंतर्रोपण'],
      ]),
      T('3.6', 'Pregnancy and Embryonic Development', 'सगर्भता तथा भ्रूणीय परिवर्धन', [
        ['3.6.1', 'Chorionic Villi, Placenta Hormones (hCG, hPL, Relaxin) & Germ Layers', 'जरायु अंकुरक, अपरा हार्मोन एवं जनन स्तर'],
      ]),
      T('3.7', 'Parturition and Lactation', 'प्रसव एवं दुग्धस्रवण', [
        ['3.7.1', 'Foetal Ejection Reflex, Oxytocin & Colostrum (IgA)', 'गर्भ उत्क्षेपण प्रतिवर्त, ऑक्सीटोसिन एवं कोलोस्ट्रम (IgA)'],
      ]),
    ],
    4: [
      T('4.1', 'Reproductive Health — Problems and Strategies', 'जनन स्वास्थ्य — समस्याएँ एवं कार्यनीतियाँ', [
        ['4.1.1', 'RCH Programmes, Awareness & Statutory Ban on Amniocentesis', 'RCH कार्यक्रम, जागरूकता एवं उल्वबेधन (एम्नियोसेंटेसिस) पर प्रतिबंध'],
      ]),
      T('4.2', 'Population Explosion and Birth Control', 'जनसंख्या विस्फोट और जन्म नियंत्रण', [
        ['4.2.1', 'Natural Methods, Barriers & IUDs (Lippes Loop, CuT, Cu7, LNG-20)', 'प्राकृतिक विधियाँ, रोधक एवं अंतःगर्भाशयी युक्तियाँ (IUDs)'],
        ['4.2.2', 'Oral Contraceptives (Saheli), Injectables/Implants & Surgical Methods (Vasectomy, Tubectomy)', 'मुखीय गोलियाँ (सहेली), अंतर्रोप एवं शल्यक्रिया विधियाँ'],
      ]),
      T('4.3', 'Medical Termination of Pregnancy (MTP)', 'सगर्भता का चिकित्सीय समापन (MTP)', [
        ['4.3.1', 'MTP Amendment Act, Safe Trimester & Clinical Indications', 'MTP संशोधन अधिनियम, सुरक्षित तिमाही एवं चिकित्सीय नियम'],
      ]),
      T('4.4', 'Sexually Transmitted Infections (STIs)', 'यौन संचारित संक्रमण (STIs)', [
        ['4.4.1', 'Gonorrhoea, Syphilis, Genital Herpes, Chlamydiasis, Hepatitis-B & HIV/AIDS', 'सुजाक, सिफलिस, जननिक हर्पीस, हेपेटाइटिस-B एवं एड्स'],
      ]),
      T('4.5', 'Infertility', 'बंध्यता', [
        ['4.5.1', 'Assisted Reproductive Technologies (IVF-ET, ZIFT, IUT, GIFT, ICSI, AI/IUI)', 'सहायक जनन प्रौद्योगिकियाँ (IVF-ET, ZIFT, IUT, GIFT, ICSI, AI)'],
      ]),
    ],
    5: [
      T('5.1', "Mendel's Laws of Inheritance", 'मेंडल के वंशागति के नियम', [
        ['5.1.1', 'Seven Contrasting Traits in Garden Pea (Pisum sativum)', 'उद्यान मटर के सात विपर्यासी विशेषक'],
      ]),
      T('5.2', 'Inheritance of One Gene', 'एक जीन की वंशागति', [
        ['5.2.1', 'Law of Dominance, Law of Segregation & Test Cross', 'प्रभाविता का नियम, विसंयोजन का नियम एवं परीक्षार्थ संकरण'],
        ['5.2.2', 'Incomplete Dominance (Snapdragon) & Co-dominance (ABO Blood Groups)', 'अपूर्ण प्रभाविता (स्नैपड्रैगन) एवं सहप्रभाविता (ABO रक्त वर्ग)'],
      ]),
      T('5.3', 'Inheritance of Two Genes', 'दो जीनों की वंशागति', [
        ['5.3.1', 'Law of Independent Assortment (9:3:3:1 Dihybrid Cross)', 'स्वतंत्र अपव्यूहन का नियम (द्विसंकर संकरण)'],
        ['5.3.2', 'Chromosomal Theory of Inheritance, Linkage & Recombination (Morgan)', 'वंशागति का क्रोमोसोम सिद्धांत, सहलग्नता एवं पुनर्योजन (मॉर्गन)'],
      ]),
      T('5.4', 'Polygenic Inheritance', 'बहुजीनी वंशागति', [
        ['5.4.1', 'Human Height & Skin Colour Quantitative Inheritance', 'मानव ऊँचाई एवं त्वचा के रंग की बहुजीनी वंशागति'],
      ]),
      T('5.5', 'Pleiotropy', 'बहुप्रभाविता', [
        ['5.5.1', 'Single Gene Affecting Multiple Phenotypes (Phenylketonuria)', 'एक जीन के अनेक लक्षणप्ररूप प्रभाव (फिनाइलकीटोन्यूरिया)'],
      ]),
      T('5.6', 'Sex Determination', 'लिंग निर्धारण', [
        ['5.6.1', 'XX-XO, XX-XY (Humans & Drosophila), ZZ-ZW (Birds) & Haplodiploidy (Honey Bee)', 'XX-XO, XX-XY, ZZ-ZW एवं मधुमक्खी में अगुणित-द्विगुणित लिंग निर्धारण'],
      ]),
      T('5.7', 'Mutation', 'उत्परिवर्तन', [
        ['5.7.1', 'Point Mutation, Frame-Shift Mutation & Mutagens', 'बिंदु उत्परिवर्तन, फ्रेम-शिफ्ट उत्परिवर्तन एवं उत्परिवर्तजन'],
      ]),
      T('5.8', 'Genetic Disorders', 'आनुवंशिक विकार', [
        ['5.8.1', 'Pedigree Analysis & Mendelian Disorders (Colour Blindness, Haemophilia, Sickle-Cell Anaemia, Phenylketonuria, Thalassemia)', 'वंशावली विश्लेषण एवं मेंडलीय विकार'],
        ['5.8.2', "Chromosomal Disorders (Down's, Klinefelter's & Turner's Syndrome)", 'क्रोमोसोमीय विकार (डाउन, क्लाइनफेल्टर एवं टर्नर सिंड्रोम)'],
      ]),
    ],
    6: [
      T('6.1', 'The DNA', 'डीएनए (DNA)', [
        ['6.1.1', 'Structure of Polynucleotide Chain, Double Helix & Chargaff Rule', 'पॉलीन्यूक्लियोटाइड श्रृंखला, द्विकुंडलिनी संरचना एवं चारगाफ नियम'],
        ['6.1.2', 'Packaging of DNA Helix (Nucleosome, Histone Octamer, Euchromatin & Heterochromatin)', 'DNA कुंडलिनी की पैकेजिंग (न्यूक्लियोसोम, यूक्रोमैटिन एवं हेटेरोक्रोमैटिन)'],
      ]),
      T('6.2', 'The Search for Genetic Material', 'आनुवंशिक पदार्थ की खोज', [
        ['6.2.1', 'Transforming Principle (Griffith) & Biochemical Characterisation (Avery-MacLeod-McCarty)', 'रूपांतरण सिद्धांत (ग्रिफिथ) एवं जैवरासायनिक प्रकृति'],
        ['6.2.2', 'The Genetic Material is DNA (Hershey-Chase Experiment) & Properties of Genetic Material', 'हर्षे-चेज़ प्रयोग एवं आनुवंशिक पदार्थ के गुणधर्म'],
      ]),
      T('6.3', 'RNA World', 'आरएनए (RNA) संसार', [
        ['6.3.1', 'RNA as First Genetic Material & Catalyst vs DNA Stability', 'प्रथम आनुवंशिक पदार्थ के रूप में RNA एवं DNA की स्थिरता'],
      ]),
      T('6.4', 'Replication', 'प्रतिकृति', [
        ['6.4.1', 'The Experimental Proof (Meselson and Stahl Semi-Conservative Experiment)', 'प्रायोगिक प्रमाण (मेसेल्सन एवं स्टाहल अर्ध-संरक्षी प्रयोग)'],
        ['6.4.2', 'The Machinery and the Enzymes (Replication Fork, DNA Polymerase, Leading/Lagging Strands)', 'कार्यप्रणाली एवं एंजाइम (प्रतिकृति द्विशाख, DNA पॉलीमरेज़, ओकाज़ाकी खंड)'],
      ]),
      T('6.5', 'Transcription', 'अनुलेखन', [
        ['6.5.1', 'Transcription Unit (Promoter, Structural Gene, Terminator) & Cistron', 'अनुलेखन इकाई (उन्नायक, संरचनात्मक जीन, समापक) एवं सिस्ट्रॉन'],
        ['6.5.2', 'Types of RNA, Prokaryotic & Eukaryotic Transcription (Splicing, Capping, Tailing)', 'RNA के प्रकार एवं अनुलेखन प्रक्रिया (स्प्लाइसिंग, कैपिंग, टेलिंग)'],
      ]),
      T('6.6', 'Genetic Code', 'आनुवंशिक कूट', [
        ['6.6.1', 'Salient Features of Genetic Code, Mutations & tRNA — the Adapter Molecule', 'आनुवंशिक कूट की प्रमुख विशेषताएँ एवं tRNA अनुकूलक अणु'],
      ]),
      T('6.7', 'Translation', 'स्थानांतरण (अनुवादन)', [
        ['6.7.1', 'Charging of tRNA, Ribosomal Peptide Bond Formation & UTRs', 'tRNA आवेशन, राइबोसोम पर पॉलीपेप्टाइड संश्लेषण एवं UTRs'],
      ]),
      T('6.8', 'Regulation of Gene Expression', 'जीन अभिव्यक्ति का नियमन', [
        ['6.8.1', 'The Lac Operon (Jacob and Monod Inducible Operon)', 'लैक ओपेरॉन (जैकब एवं मोनोड मॉडल)'],
      ]),
      T('6.9', 'Human Genome Project', 'मानव जीनोम परियोजना (HGP)', [
        ['6.9.1', 'Goals, Methodologies (ESTs, Sequence Annotation, BAC/YAC) & Salient Features', 'लक्ष्य, कार्यप्रणाली (BAC/YAC) एवं प्रमुख विशेषताएँ'],
      ]),
      T('6.10', 'DNA Fingerprinting', 'डीएनए अंगुलीछापी (DNA Fingerprinting)', [
        ['6.10.1', 'VNTR Satellite DNA, Southern Blotting & Forensic Applications (Alec Jeffreys)', 'VNTR अनुषंगी DNA, सदर्न ब्लॉटिंग एवं उपयोग'],
      ]),
    ],
    7: [
      T('7.1', 'Origin of Life', 'जीवन की उत्पत्ति', [
        ['7.1.1', 'Big Bang Theory, Oparin-Haldane Chemical Evolution & S.L. Miller Experiment', 'बिग बैंग, ओपैरिन-हाल्डेन रासायनिक विकास एवं एस.एल. मिलर प्रयोग'],
      ]),
      T('7.2', 'Evolution of Life Forms — A Theory', 'जीवन के स्वरूपों का विकास — एक सिद्धांत', [
        ['7.2.1', 'Special Creation vs Darwinian Fitness & Natural Selection (HMS Beagle)', 'डार्विन की योग्यतम की उत्तरजीविता एवं प्राकृतिक वरण'],
      ]),
      T('7.3', 'What are the Evidences for Evolution?', 'विकास के प्रमाण क्या हैं?', [
        ['7.3.1', 'Palaeontological, Embryological, Homologous & Analogous Organs, Industrial Melanism', 'जीवाश्म, भ्रूणीय, समजात व समवृत्ति अंग एवं औद्योगिक मेलेनिज्म'],
      ]),
      T('7.4', 'What is Adaptive Radiation?', 'अनुकूली विकिरण क्या है?', [
        ['7.4.1', "Darwin's Finches (Galapagos), Australian Marsupials & Placental Mammals", 'डार्विन फिंच, ऑस्ट्रेलियाई मार्सुपियल एवं अपरा स्तनी'],
      ]),
      T('7.5', 'Biological Evolution', 'जैव विकास', [
        ['7.5.1', 'Branching Descent, Natural Selection & Lamarckism vs Darwinism', 'शाखान्वित अवरोहण, प्राकृतिक वरण एवं लैमार्क बनाम डार्विन'],
      ]),
      T('7.6', 'Mechanism of Evolution', 'विकास की क्रियाविधि', [
        ['7.6.1', 'Hugo de Vries Mutation Theory (Saltation) vs Darwinian Small Variations', 'ह्यूगो डी व्रीज़ का उत्परिवर्तन (सॉल्टेशन) सिद्धांत'],
      ]),
      T('7.7', 'Hardy-Weinberg Principle', 'हार्डी-वाइनबर्ग सिद्धांत', [
        ['7.7.1', 'Genetic Equilibrium (p² + 2pq + q² = 1), 5 Affecting Factors & Selection Types', 'आनुवंशिक संतुलन (p²+2pq+q²=1), 5 कारक एवं प्राकृतिक वरण के प्रकार'],
      ]),
      T('7.8', 'A Brief Account of Evolution', 'विकास का एक संक्षिप्त विवरण', [
        ['7.8.1', 'Geological Time Scale: Plants, Invertebrates, Fishes, Amphibians, Reptiles & Mammals', 'भूवैज्ञानिक समय सारणी: पादप व जंतु विकास क्रम'],
      ]),
      T('7.9', 'Origin and Evolution of Man', 'मानव का उद्भव और विकास', [
        ['7.9.1', 'Dryopithecus, Ramapithecus, Australopithecines, Homo habilis, erectus, Neanderthal & sapiens', 'ड्रायोपिथेकस से होमो सैपियंस तक मानव विकास क्रम'],
      ]),
    ],
    8: [
      T('8.1', 'Common Diseases in Humans', 'मानव में सामान्य रोग', [
        ['8.1.1', 'Bacterial & Viral: Typhoid (Widal Test), Pneumonia & Common Cold', 'जीवाणु व विषाणु रोग: टाइफाइड (विडाल), निमोनिया एवं सामान्य जुकाम'],
        ['8.1.2', 'Protozoan, Helminthic & Fungal: Malaria (Plasmodium Cycle), Amoebiasis, Ascariasis, Filariasis & Ringworms', 'मलेरिया (प्लाज्मोडियम जीवन-चक्र), अमीबता, एस्केरिएसिस, फाइलेरिया एवं दाद'],
      ]),
      T('8.2', 'Immunity', 'प्रतिरक्षा', [
        ['8.2.1', 'Innate Immunity (4 Barriers) & Acquired Immunity (Humoral/B-cells & CMI/T-cells, H₂L₂ Antibody)', 'सहज प्रतिरक्षा (4 अवरोध) एवं उपार्जित प्रतिरक्षा (B व T कोशिकाएँ, प्रतिरक्षी H₂L₂)'],
        ['8.2.2', 'Active vs Passive Immunity, Vaccination, Allergies, Auto-immunity & Lymphoid Organs', 'सक्रिय/निष्क्रिय प्रतिरक्षा, टीकाकरण, एलर्जी, स्वप्रतिरक्षा एवं लसीकाभ अंग'],
      ]),
      T('8.3', 'AIDS', 'एड्स (AIDS)', [
        ['8.3.1', 'HIV Retrovirus Replication in Macrophages/Helper T-cells, ELISA Test & NACO Prevention', 'HIV रेट्रोवायरस प्रतिकृति, ELISA परीक्षण एवं रोकथाम'],
      ]),
      T('8.4', 'Cancer', 'कैंसर', [
        ['8.4.1', 'Contact Inhibition, Benign vs Malignant Tumours, Metastasis, Oncogenes & Treatment', 'संस्पर्श संदमन, सुदम व दुर्दम अर्बुद, मेटास्टैसिस, निदान एवं उपचार'],
      ]),
      T('8.5', 'Drugs and Alcohol Abuse', 'ड्रग्स और ऐल्कोहॉल कुप्रयोग', [
        ['8.5.1', 'Opioids, Cannabinoids, Coca Alkaloids, Tobacco, Adolescence Addiction & Prevention', 'ओपियोइड्स, कैनाबिनोइड्स, कोका ऐल्केलॉइड्स, व्यसन एवं नियंत्रण'],
      ]),
    ],
    9: [
      T('9.1', 'Animal Husbandry', 'पशुपालन', [
        ['9.1.1', 'Management of Farms and Farm Animals (Dairy, Poultry, Bee-keeping & Fisheries)', 'डेयरी, कुक्कुट, मधुमक्खी पालन एवं मत्स्यकी प्रबंधन'],
        ['9.1.2', 'Animal Breeding: Inbreeding, Out-crossing, Cross-breeding (Hisardale), Interspecific & MOET', 'पशु प्रजनन: अंतःप्रजनन, बहिर्प्रजनन (हिसारडेल) एवं MOET तकनीक'],
      ]),
      T('9.2', 'Plant Breeding', 'पादप प्रजनन', [
        ['9.2.1', 'Steps of Plant Breeding, Green Revolution Varieties (Sonalika, Kalyan Sona, Jaya, Ratna)', 'पादप प्रजनन के चरण एवं हरित क्रांति की किस्में'],
        ['9.2.2', 'Breeding for Disease Resistance, Insect Pest Resistance & Biofortification (Atlas 66)', 'रोग प्रतिरोधकता, कीट प्रतिरोधकता एवं जैव प्रबलीकरण'],
      ]),
      T('9.3', 'Single Cell Proteins (SCP)', 'एकल कोशिका प्रोटीन (SCP)', [
        ['9.3.1', 'Spirulina & Methylophilus methylotrophus as Alternate Protein Sources', 'स्पाइरुलिना एवं मिथाइलोफिलस मिथाइलोट्रोफस'],
      ]),
      T('9.4', 'Tissue Culture', 'ऊतक संवर्धन', [
        ['9.4.1', 'Explant, Totipotency, Micro-propagation, Somaclones, Meristem Culture & Somatic Hybridisation (Pomato)', 'कर्तोतक, पूर्णशक्तता, सूक्ष्मप्रवर्धन, विभज्योतक संवर्धन एवं कायिक संकरण'],
      ]),
    ],
    10: [
      T('10.1', 'Microbes in Household Products', 'घरेलू उत्पादों में सूक्ष्मजीव', [
        ['10.1.1', 'LAB (Curd & Vitamin B12), Baker’s Yeast, Toddy, Swiss Cheese & Roquefort Cheese', 'लैक्टिक एसिड बैक्टीरिया, बेकर यीस्ट, स्विस एवं रोकफोर्ट चीज़'],
      ]),
      T('10.2', 'Microbes in Industrial Products', 'औद्योगिक उत्पादों में सूक्ष्मजीव', [
        ['10.2.1', 'Fermented Beverages & Antibiotics (Penicillin — Fleming, Chain, Florey)', 'किण्वित पेय एवं प्रतिजैविक (पेनिसिलिन)'],
        ['10.2.2', 'Chemicals (Citric, Acetic, Butyric, Lactic Acids), Enzymes & Bioactive Molecules (Cyclosporin A, Statins)', 'कार्बनिक अम्ल, एंजाइम (स्ट्रेप्टोकाइनेज), साइक्लोस्पोरिन-A एवं स्टैटिन'],
      ]),
      T('10.3', 'Microbes in Sewage Treatment', 'वाहित मल उपचार में सूक्ष्मजीव', [
        ['10.3.1', 'Primary vs Secondary (Biological) Treatment, Flocs, BOD, Activated Sludge & Ganga Action Plan', 'प्राथमिक व द्वितीयक उपचार, ऊर्णक, BOD एवं सक्रियित आपंक'],
      ]),
      T('10.4', 'Microbes in Production of Biogas', 'बायोगैस के उत्पादन में सूक्ष्मजीव', [
        ['10.4.1', 'Methanogens (Methanobacterium), Rumen Bacteria & IARI/KVIC Biogas Plant', 'मीथेनोजेन (मीथेनोबैक्टीरियम) एवं बायोगैस संयंत्र'],
      ]),
      T('10.5', 'Microbes as Biocontrol Agents', 'जैव नियंत्रण कारक के रूप में सूक्ष्मजीव', [
        ['10.5.1', 'Ladybird, Dragonflies, Bacillus thuringiensis (Bt), Trichoderma & Baculoviruses (NPV)', 'Bt, ट्राइकोडर्मा एवं बैक्यूलोवायरस (NPV)'],
      ]),
      T('10.6', 'Microbes as Biofertilisers', 'जैव उर्वरक के रूप में सूक्ष्मजीव', [
        ['10.6.1', 'Rhizobium, Azospirillum, Azotobacter, Mycorrhiza (Glomus) & Cyanobacteria (Anabaena, Nostoc)', 'राइजोबियम, माइकोराइज़ा (ग्लोमस) एवं सायनोबैक्टीरिया'],
      ]),
    ],
    11: [
      T('11.1', 'Principles of Biotechnology', 'जैव प्रौद्योगिकी के सिद्धांत', [
        ['11.1.1', 'Genetic Engineering & Bioprocess Engineering (First rDNA — Cohen & Boyer)', 'आनुवंशिक इंजीनियरिंग एवं जैव प्रक्रम इंजीनियरिंग (प्रथम rDNA)'],
      ]),
      T('11.2', 'Tools of Recombinant DNA Technology', 'पुनर्योगज डीएनए तकनीक के साधन', [
        ['11.2.1', 'Restriction Enzymes (EcoRI, Palindromes), DNA Ligase & Gel Electrophoresis', 'प्रतिबंधन एंजाइम (EcoRI), पैलिंड्रोम एवं जेल इलेक्ट्रोफोरेसिस'],
        ['11.2.2', 'Cloning Vectors (pBR322, Ori, Selectable Markers, Cloning Sites, Ti Plasmid & Retroviruses)', 'क्लोनिंग संवाहक (pBR322, Ori, वरणयोग्य चिह्नक, Ti प्लाज्मिड)'],
        ['11.2.3', 'Competent Host (Heat Shock, Micro-injection, Biolistics/Gene Gun & Disarmed Pathogens)', 'सक्षम परपोषी (माइक्रो-इंजेक्शन, जीन गन एवं निरस्त्र रोगजनक)'],
      ]),
      T('11.3', 'Processes of Recombinant DNA Technology', 'पुनर्योगज डीएनए तकनीक के प्रक्रम', [
        ['11.3.1', 'Isolation of DNA, Cutting, Amplification of Gene of Interest using PCR (Denaturation, Annealing, Extension)', 'DNA का विलगन, खंडन एवं PCR द्वारा जीन प्रवर्धन'],
        ['11.3.2', 'Insertion into Host, Obtaining Foreign Gene Product (Stirred-Tank Bioreactors) & Downstream Processing', 'बायोरिएक्टर (विलोडन हौज) एवं अनुप्रवाह संसाधन'],
      ]),
    ],
    12: [
      T('12.1', 'Biotechnological Applications in Agriculture', 'कृषि में जैव प्रौद्योगिकी के उपयोग', [
        ['12.1.1', 'GMOs, Bt Cotton (cryIAc, cryIIAb, cryIAb) & Pest Resistant Plants (RNAi against Meloidegyne incognitia)', 'GMO फसलें, Bt कपास (cry जीन) एवं RNA अंतःक्षेप (RNAi)'],
      ]),
      T('12.2', 'Biotechnological Applications in Medicine', 'चिकित्सा में जैव प्रौद्योगिकी के उपयोग', [
        ['12.2.1', 'Genetically Engineered Insulin (Pro-insulin C-peptide, Eli Lilly A & B Chains)', 'आनुवंशिकतः निर्मित इंसुलिन (एली लिली A व B श्रृंखला)'],
        ['12.2.2', 'Gene Therapy (ADA Deficiency) & Molecular Diagnosis (PCR, ELISA, Radioactive Probe)', 'जीन चिकित्सा (ADA न्यूनता) एवं आण्विक निदान (PCR, ELISA)'],
      ]),
      T('12.3', 'Transgenic Animals', 'पारजीवी जंतु', [
        ['12.3.1', 'Normal Physiology, Study of Disease, Biological Products (α-1-antitrypsin, Rosie Cow), Vaccine & Chemical Safety', 'पारजीवी जंतुओं के लाभ (रोजी गाय, α-1-एंटीट्रिप्सिन, टीका सुरक्षा)'],
      ]),
      T('12.4', 'Ethical Issues', 'नैतिक मुद्दे', [
        ['12.4.1', 'GEAC, Biopiracy, Basmati Rice Patent & Indian Patents Bill Amendments', 'GEAC, बायोपाइरेसी एवं बासमती चावल पेटेंट'],
      ]),
    ],
    13: [
      T('13.1', 'Organism and Its Environment', 'जीव और इसका पर्यावरण', [
        ['13.1.1', 'Major Abiotic Factors (Temperature, Water, Light, Soil) & Responses (Regulate, Conform, Migrate, Suspend)', 'प्रमुख अजैविक कारक एवं उनके प्रति अनुक्रियाएँ'],
        ['13.1.2', "Adaptations (Kangaroo Rat, Desert CAM Plants, Allen's Rule, Altitude Sickness)", 'अनुकूलन (कंगारू चूहा, CAM पादप, ऐलन नियम, तुंगता बीमारी)'],
      ]),
      T('13.2', 'Populations', 'समष्टियाँ', [
        ['13.2.1', 'Population Attributes (Birth/Death Rate, Sex Ratio, Age Pyramids & Density)', 'समष्टि गुण (जन्म/मृत्युदर, आयु पिरामिड एवं समष्टि घनत्व)'],
        ['13.2.2', 'Population Growth Models: Exponential (dN/dt = rN) & Verhulst-Pearl Logistic Growth (K)', 'समष्टि वृद्धि मॉडल: चरघातांकी (J) एवं लॉजिस्टिक वृद्धि (S वक्र)'],
        ['13.2.3', 'Life History Variation & Population Interactions (Predation, Competition/Gause, Parasitism, Commensalism, Mutualism)', 'जीवन वृत्त विभिन्नता एवं समष्टि पारस्परिक क्रियाएँ'],
      ]),
    ],
    14: [
      T('14.1', 'Ecosystem — Structure and Function', 'परितंत्र — संरचना एवं क्रियाशीलता', [
        ['14.1.1', 'Stratification & Four Functional Components (Productivity, Decomposition, Energy Flow, Nutrient Cycling)', 'स्तरविन्यास एवं परितंत्र के चार क्रियात्मक घटक'],
      ]),
      T('14.2', 'Productivity', 'उत्पादकता', [
        ['14.2.1', 'Primary Productivity, GPP, NPP (GPP − R = NPP) & Secondary Productivity', 'प्राथमिक उत्पादकता, GPP, NPP एवं द्वितीयक उत्पादकता'],
      ]),
      T('14.3', 'Decomposition', 'अपघटन', [
        ['14.3.1', 'Detritus & Five Steps: Fragmentation, Leaching, Catabolism, Humification & Mineralisation', 'अपरद एवं अपघटन के पाँच चरण'],
      ]),
      T('14.4', 'Energy Flow', 'ऊर्जा प्रवाह', [
        ['14.4.1', 'PAR, Grazing & Detritus Food Chain, Trophic Levels, Standing Crop & 10% Law', 'PAR, चारण व अपरद खाद्य श्रृंखला, पोषी स्तर एवं 10% नियम'],
      ]),
      T('14.5', 'Ecological Pyramids', 'पारिस्थितिक पिरामिड', [
        ['14.5.1', 'Pyramids of Number, Biomass (Inverted in Sea) & Energy (Always Upright)', 'संख्या, जैवभार एवं ऊर्जा के पिरामिड'],
      ]),
      T('14.6', 'Ecological Succession', 'पारिस्थितिक अनुक्रमण', [
        ['14.6.1', 'Primary vs Secondary Succession, Hydrarch & Xerarch Succession of Plants', 'प्राथमिक व द्वितीयक अनुक्रमण, जलारंभी एवं शुष्कारंभी अनुक्रमण'],
      ]),
      T('14.7', 'Nutrient Cycling', 'पोषक चक्रण', [
        ['14.7.1', 'Gaseous (Carbon Cycle) vs Sedimentary (Phosphorus Cycle) Biogeochemical Cycles', 'कार्बन चक्र एवं फॉस्फोरस चक्र'],
      ]),
      T('14.8', 'Ecosystem Services', 'परितंत्र सेवाएँ', [
        ['14.8.1', 'Robert Constanza Valuation & Ecological Services', 'रॉबर्ट कॉन्स्टैंज़ा मूल्यांकन एवं पारिस्थितिक सेवाएँ'],
      ]),
    ],
    15: [
      T('15.1', 'Biodiversity', 'जैव विविधता', [
        ['15.1.1', 'Genetic, Species & Ecological Diversity; Global & India Species Estimates (Robert May)', 'आनुवंशिक, जातीय व पारिस्थितिक विविधता एवं भारत में विविधता'],
        ['15.1.2', 'Patterns of Biodiversity: Latitudinal Gradients & Species-Area Relationships (log S = log C + Z log A)', 'जैव विविधता के प्रतिरूप: अक्षांशीय प्रवणता एवं जाति-क्षेत्र संबंध'],
        ['15.1.3', 'Importance (Tilman, Rivet Popper Hypothesis) & Loss of Biodiversity (The Evil Quartet)', 'रिवेट पॉपर परिकल्पना एवं जैव विविधता की क्षति (दुष्ट चतुष्टय)'],
      ]),
      T('15.2', 'Biodiversity Conservation', 'जैव विविधता संरक्षण', [
        ['15.2.1', 'Why Should We Conserve Biodiversity? (Narrowly, Broadly Utilitarian & Ethical)', 'हमें जैव विविधता को क्यों संरक्षित करना चाहिए?'],
        ['15.2.2', 'In-situ Conservation (Hotspots, National Parks, Sanctuaries, Biosphere Reserves, Sacred Groves) vs Ex-situ Conservation (Cryopreservation, Earth Summit)', 'स्वस्थाने बनाम बाह्यस्थाने संरक्षण (तप्तस्थल, पवित्र उपवन, निम्नताप परिरक्षण)'],
      ]),
    ],
    16: [
      T('16.1', 'Air Pollution and Its Control', 'वायु प्रदूषण एवं इसका नियंत्रण', [
        ['16.1.1', 'Electrostatic Precipitator, Scrubber, Catalytic Converter, CNG, Euro/Bharat Norms & Noise Pollution', 'स्थिरवैद्युत अवक्षेपित्रा, मार्जक, उत्प्रेरक परिवर्तक, CNG एवं ध्वनि प्रदूषण'],
      ]),
      T('16.2', 'Water Pollution and Its Control', 'जल प्रदूषण एवं इसका नियंत्रण', [
        ['16.2.1', 'Domestic Sewage, BOD, Algal Bloom, Biomagnification (DDT), Eutrophication & FOAM Case Study', 'वाहित मल, BOD, शैवाल प्रस्फुटन, जैव आवर्धन (DDT) एवं सुपोषण'],
      ]),
      T('16.3', 'Solid Wastes', 'ठोस अपशिष्ट', [
        ['16.3.1', 'Sanitary Landfills, Ahmed Khan Polyblend Case Study & E-wastes', 'सैनिटरी लैंडफिल, पॉलीब्लेंड एवं ई-अपशिष्ट'],
      ]),
      T('16.4', 'Agro-chemicals and their Effects', 'कृषि-रसायन एवं उनके प्रभाव', [
        ['16.4.1', 'Integrated Organic Farming (Ramesh Chandra Dagar Case Study)', 'एकीकृत जैविक कृषि (रमेश चंद्र डागर)'],
      ]),
      T('16.5', 'Radioactive Wastes', 'रेडियोसक्रिय अपशिष्ट', [
        ['16.5.1', 'Nuclear Accidents (Three Mile Island, Chernobyl) & Safe Deep Burial Disposal', 'नाभिकीय दुर्घटनाएँ एवं सुरक्षित निपटान'],
      ]),
      T('16.6', 'Greenhouse Effect and Global Warming', 'ग्रीनहाउस प्रभाव एवं विश्वव्यापी उष्णता', [
        ['16.6.1', 'Greenhouse Gases (CO₂ 60%, CH₄ 20%, CFCs 14%, N₂O 6%), El Nino & Climate Impact', 'ग्रीनहाउस गैसें एवं विश्वव्यापी उष्णता नियंत्रण'],
      ]),
      T('16.7', 'Ozone Depletion in the Stratosphere', 'समतापमंडल में ओजोन अवक्षय', [
        ['16.7.1', 'Dobson Units, CFC Photodissociation, UV-B Snow-blindness & Montreal Protocol', 'डॉबसन इकाई, CFC द्वारा ओजोन क्षय एवं मॉन्ट्रियल प्रोटोकॉल'],
      ]),
      T('16.8', 'Degradation by Improper Resource Utilisation and Maintenance', 'अनुचित संसाधन उपयोग व अनुरक्षण द्वारा निम्नीकरण', [
        ['16.8.1', 'Soil Erosion, Desertification, Waterlogging & Soil Salinity', 'मृदा अपरदन, मरुस्थलीकरण, जलाक्रांति एवं लवणता'],
      ]),
      T('16.9', 'Deforestation', 'वनोन्मूलन', [
        ['16.9.1', 'Slash and Burn (Jhum), Reforestation, Amrita Devi Bishnoi, Chipko Movement & JFM', 'झूम खेती, अमृता देवी बिश्नोई, चिपको आंदोलन एवं JFM'],
      ]),
    ],
  },

  // ==================== PHYSICS (NCERT Class 12 Part I & II — 15 Chapters, BSEB Full Syllabus) ====================
  physics: {
    1: [
      T('1.1', 'Electric Charge & Conductors/Insulators', 'विद्युत आवेश तथा चालक एवं विद्युतरोधी', [
        ['1.1.1', 'Electric Charge (1.2), Conductors & Insulators (1.3), Charging by Induction', 'विद्युत आवेश, चालक-विद्युतरोधी एवं प्रेरण द्वारा आवेशन'],
        ['1.1.2', 'Basic Properties of Electric Charge (1.4): Additivity, Conservation & Quantisation (q = ±ne)', 'विद्युत आवेश के मूल गुण: योज्यता, संरक्षण एवं क्वांटीकरण'],
      ]),
      T('1.2', "Coulomb's Law & Forces between Multiple Charges", 'कूलॉम का नियम एवं बहुल आवेशों के बीच बल', [
        ['1.2.1', "Coulomb's Law (1.5): Scalar & Vector Form, ε₀ & Permittivity", 'कूलॉम का नियम (अदिश व सदिश रूप) एवं विद्युतशीलता'],
        ['1.2.2', 'Forces between Multiple Charges (1.6) — Superposition Principle', 'बहुल आवेशों के बीच बल — अध्यारोपण सिद्धांत'],
      ]),
      T('1.3', 'Electric Field, Field Lines & Electric Dipole', 'विद्युत क्षेत्र, विद्युत क्षेत्र रेखाएँ एवं विद्युत द्विध्रुव', [
        ['1.3.1', 'Electric Field (1.7) & Electric Field Lines (1.8)', 'विद्युत क्षेत्र एवं विद्युत क्षेत्र रेखाएँ'],
        ['1.3.2', 'Electric Dipole (1.10): Field on Axial & Equatorial Lines', 'विद्युत द्विध्रुव: अक्षीय एवं विषुवतीय तल पर विद्युत क्षेत्र'],
        ['1.3.3', 'Dipole in a Uniform External Field (1.11): Torque (τ = p × E)', 'एकसमान बाह्य क्षेत्र में द्विध्रुव पर बल-आघूर्ण'],
      ]),
      T('1.4', "Electric Flux, Continuous Charge Distribution & Gauss's Law", 'विद्युत फ्लक्स, सतत आवेश वितरण एवं गॉस का नियम', [
        ['1.4.1', "Electric Flux (1.9), Continuous Charge Distribution (1.12) & Gauss's Law (1.13)", 'विद्युत फ्लक्स, सतत आवेश वितरण एवं गॉस का नियम (Φ = q/ε₀)'],
        ['1.4.2', "Applications of Gauss's Law (1.14): Infinite Straight Wire, Infinite Plane Sheet & Thin Spherical Shell", 'गॉस नियम के अनुप्रयोग: अनंत तार, समतल चादर एवं गोलीय खोल'],
      ]),
    ],
    2: [
      T('2.1', 'Electrostatic Potential & Potential due to Point Charge / Dipole', 'स्थिरवैद्युत विभव तथा बिंदु आवेश व द्विध्रुव के कारण विभव', [
        ['2.1.1', 'Electrostatic Potential (2.2) & Potential due to a Point Charge (2.3)', 'स्थिरवैद्युत विभव एवं बिंदु आवेश के कारण विभव'],
        ['2.1.2', 'Potential due to an Electric Dipole (2.4) & System of Charges (2.5)', 'विद्युत द्विध्रुव एवं आवेशों के निकाय के कारण विभव'],
        ['2.1.3', 'Equipotential Surfaces (2.6) & Relation between Field and Potential (E = −dV/dr)', 'समविभव पृष्ठ एवं क्षेत्र व विभव में संबंध'],
      ]),
      T('2.2', 'Potential Energy, Conductors & Dielectrics', 'स्थितिज ऊर्जा, चालक स्थिरवैद्युतिकी एवं परावैद्युत', [
        ['2.2.1', 'Potential Energy of a System of Charges (2.7) & in an External Field (2.8)', 'आवेशों के निकाय तथा बाह्य क्षेत्र में द्विध्रुव की स्थितिज ऊर्जा'],
        ['2.2.2', 'Electrostatics of Conductors (2.9) & Dielectrics and Polarisation (2.10)', 'चालकों की स्थिरवैद्युतिकी एवं परावैद्युत तथा ध्रुवण'],
      ]),
      T('2.3', 'Capacitors, Capacitance & Energy Stored', 'संधारित्र, धारिता एवं संचित ऊर्जा', [
        ['2.3.1', 'Capacitors and Capacitance (2.11), The Parallel Plate Capacitor (2.12) & Effect of Dielectric (2.13)', 'संधारित्र व धारिता, समानांतर पट्टिका संधारित्र एवं परावैद्युत का प्रभाव'],
        ['2.3.2', 'Combination of Capacitors (2.14), Energy Stored in a Capacitor (2.15) & Van de Graaff Generator', 'संधारित्रों का संयोजन, संचित ऊर्जा (½CV²) एवं वान डी ग्राफ जनित्र'],
      ]),
    ],
    3: [
      T('3.1', "Electric Current, Ohm's Law & Drift of Electrons", 'विद्युत धारा, ओम का नियम एवं इलेक्ट्रॉनों का अपवाह', [
        ['3.1.1', "Electric Current (3.2), Current in Conductors (3.3) & Ohm's Law (3.4)", 'विद्युत धारा, चालकों में धारा एवं ओम का नियम'],
        ['3.1.2', "Drift of Electrons and Origin of Resistivity (3.5), Mobility & Limitations of Ohm's Law (3.6)", 'इलेक्ट्रॉनों का अपवाह वेग, गतिशीलता एवं ओम के नियम की सीमाएँ'],
      ]),
      T('3.2', 'Resistivity, Temperature Dependence & Electrical Energy/Power', 'प्रतिरोधकता, ताप निर्भरता एवं विद्युत ऊर्जा व शक्ति', [
        ['3.2.1', 'Resistivity of Various Materials (3.7) & Temperature Dependence of Resistivity (3.8)', 'विभिन्न पदार्थों की प्रतिरोधकता एवं ताप पर निर्भरता'],
        ['3.2.2', 'Electrical Energy, Power (3.9) & Combination of Resistors (Series & Parallel)', 'विद्युत ऊर्जा, शक्ति एवं प्रतिरोधकों का संयोजन'],
      ]),
      T('3.3', "Cells, EMF, Kirchhoff's Rules, Wheatstone Bridge & Potentiometer", 'सेल, EMF, किरचॉफ के नियम, व्हीटस्टोन सेतु एवं विभवमापी', [
        ['3.3.1', 'Cells, emf, Internal Resistance (3.10) & Cells in Series and in Parallel (3.11)', 'सेल, विद्युत वाहक बल, आंतरिक प्रतिरोध एवं श्रेणी-समानांतर संयोजन'],
        ['3.3.2', "Kirchhoff's Rules (3.12): Junction Rule (KCL) & Loop Rule (KVL)", 'किरचॉफ के नियम: संधि नियम एवं पाश नियम'],
        ['3.3.3', 'Wheatstone Bridge (3.13), Meter Bridge & Potentiometer', 'व्हीटस्टोन सेतु, मीटर सेतु एवं विभवमापी'],
      ]),
    ],
    4: [
      T('4.1', 'Magnetic Force & Motion in a Magnetic Field', 'चुंबकीय बल एवं चुंबकीय क्षेत्र में गति', [
        ['4.1.1', 'Magnetic Force (4.2): Lorentz Force F = q(E + v×B) & Force on Current-Carrying Conductor', 'चुंबकीय बल: लॉरेंट्ज बल एवं धारावाही चालक पर बल'],
        ['4.1.2', 'Motion in a Magnetic Field (4.3): Circular/Helical Path, Velocity Selector & Cyclotron', 'चुंबकीय क्षेत्र में गति, वेग चयनक एवं साइक्लोट्रॉन'],
      ]),
      T('4.2', "Biot-Savart Law & Ampere's Circuital Law", 'बायो-सावर्त नियम एवं ऐम्पियर का परिपथीय नियम', [
        ['4.2.1', 'Magnetic Field due to a Current Element — Biot-Savart Law (4.4) & Circular Current Loop Axis (4.5)', 'बायो-सावर्त नियम एवं वृत्ताकार धारा पाश की अक्ष पर चुंबकीय क्षेत्र'],
        ['4.2.2', "Ampere's Circuital Law (4.6) & The Solenoid and the Toroid (4.7)", 'ऐम्पियर का परिपथीय नियम, परिनालिका एवं टोरॉइड'],
      ]),
      T('4.3', 'Force between Parallel Currents, Torque & Galvanometer', 'दो समानांतर धाराओं के बीच बल, बल-आघूर्ण एवं गैल्वेनोमीटर', [
        ['4.3.1', 'Force between Two Parallel Currents — The Ampere (4.8)', 'दो समानांतर धाराओं के बीच बल — ऐम्पियर की परिभाषा'],
        ['4.3.2', 'Torque on Current Loop, Magnetic Dipole (4.9) & The Moving Coil Galvanometer (4.10: Ammeter/Voltmeter)', 'धारा पाश पर बल-आघूर्ण एवं चल कुंडली गैल्वेनोमीटर (एमीटर/वोल्टमीटर रूपांतरण)'],
      ]),
    ],
    5: [
      T('5.1', "The Bar Magnet & Magnetism and Gauss's Law", 'छड़ चुंबक तथा चुंबकत्व एवं गॉस का नियम', [
        ['5.1.1', 'The Bar Magnet (5.2): Field Lines, Equivalent Solenoid & Dipole in Uniform Field', 'छड़ चुंबक, परिनालिका तुल्यता एवं एकसमान क्षेत्र में द्विध्रुव'],
        ['5.1.2', "Magnetism and Gauss's Law (5.3) & The Earth's Magnetism (Declination, Dip, Horizontal Component)", 'चुंबकत्व एवं गॉस नियम तथा भू-चुंबकत्व के अवयव'],
      ]),
      T('5.2', 'Magnetisation & Magnetic Properties of Materials', 'चुंबकन एवं पदार्थों के चुंबकीय गुण', [
        ['5.2.1', 'Magnetisation and Magnetic Intensity (5.4): χ, μ_r & B = μ₀(H + M)', 'चुंबकन एवं चुंबकीय तीव्रता'],
        ['5.2.2', 'Magnetic Properties of Materials (5.5): Diamagnetism, Paramagnetism, Ferromagnetism, Curie Law & Hysteresis', 'प्रतिचुंबकीय, अनुचुंबकीय, लौहचुंबकीय पदार्थ, क्यूरी नियम एवं शैथिल्य'],
      ]),
    ],
    6: [
      T('6.1', "Magnetic Flux, Faraday's & Lenz's Laws", 'चुंबकीय फ्लक्स, फैराडे एवं लेंज़ का नियम', [
        ['6.1.1', 'Experiments of Faraday & Henry (6.2), Magnetic Flux (6.3) & Faraday’s Law of Induction (6.4)', 'फैराडे व हेनरी के प्रयोग, चुंबकीय फ्लक्स एवं फैराडे का प्रेरण नियम'],
        ['6.1.2', "Lenz's Law and Conservation of Energy (6.5)", 'लेंज़ का नियम एवं ऊर्जा संरक्षण'],
      ]),
      T('6.2', 'Motional EMF, Eddy Currents, Inductance & AC Generator', 'गतिक EMF, भँवर धाराएँ, प्रेरकत्व एवं AC जनित्र', [
        ['6.2.1', 'Motional Electromotive Force (6.6) & Eddy Currents', 'गतिक विद्युत वाहक बल (ε = Blv) एवं भँवर धाराएँ'],
        ['6.2.2', 'Inductance (6.7): Mutual Inductance, Self-Inductance & Energy Stored (½LI²)', 'अन्योन्य प्रेरकत्व, स्वप्रेरकत्व एवं संचित चुंबकीय ऊर्जा'],
        ['6.2.3', 'AC Generator (6.8): Principle, Construction & Expression for Induced EMF', 'प्रत्यावर्ती धारा (AC) जनित्र का सिद्धांत एवं कार्यविधि'],
      ]),
    ],
    7: [
      T('7.1', 'AC Voltage Applied to Resistor, Inductor & Capacitor', 'प्रतिरोधक, प्रेरक एवं संधारित्र पर प्रयुक्त AC वोल्टता', [
        ['7.1.1', 'AC Voltage Applied to a Resistor (7.2), RMS Value & Phasors (7.3)', 'प्रतिरोधक पर AC वोल्टता, RMS मान एवं कलासमंजक (Phasors)'],
        ['7.1.2', 'AC Voltage Applied to an Inductor (7.4) & to a Capacitor (7.5)', 'प्रेरक (X_L) एवं संधारित्र (X_C) पर प्रयुक्त AC वोल्टता'],
      ]),
      T('7.2', 'Series LCR Circuit, Resonance, Power & Transformers', 'श्रेणी LCR परिपथ, अनुनाद, शक्ति एवं ट्रांसफॉर्मर', [
        ['7.2.1', 'AC Voltage Applied to a Series LCR Circuit (7.6): Impedance Z, Resonance & Quality Factor', 'श्रेणी LCR परिपथ, प्रतिबाधा, अनुनाद एवं Q-गुणांक'],
        ['7.2.2', 'Power in AC Circuit: The Power Factor (7.7), Wattless Current & LC Oscillations', 'AC परिपथ में शक्ति, शक्ति गुणांक (cos φ) एवं LC दोलन'],
        ['7.2.3', 'Transformers (7.8): Principle, Turns Ratio & Energy Losses', 'ट्रांसफॉर्मर: सिद्धांत, परिणमन अनुपात एवं ऊर्जा क्षय'],
      ]),
    ],
    8: [
      T('8.1', 'Displacement Current & Electromagnetic Waves', 'विस्थापन धारा एवं विद्युतचुंबकीय तरंगें', [
        ['8.1.1', "Displacement Current (8.2): Ampere-Maxwell Law (I_d = ε₀ dΦ_E/dt)", 'विस्थापन धारा एवं ऐम्पियर-मैक्सवेल समीकरण'],
        ['8.1.2', 'Electromagnetic Waves (8.3): Sources, Transverse Nature & Speed c = 1/√(μ₀ε₀)', 'विद्युतचुंबकीय तरंगों के स्रोत, अनुप्रस्थ प्रकृति एवं चाल'],
      ]),
      T('8.2', 'Electromagnetic Spectrum', 'विद्युतचुंबकीय स्पेक्ट्रम', [
        ['8.2.1', 'Electromagnetic Spectrum (8.4): Radio, Micro, Infrared, Visible, UV, X-rays & Gamma Rays', 'विद्युतचुंबकीय स्पेक्ट्रम: तरंगदैर्ध्य परास एवं अनुप्रयोग'],
      ]),
    ],
    9: [
      T('9.1', 'Reflection, Refraction & Total Internal Reflection', 'परावर्तन, अपवर्तन एवं पूर्ण आंतरिक परावर्तन', [
        ['9.1.1', 'Reflection of Light by Spherical Mirrors (9.2) & Mirror Equation', 'गोलीय दर्पणों द्वारा परावर्तन एवं दर्पण समीकरण'],
        ['9.1.2', 'Refraction (9.3: Snell Law, Apparent Depth) & Total Internal Reflection (9.4: Optical Fibres, Prism)', 'अपवर्तन (स्नेल नियम) एवं पूर्ण आंतरिक परावर्तन (प्रकाशिक तंतु)'],
      ]),
      T('9.2', "Refraction at Spherical Surfaces, Lenses & Prism", 'गोलीय पृष्ठों व लेंसों द्वारा अपवर्तन एवं प्रिज्म', [
        ['9.2.1', "Refraction at Spherical Surfaces and by Lenses (9.5): Lens Maker's Formula, Power & Thin Lens Combination", 'गोलीय पृष्ठ पर अपवर्तन, लेंस निर्माता सूत्र, क्षमता एवं संयोजन'],
        ['9.2.2', 'Refraction through a Prism (9.6): Minimum Deviation Formula & Dispersion', 'प्रिज्म द्वारा अपवर्तन, न्यूनतम विचलन सूत्र एवं वर्ण-विक्षेपण'],
      ]),
      T('9.3', 'Optical Instruments', 'प्रकाशिक यंत्र', [
        ['9.3.1', 'Optical Instruments (9.7): Simple & Compound Microscope, Refracting & Reflecting Telescopes', 'सरल व संयुक्त सूक्ष्मदर्शी तथा अपवर्ती व परावर्ती दूरदर्शी'],
      ]),
    ],
    10: [
      T('10.1', "Huygens' Principle & Reflection/Refraction of Plane Waves", 'हाइगेंस का सिद्धांत एवं समतल तरंगों का परावर्तन-अपवर्तन', [
        ['10.1.1', 'Huygens Principle (10.2) & Refraction and Reflection of Plane Waves using Huygens Principle (10.3)', 'हाइगेंस सिद्धांत द्वारा परावर्तन व अपवर्तन नियमों की उत्पत्ति'],
      ]),
      T('10.2', 'Coherent Sources & Interference of Light Waves', 'कला-संबद्ध स्रोत एवं प्रकाश तरंगों का व्यतिकरण', [
        ['10.2.1', "Coherent and Incoherent Addition of Waves (10.4) & Interference / Young's Double-Slit Experiment (10.5)", 'कला-संबद्ध योग एवं यंग का द्वि-स्लिट प्रयोग (β = λD/d)'],
      ]),
      T('10.3', 'Diffraction & Polarisation', 'विवर्तन एवं ध्रुवण', [
        ['10.3.1', 'Diffraction (10.6): Single Slit Central Maximum & Resolving Power', 'एकल झिरी द्वारा विवर्तन एवं विभेदन क्षमता'],
        ['10.3.2', "Polarisation (10.7): Polaroids, Malus's Law & Brewster's Law (μ = tan i_p)", 'ध्रुवण: पोलेरॉइड, मैलस नियम एवं ब्रूस्टर नियम'],
      ]),
    ],
    11: [
      T('11.1', 'Electron Emission & Photoelectric Effect', 'इलेक्ट्रॉन उत्सर्जन एवं प्रकाश-विद्युत प्रभाव', [
        ['11.1.1', 'Electron Emission (11.2), Photoelectric Effect (11.3) & Experimental Study (11.4)', 'इलेक्ट्रॉन उत्सर्जन एवं प्रकाश-विद्युत प्रभाव का प्रायोगिक अध्ययन'],
        ['11.1.2', "Photoelectric Effect and Wave Theory (11.5), Einstein's Photoelectric Equation (11.6) & Particle Nature — Photon (11.7)", 'आइंस्टीन का प्रकाश-विद्युत समीकरण (K_max = hν − φ₀) एवं फोटॉन'],
      ]),
      T('11.2', 'Wave Nature of Matter', 'द्रव्य की तरंग प्रकृति', [
        ['11.2.1', 'Wave Nature of Matter (11.8): de Broglie Wavelength (λ = h/p = 12.27/√V Å) & Davisson-Germer Experiment', 'डी-ब्रॉगली तरंगदैर्ध्य एवं डेविसन-जर्मर प्रयोग'],
      ]),
    ],
    12: [
      T('12.1', 'Alpha-Particle Scattering & Atomic Spectra', 'अल्फा-कण प्रकीर्णन एवं परमाण्वीय स्पेक्ट्रम', [
        ['12.1.1', 'Alpha-particle Scattering and Rutherford’s Nuclear Model of Atom (12.2) & Atomic Spectra (12.3)', 'रदरफोर्ड का नाभिकीय मॉडल, निकटतम पहुँच की दूरी एवं परमाण्वीय स्पेक्ट्रम'],
      ]),
      T('12.2', "Bohr's Model & de Broglie Explanation", 'बोर मॉडल एवं डी-ब्रॉगली स्पष्टीकरण', [
        ['12.2.1', 'Bohr Model of the Hydrogen Atom (12.4) & The Line Spectra of the Hydrogen Atom (12.5)', 'बोर मॉडल (त्रिज्या, वेग, ऊर्जा) एवं हाइड्रोजन स्पेक्ट्रम श्रेणियाँ'],
        ['12.2.2', "de Broglie's Explanation of Bohr's Second Postulate of Quantisation (12.6)", 'बोर के द्वितीय अभिगृहीत का डी-ब्रॉगली स्पष्टीकरण'],
      ]),
    ],
    13: [
      T('13.1', 'Atomic Masses, Nuclear Size & Binding Energy', 'परमाणु द्रव्यमान, नाभिक का आकार एवं बंधन ऊर्जा', [
        ['13.1.1', 'Atomic Masses and Composition of Nucleus (13.2) & Size of the Nucleus (13.3: R = R₀A^(1/3))', 'नाभिक का संघटन, समस्थानिक व नाभिकीय त्रिज्या'],
        ['13.1.2', 'Mass-Energy and Nuclear Binding Energy (13.4) & Nuclear Force (13.5)', 'द्रव्यमान क्षति, बंधन ऊर्जा वक्र एवं नाभिकीय बल'],
      ]),
      T('13.2', 'Radioactivity & Nuclear Energy', 'रेडियोधर्मिता एवं नाभिकीय ऊर्जा', [
        ['13.2.1', 'Radioactivity (13.6): Law of Radioactive Decay, Half-Life, α/β/γ Decay', 'रेडियोसक्रिय क्षय नियम, अर्ध-आयु एवं α, β, γ क्षय'],
        ['13.2.2', 'Nuclear Energy (13.7): Nuclear Fission, Nuclear Reactor & Nuclear Fusion (Stars)', 'नाभिकीय विखंडन, रिएक्टर एवं नाभिकीय संलयन'],
      ]),
    ],
    14: [
      T('14.1', 'Classification & Semiconductors (Intrinsic / Extrinsic)', 'वर्गीकरण एवं अर्धचालक (नैज व अपद्रव्यी)', [
        ['14.1.1', 'Classification of Metals, Conductors and Semiconductors (14.2) — Energy Bands', 'ऊर्जा बैंड के आधार पर चालक, कुचालक व अर्धचालक वर्गीकरण'],
        ['14.1.2', 'Intrinsic Semiconductor (14.3) & Extrinsic Semiconductor (14.4: n-type & p-type)', 'नैज एवं बाह्य (n-प्रकार व p-प्रकार) अर्धचालक'],
      ]),
      T('14.2', 'p-n Junction, Diode & Rectifier Applications', 'p-n संधि, डायोड एवं दिष्टकारी अनुप्रयोग', [
        ['14.2.1', 'p-n Junction (14.5) & Semiconductor Diode (14.6: Forward & Reverse Bias)', 'p-n संधि, अवक्षय परत एवं अग्र/पश्च अभिनति'],
        ['14.2.2', 'Application of Junction Diode as a Rectifier (14.7: Half-Wave & Full-Wave) & Optoelectronic Diodes (Zener, LED, Photodiode, Solar Cell)', 'अर्ध व पूर्ण तरंग दिष्टकारी, जेनर डायोड, LED एवं सौर सेल'],
      ]),
      T('14.3', 'Digital Electronics and Logic Gates', 'डिजिटल इलेक्ट्रॉनिकी एवं लॉजिक गेट्स', [
        ['14.3.1', 'Logic Gates (OR, AND, NOT, NAND, NOR): Symbols, Boolean Expressions & Truth Tables', 'लॉजिक गेट्स (OR, AND, NOT, NAND, NOR): प्रतीक एवं सत्यता सारणी'],
      ]),
    ],
    15: [
      T('15.1', 'Elements of a Communication System & Bandwidth', 'संचार व्यवस्था के तत्व एवं बैंडचौड़ाई', [
        ['15.1.1', 'Elements of a Communication System (15.2) & Basic Terminology (15.3)', 'संचार व्यवस्था के तत्व एवं आधारभूत शब्दावली'],
        ['15.1.2', 'Bandwidth of Signals (15.4) & Bandwidth of Transmission Medium (15.5)', 'सिग्नलों एवं संचरण माध्यम की बैंडचौड़ाई'],
      ]),
      T('15.2', 'Propagation of EM Waves & Modulation', 'विद्युतचुंबकीय तरंगों का संचरण एवं मॉडुलन', [
        ['15.2.1', 'Propagation of Electromagnetic Waves (15.6): Ground, Sky & Space Waves (d = √2Rh)', 'भू-तरंग, व्योम तरंग एवं आकाश तरंग संचरण'],
        ['15.2.2', 'Modulation and its Necessity (15.7), Amplitude Modulation (15.8), Production (15.9) & Detection (15.10)', 'मॉडुलन की आवश्यकता, आयाम मॉडुलन (AM), उत्पादन एवं संसूचन'],
      ]),
    ],
  },

  // ==================== CHEMISTRY (NCERT Class 12 Part I & II — 16 Chapters, BSEB Full Syllabus) ====================
  chemistry: {
    1: [
      T('1.1', 'General Characteristics, Amorphous & Crystalline Solids', 'ठोस अवस्था के सामान्य अभिलक्षण, अक्रिस्टलीय व क्रिस्टलीय ठोस', [
        ['1.1.1', 'General Characteristics (1.1), Amorphous & Crystalline Solids (1.2) & Classification of Crystalline Solids (1.3)', 'अक्रिस्टलीय व क्रिस्टलीय ठोस एवं आण्विक, आयनिक, धात्विक, सहसंयोजक ठोस'],
      ]),
      T('1.2', 'Crystal Lattices, Unit Cells, Packing Efficiency & Density', 'क्रिस्टल जालक, एकक कोष्ठिका, संकुलन क्षमता एवं घनत्व', [
        ['1.2.1', 'Crystal Lattices and Unit Cells (1.4), Number of Atoms in a Unit Cell (1.5) & Close Packed Structures (1.6)', 'एकक कोष्ठिका (SCC, BCC, FCC), निबिड़ संकुलन एवं रिक्तियाँ'],
        ['1.2.2', 'Packing Efficiency (1.7) & Calculations Involving Unit Cell Dimensions (1.8: d = ZM/a³N_A)', 'संकुलन क्षमता (52.4%, 68%, 74%) एवं घनत्व गणना'],
      ]),
      T('1.3', 'Imperfections in Solids, Electrical & Magnetic Properties', 'ठोसों में अपूर्णताएँ, विद्युतीय एवं चुंबकीय गुण', [
        ['1.3.1', 'Imperfections in Solids (1.9): Schottky, Frenkel, Metal Excess (F-Centres) & Impurity Defects', 'शॉट्की, फ्रेंकेल, धातु आधिक्य (F-केंद्र) एवं अशुद्धता दोष'],
        ['1.3.2', 'Electrical Properties (1.10) & Magnetic Properties (1.11)', 'विद्युतीय गुण (अर्धचालक डोपिंग) एवं चुंबकीय गुण'],
      ]),
    ],
    2: [
      T('2.1', 'Types of Solutions, Concentration & Solubility', 'विलयनों के प्रकार, सांद्रता व्यक्त करना एवं विलेयता', [
        ['2.1.1', 'Types of Solutions (2.1) & Expressing Concentration of Solutions (2.2: M, m, x, ppm)', 'विलयनों के प्रकार एवं सांद्रता पद (मोलरता, मोललता, मोल अंश)'],
        ['2.1.2', "Solubility (2.3): Solid in Liquid & Gas in Liquid — Henry's Law (p = K_H x)", 'विलेयता एवं हेनरी का नियम व अनुप्रयोग'],
      ]),
      T('2.2', "Vapour Pressure, Raoult's Law & Ideal/Non-Ideal Solutions", 'वाष्प दाब, राउल्ट का नियम एवं आदर्श-अनादर्श विलयन', [
        ['2.2.1', "Vapour Pressure of Liquid Solutions (2.4) — Raoult's Law", 'द्रव विलयनों का वाष्प दाब एवं राउल्ट का नियम'],
        ['2.2.2', 'Ideal and Non-ideal Solutions (2.5): Positive/Negative Deviations & Azeotropes', 'आदर्श एवं अनादर्श विलयन, विचलन एवं स्थिरक्वाथी मिश्रण'],
      ]),
      T('2.3', 'Colligative Properties & Abnormal Molar Masses', 'अणुसंख्य गुणधर्म एवं असामान्य मोलर द्रव्यमान', [
        ['2.3.1', 'Colligative Properties and Determination of Molar Mass (2.6): RLVP, ΔT_b, ΔT_f & Osmotic Pressure (π = CRT)', 'वाष्पदाब अवनमन, क्वथनांक उन्नयन, हिमांक अवनमन एवं परासरण दाब'],
        ['2.3.2', "Abnormal Molar Masses (2.7) — van't Hoff Factor (i)", 'असामान्य मोलर द्रव्यमान एवं वांट-हॉफ गुणांक (i)'],
      ]),
    ],
    3: [
      T('3.1', 'Electrochemical Cells, Galvanic Cells & Nernst Equation', 'वैद्युतरासायनिक सेल, गैल्वैनी सेल एवं नेर्न्स्ट समीकरण', [
        ['3.1.1', 'Electrochemical Cells (3.1) & Galvanic Cells (3.2: Daniell Cell, SHE, Electrode Potential)', 'डेनियल सेल, मानक हाइड्रोजन इलेक्ट्रोड एवं सेल विभव'],
        ['3.1.2', 'Nernst Equation (3.3): Equilibrium Constant K_c & Gibbs Energy (ΔG° = −nFE°)', 'नेर्न्स्ट समीकरण, साम्य स्थिरांक एवं गिब्स ऊर्जा'],
      ]),
      T('3.2', 'Conductance of Electrolytic Solutions', 'वैद्युतअपघटनी विलयनों का चालकत्व', [
        ['3.2.1', "Conductance of Electrolytic Solutions (3.4): κ, Λ_m, Variation with Concentration & Kohlrausch's Law", 'चालकता, मोलर चालकता, तनुता प्रभाव एवं कोलराउश नियम'],
      ]),
      T('3.3', 'Electrolytic Cells, Batteries, Fuel Cells & Corrosion', 'वैद्युतअपघटनी सेल, बैटरियाँ, ईंधन सेल एवं संक्षारण', [
        ['3.3.1', "Electrolytic Cells and Electrolysis (3.5): Faraday's First & Second Laws", 'वैद्युत अपघटन एवं फैराडे के प्रथम व द्वितीय नियम'],
        ['3.3.2', 'Batteries (3.6: Dry, Mercury, Lead Storage, Ni-Cd), Fuel Cells (3.7) & Corrosion (3.8)', 'बैटरियाँ, H₂-O₂ ईंधन सेल एवं संक्षारण की क्रियाविधि'],
      ]),
    ],
    4: [
      T('4.1', 'Rate of a Chemical Reaction & Factors Influencing Rate', 'रासायनिक अभिक्रिया का वेग एवं प्रभावित करने वाले कारक', [
        ['4.1.1', 'Rate of a Chemical Reaction (4.1) & Factors Influencing Rate (4.2): Rate Law, Order & Molecularity', 'अभिक्रिया वेग, वेग नियम, कोटि एवं आण्विकता'],
      ]),
      T('4.2', 'Integrated Rate Equations & Pseudo First Order', 'समाकलित वेग समीकरण एवं छद्म प्रथम कोटि', [
        ['4.2.1', 'Integrated Rate Equations (4.3): Zero Order, First Order, Half-Life & Pseudo First Order Reactions', 'शून्य व प्रथम कोटि समाकलित समीकरण, अर्ध-आयु एवं छद्म प्रथम कोटि'],
      ]),
      T('4.3', 'Temperature Dependence & Collision Theory', 'अभिक्रिया वेग की ताप पर निर्भरता एवं संघट्ट सिद्धांत', [
        ['4.3.1', 'Temperature Dependence of the Rate of a Reaction (4.4): Arrhenius Equation & Effect of Catalyst', 'आर्हीनियस समीकरण, सक्रियण ऊर्जा (E_a) एवं उत्प्रेरक प्रभाव'],
        ['4.3.2', 'Collision Theory of Chemical Reactions (4.5)', 'रासायनिक अभिक्रियाओं का संघट्ट सिद्धांत'],
      ]),
    ],
    5: [
      T('5.1', 'Adsorption & Catalysis', 'अधिशोषण एवं उत्प्रेरण', [
        ['5.1.1', 'Adsorption (5.1): Physisorption vs Chemisorption & Freundlich Adsorption Isotherm', 'भौतिक बनाम रासायनिक अधिशोषण एवं फ्रॉयंडलिक समतापी'],
        ['5.1.2', 'Catalysis (5.2): Homogeneous, Heterogeneous, Zeolites & Enzyme Catalysis', 'समांगी, विषमांगी, ज़ियोलाइट एवं एंजाइम उत्प्रेरण'],
      ]),
      T('5.2', 'Colloids, Classification, Properties & Emulsions', 'कोलॉइड, वर्गीकरण, गुणधर्म एवं पायस', [
        ['5.2.1', 'Colloids (5.3), Classification of Colloids (5.4: Lyophilic/Lyophobic, Micelles, Peptisation)', 'कोलॉइड का वर्गीकरण, मिसेल (CMC) एवं विरचन विधियाँ'],
        ['5.2.2', 'Properties of Colloids (Tyndall, Brownian, Electrophoresis, Hardy-Schulze), Emulsions (5.5) & Colloids Around Us (5.6)', 'टिंडल प्रभाव, ब्राउनी गति, हार्डी-शुल्जे नियम एवं पायस'],
      ]),
    ],
    6: [
      T('6.1', 'Occurrence of Metals & Concentration of Ores', 'धातुओं की उपलब्धता एवं अयस्कों का सांद्रण', [
        ['6.1.1', 'Occurrence of Metals (6.1: Major Ores) & Concentration of Ores (6.2: Froth Floatation, Leaching)', 'प्रमुख अयस्क, फेन प्लवन, चुंबकीय पृथक्करण एवं निक्षालन'],
      ]),
      T('6.2', 'Extraction, Ellingham Diagram, Electrochemistry & Refining', 'अपरिष्कृत धातु का निष्कर्षण, एलिंघम आरेख एवं शोधन', [
        ['6.2.1', 'Extraction of Crude Metal (6.3: Calcination/Roasting) & Thermodynamic Principles (6.4: Ellingham Diagram, Blast Furnace Fe)', 'निस्तापन, भर्जन, एलिंघम आरेख एवं लोहा निष्कर्षण'],
        ['6.2.2', 'Electrochemical Principles (6.5: Hall-Heroult Al), Oxidation-Reduction (6.6), Refining (6.7: Zone, Mond, van Arkel) & Uses (6.8)', 'हॉल-हेरॉल्ट प्रक्रम, मंडल/मॉन्ड/वान आर्केल शोधन एवं उपयोग'],
      ]),
    ],
    7: [
      T('7.1', 'Group 15 Elements (Nitrogen Family)', 'वर्ग 15 के तत्व (नाइट्रोजन परिवार)', [
        ['7.1.1', 'Group 15 Trends (7.1), Dinitrogen (7.2), Ammonia — Haber Process (7.3), Oxides of N (7.4) & Nitric Acid — Ostwald (7.5)', 'वर्ग 15 प्रवृत्तियाँ, हैबर प्रक्रम (NH₃) एवं ओस्टवाल्ड प्रक्रम (HNO₃)'],
        ['7.1.2', 'Phosphorus Allotropes (7.6), Phosphine (7.7), Phosphorus Halides (7.8) & Oxoacids of Phosphorus (7.9)', 'फॉस्फोरस के अपररूप, फॉस्फीन, हैलाइड एवं ऑक्सोअम्ल'],
      ]),
      T('7.2', 'Group 16 Elements (Oxygen Family)', 'वर्ग 16 के तत्व (ऑक्सीजन परिवार)', [
        ['7.2.1', 'Group 16 Trends (7.10), Dioxygen (7.11), Simple Oxides (7.12), Ozone (7.13) & Sulphur Allotropes (7.14)', 'वर्ग 16 प्रवृत्तियाँ, ऑक्साइड, ओजोन एवं सल्फर अपररूप'],
        ['7.2.2', 'Sulphur Dioxide (7.15), Oxoacids of Sulphur (7.16) & Sulphuric Acid — Contact Process (7.17)', 'SO₂, सल्फर के ऑक्सोअम्ल एवं संपर्क प्रक्रम (H₂SO₄)'],
      ]),
      T('7.3', 'Group 17 (Halogens) & Group 18 (Noble Gases)', 'वर्ग 17 (हैलोजन) एवं वर्ग 18 (उत्कृष्ट गैसें)', [
        ['7.3.1', 'Group 17 Trends (7.18), Chlorine (7.19), HCl (7.20), Oxoacids of Halogens (7.21) & Interhalogen Compounds (7.22)', 'हैलोजन, क्लोरीन, ऑक्सोअम्ल एवं अंतरहैलोजन यौगिक'],
        ['7.3.2', 'Group 18 Elements (7.23): Xenon Fluorides (XeF₂, XeF₄, XeF₆) & Xenon-Oxygen Compounds', 'उत्कृष्ट गैसें एवं जीनॉन यौगिकों की संरचना'],
      ]),
    ],
    8: [
      T('8.1', 'The Transition Elements (d-Block)', 'संक्रमण तत्व (d-ब्लॉक)', [
        ['8.1.1', 'Position (8.1), Electronic Configurations (8.2) & General Properties (8.3: Oxidation States, Colour, Magnetic Moment, Catalysts, Interstitial & Alloys)', 'इलेक्ट्रॉनिक विन्यास, ऑक्सीकरण अवस्था, रंग, चुंबकीय आघूर्ण एवं मिश्रधातु'],
        ['8.1.2', 'Some Important Compounds of Transition Elements (8.4): K₂Cr₂O₇ & KMnO₄ Preparation and Oxidising Action', 'पोटैशियम डाइक्रोमेट (K₂Cr₂O₇) एवं पोटैशियम परमैंगनेट (KMnO₄)'],
      ]),
      T('8.2', 'The Inner Transition Elements (f-Block)', 'अंतःसंक्रमण तत्व (f-ब्लॉक)', [
        ['8.2.1', 'The Lanthanoids (8.5: Lanthanoid Contraction), The Actinoids (8.6) & Applications (8.7)', 'लैंथेनॉयड आकुंचन, ऐक्टिनॉयड एवं d व f ब्लॉक के अनुप्रयोग'],
      ]),
    ],
    9: [
      T('9.1', "Werner's Theory, Definitions & Nomenclature", 'वर्नर सिद्धांत, परिभाषाएँ एवं IUPAC नामकरण', [
        ['9.1.1', "Werner's Theory of Coordination Compounds (9.1) & Definitions of Some Important Terms (9.2: Ligands, Chelate, Coordination Number)", 'वर्नर सिद्धांत, लिगैंड, किलेट एवं उपसहसंयोजन संख्या'],
        ['9.1.2', 'Nomenclature of Coordination Compounds (9.3) & Isomerism (9.4: Geometrical, Optical, Linkage, Ionisation)', 'IUPAC नामकरण एवं समावयवता'],
      ]),
      T('9.2', 'Bonding in Coordination Compounds & Applications', 'उपसहसंयोजन यौगिकों में आबंधन एवं अनुप्रयोग', [
        ['9.2.1', 'Bonding in Coordination Compounds (9.5): Valence Bond Theory (VBT) & Crystal Field Theory (CFT, Δ_o, Spectrochemical Series)', 'संयोजकता आबंध सिद्धांत (VBT) एवं क्रिस्टल क्षेत्र सिद्धांत (CFT)'],
        ['9.2.2', 'Bonding in Metal Carbonyls (9.6: Synergic Bonding) & Importance and Applications (9.7)', 'धातु कार्बोनिलों में आबंधन एवं महत्व व अनुप्रयोग'],
      ]),
    ],
    10: [
      T('10.1', 'Classification, Nomenclature, C-X Bond & Preparation', 'वर्गीकरण, नामकरण, C-X आबंध एवं विरचन', [
        ['10.1.1', 'Classification (10.1), Nomenclature (10.2), Nature of C-X Bond (10.3) & Methods of Preparation (10.4: Finkelstein, Swarts, Sandmeyer)', 'वर्गीकरण, नामकरण, फिंकेल्स्टाइन, स्वार्ट्स एवं सैंडमेयर अभिक्रियाएँ'],
      ]),
      T('10.2', 'Physical & Chemical Reactions (SN1, SN2, Elimination, Haloarenes)', 'भौतिक एवं रासायनिक अभिक्रियाएँ (SN1, SN2, विलोपन)', [
        ['10.2.1', 'Physical Properties (10.5) & Chemical Reactions (10.6): SN1 vs SN2, Optical Activity, Saytzeff Elimination & Wurtz/Fittig', 'SN1 बनाम SN2, प्रकाशिक सक्रियता, विलोपन, वुर्ट्ज़ व फिटिग अभिक्रियाएँ'],
        ['10.2.2', 'Polyhalogen Compounds (10.7): Dichloromethane, Chloroform, Iodoform, Freons & DDT', 'पॉलीहैलोजन यौगिक (क्लोरोफॉर्म, आयोडोफॉर्म, फ्रीऑन, DDT)'],
      ]),
    ],
    11: [
      T('11.1', 'Classification, Nomenclature, Structures & Alcohols/Phenols', 'वर्गीकरण, नामकरण एवं ऐल्कोहॉल तथा फीनॉल', [
        ['11.1.1', 'Classification (11.1), Nomenclature (11.2), Structures of Functional Groups (11.3) & Preparation/Reactions of Alcohols (11.4: Lucas Test, Dehydration)', 'ऐल्कोहॉल विरचन, ल्यूकास परीक्षण एवं निर्जलीकरण क्रियाविधि'],
        ['11.1.2', 'Phenols (11.4): Acidity, Cumene Process, Kolbe’s & Reimer-Tiemann Reactions & Commercially Important Alcohols (11.5)', 'फीनॉल अम्लीयता, क्यूमीन प्रक्रम, कोल्बे एवं राइमर-टीमान अभिक्रिया'],
      ]),
      T('11.2', 'Ethers', 'ईथर', [
        ['11.2.1', 'Ethers (11.6): Williamson Synthesis, Reaction with HI & Electrophilic Substitution in Anisole', 'विलियमसन संश्लेषण, HI से अभिक्रिया एवं ऐनिसोल प्रतिस्थापन'],
      ]),
    ],
    12: [
      T('12.1', 'Aldehydes and Ketones: Preparation & Reactions', 'ऐल्डिहाइड एवं कीटोन: विरचन तथा अभिक्रियाएँ', [
        ['12.1.1', 'Nomenclature & Structure (12.1), Preparation (12.2: Rosenmund, Stephen, Etard, Gattermann-Koch) & Physical Properties (12.3)', 'नामकरण, रोज़ेनमुंड, स्टीफन, इटार्ड एवं गाटरमान-कॉख अभिक्रियाएँ'],
        ['12.1.2', "Chemical Reactions (12.4): Nucleophilic Addition, Clemmensen, Wolff-Kishner, Tollens'/Fehling's, Aldol & Cannizzaro & Uses (12.5)", 'क्लेमेंसन, वोल्फ-किश्नर, टॉलेन/फेलिंग, ऐल्डॉल एवं कैनिज़ारो अभिक्रियाएँ'],
      ]),
      T('12.2', 'Carboxylic Acids', 'कार्बोक्सिलिक अम्ल', [
        ['12.2.1', 'Nomenclature (12.6), Methods of Preparation (12.7), Physical Properties (12.8), Chemical Reactions (12.9: Acidity, HVZ) & Uses (12.10)', 'कार्बोक्सिलिक अम्ल विरचन, अम्लीय प्रबलता एवं HVZ अभिक्रिया'],
      ]),
    ],
    13: [
      T('13.1', 'Amines: Structure, Preparation, Basicity & Reactions', 'ऐमीन: संरचना, विरचन, क्षारकता एवं अभिक्रियाएँ', [
        ['13.1.1', 'Structure (13.1), Classification (13.2), Nomenclature (13.3) & Preparation (13.4: Gabriel Phthalimide, Hoffmann Bromamide)', 'ऐमीन संरचना, गैब्रियल थैलिमाइड एवं हॉफमान ब्रोमामाइड निम्नीकरण'],
        ['13.1.2', 'Physical Properties (13.5) & Chemical Reactions (13.6: Basicity Order, Carbylamine, Hinsberg Test, Aniline Substitution)', 'क्षारकता क्रम, कार्बिलऐमीन एवं हिन्सबर्ग परीक्षण'],
      ]),
      T('13.2', 'Diazonium Salts', 'डाइऐज़ोनियम लवण', [
        ['13.2.1', 'Method of Preparation (13.7), Physical Properties (13.8), Chemical Reactions (13.9: Sandmeyer, Gattermann, Coupling) & Importance (13.10)', 'डाइऐज़ोटीकरण, सैंडमेयर, गाटरमान एवं युग्मन अभिक्रियाएँ'],
      ]),
    ],
    14: [
      T('14.1', 'Carbohydrates', 'कार्बोहाइड्रेट', [
        ['14.1.1', 'Carbohydrates (14.1): Glucose Structure, Cyclic Haworth Forms, Disaccharides (Sucrose, Maltose, Lactose) & Polysaccharides (Starch, Cellulose, Glycogen)', 'ग्लूकोज़ संरचना, डाइसैकेराइड एवं पॉलिसैकेराइड'],
      ]),
      T('14.2', 'Proteins, Enzymes, Vitamins, Nucleic Acids & Hormones', 'प्रोटीन, एंजाइम, विटामिन, न्यूक्लिक अम्ल एवं हार्मोन', [
        ['14.2.1', 'Proteins (14.2: Amino Acids, Zwitterion, Peptide Bond, Structures, Denaturation) & Enzymes (14.3)', 'अमीनो अम्ल, पेप्टाइड आबंध, प्रोटीन विकृतीकरण एवं एंजाइम'],
        ['14.2.2', 'Vitamins (14.4), Nucleic Acids (14.5: DNA & RNA) & Hormones (14.6)', 'विटामिन (कमी के रोग), न्यूक्लिक अम्ल (DNA/RNA) एवं हार्मोन'],
      ]),
    ],
    15: [
      T('15.1', 'Classification & Types of Polymerisation Reactions', 'बहुलकों का वर्गीकरण एवं बहुलकन अभिक्रियाओं के प्रकार', [
        ['15.1.1', 'Classification of Polymers (15.1) & Types of Polymerisation Reactions (15.2: Addition, Condensation, Copolymerisation, Rubber Vulcanisation)', 'योगात्मक, संघनन, सहबहुलकन एवं रबड़ का वल्कनीकरण'],
      ]),
      T('15.2', 'Molecular Mass, Biodegradable & Commercial Polymers', 'आण्विक द्रव्यमान, जैवनिम्नीकरणीय एवं व्यावसायिक बहुलक', [
        ['15.2.1', 'Molecular Mass (15.3), Biodegradable Polymers (15.4: PHBV, Nylon-2-nylon-6) & Polymers of Commercial Importance (15.5: Nylon-6,6, Terylene, Bakelite, PVC, Teflon)', 'PHBV, नायलॉन-6,6, टेरीलीन, बैकेलाइट, PVC एवं टेफ्लॉन'],
      ]),
    ],
    16: [
      T('16.1', 'Drugs, Classification & Therapeutic Action', 'औषधियाँ, वर्गीकरण एवं चिकित्सीय प्रभाव', [
        ['16.1.1', 'Drugs and their Classification (16.1), Drug-Target Interaction (16.2) & Therapeutic Action (16.3: Antacids, Antihistamines, Tranquilizers, Analgesics, Antimicrobials, Antiseptics, Disinfectants)', 'प्रतिअम्ल, प्रशांतक, पीड़ाहारी, प्रतिजैविक, पूतिरोधी एवं विसंक्रामी'],
      ]),
      T('16.2', 'Chemicals in Food & Cleansing Agents', 'भोजन में रसायन एवं शोधन अभिकर्मक', [
        ['16.2.1', 'Chemicals in Food (16.4: Artificial Sweeteners & Preservatives) & Cleansing Agents (16.5: Soaps & Synthetic Detergents)', 'कृत्रिम मधुरक, खाद्य परिरक्षक, साबुन एवं संश्लेषित अपमार्जक'],
      ]),
    ],
  },

  // ==================== MATHEMATICS (NCERT Class 12 Part I & II — 13 Chapters) ====================
  mathematics: {
    1: [
      T('1.2', 'Types of Relations', 'संबंधों के प्रकार', [
        ['1.2.1', 'Empty, Universal, Reflexive, Symmetric, Transitive & Equivalence Relations', 'रिक्त, सार्वत्रिक, स्वतुल्य, सममित, संक्रामक एवं तुल्यता संबंध'],
      ]),
      T('1.3', 'Types of Functions', 'फलनों के प्रकार', [
        ['1.3.1', 'One-One (Injective), Onto (Surjective) & Bijective Functions', 'एकैकी, आच्छादक एवं एकैकी-आच्छादी फलन'],
      ]),
      T('1.4', 'Composition of Functions and Invertible Function', 'फलनों का संयोजन तथा व्युत्क्रमणीय फलन', [
        ['1.4.1', 'f∘g, g∘f Composition & Inverse Function Proof', 'फलनों का संयोजन (f∘g, g∘f) एवं व्युत्क्रम फलन'],
      ]),
      T('1.5', 'Binary Operations', 'द्विआधारी संक्रियाएँ', [
        ['1.5.1', 'Commutative, Associative, Identity & Inverse Elements', 'क्रमविनिमेय, साहचर्य, तत्समक एवं व्युत्क्रम अवयव'],
      ]),
    ],
    2: [
      T('2.2', 'Basic Concepts', 'आधारभूत संकल्पनाएँ', [
        ['2.2.1', 'Domain, Range & Principal Value Branches of sin⁻¹, cos⁻¹, tan⁻¹, cot⁻¹, sec⁻¹, cosec⁻¹', 'प्रांत, परिसर एवं मुख्य मान शाखाएँ'],
      ]),
      T('2.3', 'Properties of Inverse Trigonometric Functions', 'प्रतिलोम त्रिकोणमितीय फलनों के गुणधर्म', [
        ['2.3.1', 'Identities (tan⁻¹x + tan⁻¹y, 2tan⁻¹x), Simplification & Proofs', 'सर्वसमिकाएँ एवं सरलीकरण सिद्ध करना'],
      ]),
    ],
    3: [
      T('3.2', 'Matrix & Types of Matrices (3.3)', 'आव्यूह एवं आव्यूहों के प्रकार', [
        ['3.2.1', 'Order of Matrix, Row/Column/Square/Diagonal/Scalar/Identity & Equality of Matrices', 'आव्यूह की कोटि, प्रकार एवं आव्यूहों की समानता'],
      ]),
      T('3.4', 'Operations on Matrices', 'आव्यूहों पर संक्रियाएँ', [
        ['3.4.1', 'Addition, Scalar Multiplication, Matrix Multiplication (AB ≠ BA) & Properties', 'योग, अदिश गुणन एवं आव्यूहों का गुणन'],
      ]),
      T('3.5', 'Transpose, Symmetric & Skew Symmetric Matrices (3.6)', 'आव्यूह का परिवर्त, सममित एवं विषम-सममित आव्यूह', [
        ['3.5.1', "Transpose Properties (AB)' = B'A' & Expressing Matrix as Sum of Symmetric & Skew-Symmetric", 'परिवर्त गुणधर्म एवं सममित व विषम-सममित आव्यूह का योग'],
      ]),
      T('3.7', 'Elementary Operation & Invertible Matrices (3.8)', 'प्रारंभिक संक्रिया एवं व्युत्क्रमणीय आव्यूह', [
        ['3.7.1', 'Uniqueness of Inverse, (AB)⁻¹ = B⁻¹A⁻¹ & Inverse by Elementary Operations', 'व्युत्क्रम आव्यूह के गुणधर्म एवं प्रारंभिक रूपांतरण'],
      ]),
    ],
    4: [
      T('4.2', 'Determinant & Properties of Determinants (4.3)', 'सारणिक एवं सारणिकों के गुणधर्म', [
        ['4.2.1', 'Determinants of Order 2×2 & 3×3 and Row/Column Properties', '2×2 व 3×3 सारणिक विस्तार एवं गुणधर्म'],
      ]),
      T('4.4', 'Area of a Triangle & Minors and Cofactors (4.5)', 'त्रिभुज का क्षेत्रफल एवं उपसारणिक तथा सहखंड', [
        ['4.4.1', 'Area of Triangle Formula, Collinearity Condition, Minors M_ij & Cofactors A_ij', 'त्रिभुज का क्षेत्रफल, संरेखता शर्त, उपसारणिक एवं सहखंड'],
      ]),
      T('4.6', 'Adjoint and Inverse of a Matrix', 'आव्यूह का सहखंडज और व्युत्क्रम', [
        ['4.6.1', 'A(adj A) = |A|I, Singular/Non-singular & Inverse Formula A⁻¹ = (1/|A|) adj A', 'सहखंडज प्रमेय एवं व्युत्क्रम सूत्र'],
      ]),
      T('4.7', 'Applications of Determinants and Matrices', 'सारणिकों और आव्यूहों के अनुप्रयोग', [
        ['4.7.1', 'Consistency & Solution of System of Linear Equations (AX = B) by Matrix Method', 'रैखिक समीकरण निकाय (AX = B) का आव्यूह विधि से हल'],
      ]),
    ],
    5: [
      T('5.2', 'Continuity', 'सांतत्य', [
        ['5.2.1', 'LHL = RHL = f(a), Algebra of Continuous Functions & Finding Unknown k', 'सांतत्य जाँच एवं अज्ञात k का मान ज्ञात करना'],
      ]),
      T('5.3', 'Differentiability & Chain Rule', 'अवकलनीयता एवं श्रृंखला नियम', [
        ['5.3.1', 'Derivatives of Composite, Implicit & Inverse Trigonometric Functions', 'संयुक्त, अस्पष्ट एवं प्रतिलोम त्रिकोणमितीय फलनों का अवकलन'],
      ]),
      T('5.4', 'Exponential, Logarithmic & Parametric Differentiation (5.5–5.6)', 'चरघातांकी, लघुगणकीय एवं प्राचलिक अवकलन', [
        ['5.4.1', 'Exponential & Logarithmic Functions (5.4), Logarithmic Differentiation (5.5: u^v) & Parametric Forms (5.6)', 'लघुगणकीय अवकलन (u^v) एवं प्राचलिक रूपों का अवकलन'],
      ]),
      T('5.7', 'Second Order Derivative & Mean Value Theorem (5.8)', 'द्वितीय कोटि का अवकलज एवं माध्यमान प्रमेय', [
        ['5.7.1', "Second Order Derivatives (d²y/dx²), Rolle's Theorem & Lagrange's Mean Value Theorem", 'द्वितीय कोटि अवकलज, रोले प्रमेय एवं माध्यमान प्रमेय'],
      ]),
    ],
    6: [
      T('6.2', 'Rate of Change of Quantities', 'राशियों के परिवर्तन की दर', [
        ['6.2.1', 'Related Rates Word Problems (Area, Volume, Marginal Cost/Revenue)', 'परिवर्तन दर से संबंधित अनुप्रयोग प्रश्न'],
      ]),
      T('6.3', 'Increasing and Decreasing Functions', 'वर्धमान और ह्रासमान फलन', [
        ['6.3.1', "Sign of f'(x) & Finding Intervals of Strictly Increasing/Decreasing", 'वर्धमान व ह्रासमान अंतराल ज्ञात करना'],
      ]),
      T('6.4', 'Tangents and Normals & Approximations (6.5)', 'स्पर्श रेखाएँ, अभिलंब एवं सन्निकटन', [
        ['6.4.1', 'Slope & Equations of Tangent/Normal, Orthogonal Curves & Differentials Approximation', 'स्पर्श रेखा व अभिलंब समीकरण तथा सन्निकट मान'],
      ]),
      T('6.6', 'Maxima and Minima', 'उच्चतम और निम्नतम', [
        ['6.6.1', 'First & Second Derivative Tests, Local & Absolute Maxima/Minima Word Problems', 'प्रथम व द्वितीय अवकलज परीक्षण एवं अनुप्रयोग प्रश्न'],
      ]),
    ],
    7: [
      T('7.2', 'Integration as Inverse of Differentiation & Methods (7.3–7.6)', 'अवकलन के व्युत्क्रम प्रक्रम के रूप में समाकलन एवं विधियाँ', [
        ['7.2.1', 'Standard Integrals (7.2), Integration by Substitution & Trig Identities (7.3)', 'मानक सूत्र एवं प्रतिस्थापन विधि द्वारा समाकलन'],
        ['7.2.2', 'Integrals of Some Particular Functions (7.4), Partial Fractions (7.5) & Integration by Parts (7.6)', 'विशिष्ट फलनों, आंशिक भिन्न एवं खंडशः समाकलन'],
      ]),
      T('7.7', 'Definite Integral, Fundamental Theorem & Properties (7.8–7.11)', 'निश्चित समाकलन, आधारभूत प्रमेय एवं गुणधर्म', [
        ['7.7.1', 'Definite Integral (7.7), Fundamental Theorem of Calculus (7.8) & Evaluation by Substitution (7.9)', 'कलन की आधारभूत प्रमेय एवं प्रतिस्थापन द्वारा निश्चित समाकलन'],
        ['7.7.2', 'Some Properties of Definite Integrals (7.10: P₀ to P₇, King Property, Even/Odd)', 'निश्चित समाकलन के गुणधर्म (P₀–P₇)'],
      ]),
    ],
    8: [
      T('8.2', 'Area under Simple Curves', 'साधारण वक्रों के अंतर्गत क्षेत्रफल', [
        ['8.2.1', 'Area Bounded by Circle, Ellipse (πab), Parabola & Coordinate Axes', 'वृत्त, दीर्घवृत्त एवं परवलय से घिरा क्षेत्रफल'],
      ]),
      T('8.3', 'Area between Two Curves', 'दो वक्रों के मध्यवर्ती क्षेत्र का क्षेत्रफल', [
        ['8.3.1', 'Area Bounded by Line & Curve or Two Parabolas/Circles', 'रेखा-वक्र एवं दो वक्रों के बीच का क्षेत्रफल'],
      ]),
    ],
    9: [
      T('9.2', 'Basic Concepts: Order, Degree & General/Particular Solutions (9.3–9.4)', 'आधारभूत संकल्पनाएँ: कोटि, घात एवं हल', [
        ['9.2.1', 'Order and Degree of Differential Equations (9.2), Solutions (9.3) & Formation of DE (9.4)', 'अवकल समीकरण की कोटि, घात एवं निर्माण'],
      ]),
      T('9.5', 'Methods of Solving First Order, First Degree Differential Equations', 'प्रथम कोटि एवं प्रथम घात के अवकल समीकरणों को हल करने की विधियाँ', [
        ['9.5.1', 'Differential Equations with Variables Separable & Homogeneous Differential Equations', 'चर पृथक्करणीय एवं समघातीय अवकल समीकरण'],
        ['9.5.2', 'Linear Differential Equations (dy/dx + Py = Q, Integrating Factor e^∫Pdx)', 'रैखिक अवकल समीकरण एवं समाकलन गुणांक'],
      ]),
    ],
    10: [
      T('10.2', 'Basic Concepts, Types & Addition of Vectors (10.3–10.5)', 'आधारभूत संकल्पनाएँ, प्रकार एवं सदिशों का योगफल', [
        ['10.2.1', 'Position Vector, Direction Cosines (l²+m²+n²=1), Types (10.3), Addition (10.4) & Multiplication by Scalar / Section Formula (10.5)', 'दिक-कोसाइन, मात्रक सदिश एवं विभाजन सूत्र'],
      ]),
      T('10.6', 'Product of Two Vectors', 'दो सदिशों का गुणनफल', [
        ['10.6.1', 'Scalar (Dot) Product (a·b = |a||b|cosθ), Projection & Angle', 'अदिश (डॉट) गुणनफल एवं प्रक्षेप'],
        ['10.6.2', 'Vector (Cross) Product (a×b), Area of Parallelogram/Triangle & Scalar Triple Product', 'सदिश (क्रॉस) गुणनफल एवं क्षेत्रफल'],
      ]),
    ],
    11: [
      T('11.2', 'Direction Cosines and Direction Ratios of a Line', 'रेखा के दिक-कोसाइन और दिक-अनुपात', [
        ['11.2.1', 'Relation l²+m²+n²=1 & Direction Cosines of Line Joining Two Points', 'दो बिंदुओं को मिलाने वाली रेखा के दिक-कोसाइन व दिक-अनुपात'],
      ]),
      T('11.3', 'Equation of a Line in Space, Angle & Shortest Distance (11.4–11.5)', 'अंतरिक्ष में रेखा का समीकरण, कोण एवं न्यूनतम दूरी', [
        ['11.3.1', 'Vector & Cartesian Equations of a Line (11.3) & Angle between Two Lines (11.4)', 'रेखा के सदिश व कार्तीय समीकरण तथा दो रेखाओं के बीच कोण'],
        ['11.3.2', 'Shortest Distance between Two Skew & Parallel Lines (11.5)', 'दो विषमतलीय व समानांतर रेखाओं के बीच न्यूनतम दूरी'],
      ]),
      T('11.6', 'Plane, Coplanarity, Angle & Distance of a Point (11.7–11.10)', 'समतल, सहतलीयता एवं बिंदु से समतल की दूरी', [
        ['11.6.1', 'Equations of Plane (Normal, Intercept, 3-Point), Coplanarity (11.7), Angle (11.8/11.10) & Point-to-Plane Distance (11.9)', 'समतल के समीकरण, सहतलीयता एवं बिंदु से दूरी'],
      ]),
    ],
    12: [
      T('12.2', 'Linear Programming Problem and its Mathematical Formulation', 'रैखिक प्रोग्रामन समस्या और उसका गणितीय सूत्रीकरण', [
        ['12.2.1', 'Objective Function (Z = ax+by), Constraints, Feasible Region & Corner Point Method', 'उद्देश्य फलन, व्यवरोध, सुसंगत क्षेत्र एवं कोणीय बिंदु विधि'],
      ]),
      T('12.3', 'Different Types of Linear Programming Problems', 'रैखिक प्रोग्रामन समस्याओं के विभिन्न प्रकार', [
        ['12.3.1', 'Manufacturing, Diet & Transportation Graphical Optimisation Problems', 'निर्माण, आहार एवं परिवहन आलेखीय समस्याएँ'],
      ]),
    ],
    13: [
      T('13.2', 'Conditional Probability, Multiplication Theorem & Independence (13.3–13.4)', 'सप्रतिबंध प्रायिकता, गुणन नियम एवं स्वतंत्र घटनाएँ', [
        ['13.2.1', 'Conditional Probability P(E|F) (13.2), Multiplication Theorem (13.3) & Independent Events (13.4)', 'सप्रतिबंध प्रायिकता, गुणन प्रमेय एवं स्वतंत्र घटनाएँ'],
      ]),
      T('13.5', "Bayes' Theorem & Total Probability", 'बेज़ प्रमेय एवं संपूर्ण प्रायिकता', [
        ['13.5.1', "Partition of Sample Space, Theorem of Total Probability & Bayes' Theorem", 'संपूर्ण प्रायिकता प्रमेय एवं बेज़ प्रमेय'],
      ]),
      T('13.6', 'Random Variables, Probability Distributions & Binomial Distribution (13.7)', 'यादृच्छिक चर, प्रायिकता बंटन एवं द्विपद बंटन', [
        ['13.6.1', 'Probability Distribution, Mean & Variance of Random Variable (13.6) & Bernoulli Trials / Binomial Distribution (13.7)', 'प्रायिकता बंटन, माध्य, प्रसरण एवं द्विपद बंटन'],
      ]),
    ],
  },

  // ==================== HINDI (BSEB Digant Part-2 + Pratipoorti + Vyakaran — All Chapters Exact) ====================
  hindi: {
    1: [
      T('1.1', 'गद्य पाठ 1–2: बातचीत (बालकृष्ण भट्ट) एवं उसने कहा था (चंद्रधर शर्मा गुलेरी)', 'गद्य पाठ 1–2: बातचीत एवं उसने कहा था', [
        ['1.1.1', 'पाठ 1: बातचीत — बालकृष्ण भट्ट (निबंध, वाक्शक्ति व संवाद कला)', 'पाठ 1: बातचीत — बालकृष्ण भट्ट'],
        ['1.1.2', 'पाठ 2: उसने कहा था — चंद्रधर शर्मा गुलेरी (लहना सिंह, प्रथम विश्वयुद्ध कथा)', 'पाठ 2: उसने कहा था — चंद्रधर शर्मा गुलेरी'],
      ]),
      T('1.2', 'गद्य पाठ 3–4: संपूर्ण क्रांति (जयप्रकाश नारायण) एवं अर्धनारीश्वर (दिनकर)', 'गद्य पाठ 3–4: संपूर्ण क्रांति एवं अर्धनारीश्वर', [
        ['1.2.1', 'पाठ 3: संपूर्ण क्रांति — जयप्रकाश नारायण (5 जून 1974 पटना ऐतिहासिक भाषण)', 'पाठ 3: संपूर्ण क्रांति — जयप्रकाश नारायण'],
        ['1.2.2', 'पाठ 4: अर्धनारीश्वर — रामधारी सिंह दिनकर (नर-नारी समानता व समन्वय)', 'पाठ 4: अर्धनारीश्वर — रामधारी सिंह दिनकर'],
      ]),
      T('1.3', 'गद्य पाठ 5–6: रोज़ (अज्ञेय) एवं एक लेख और एक पत्र (भगत सिंह)', 'गद्य पाठ 5–6: रोज़ एवं एक लेख और एक पत्र', [
        ['1.3.1', 'पाठ 5: रोज़ — सच्चिदानंद हीरानंद वात्स्यायन अज्ञेय (मालती, गैंग्रीन)', 'पाठ 5: रोज़ — अज्ञेय'],
        ['1.3.2', 'पाठ 6: एक लेख और एक पत्र — भगत सिंह (विद्यार्थी और राजनीति, सुखदेव को पत्र)', 'पाठ 6: एक लेख और एक पत्र — भगत सिंह'],
      ]),
    ],
    2: [
      T('2.1', 'गद्य पाठ 7–8: ओ सदानीरा (जगदीशचंद्र माथुर) एवं सिपाही की माँ (मोहन राकेश)', 'गद्य पाठ 7–8: ओ सदानीरा एवं सिपाही की माँ', [
        ['2.1.1', 'पाठ 7: ओ सदानीरा — जगदीशचंद्र माथुर (गंडक नदी, चंपारण, गांधीजी)', 'पाठ 7: ओ सदानीरा — जगदीशचंद्र माथुर'],
        ['2.1.2', 'पाठ 8: सिपाही की माँ — मोहन राकेश (बिसनी, मानक, मुन्नी — एकांकी)', 'पाठ 8: सिपाही की माँ — मोहन राकेश'],
      ]),
      T('2.2', 'गद्य पाठ 9–11: प्रगीत और समाज, जूठन एवं हँसते हुए मेरा अकेलापन', 'गद्य पाठ 9–11: प्रगीत और समाज, जूठन एवं हँसते हुए मेरा अकेलापन', [
        ['2.2.1', 'पाठ 9: प्रगीत और समाज — नामवर सिंह (आलोचनात्मक निबंध)', 'पाठ 9: प्रगीत और समाज — नामवर सिंह'],
        ['2.2.2', 'पाठ 10: जूठन — ओमप्रकाश वाल्मीकि (दलित आत्मकथा)', 'पाठ 10: जूठन — ओमप्रकाश वाल्मीकि'],
        ['2.2.3', 'पाठ 11: हँसते हुए मेरा अकेलापन — मलयज (डायरी साहित्य)', 'पाठ 11: हँसते हुए मेरा अकेलापन — मलयज'],
      ]),
      T('2.3', 'गद्य पाठ 12–13: तिरिछ (उदय प्रकाश) एवं शिक्षा (जे. कृष्णमूर्ति)', 'गद्य पाठ 12–13: तिरिछ एवं शिक्षा', [
        ['2.3.1', 'पाठ 12: तिरिछ — उदय प्रकाश (प्रतीकात्मक कहानी, पिताजी का चरित्र)', 'पाठ 12: तिरिछ — उदय प्रकाश'],
        ['2.3.2', 'पाठ 13: शिक्षा — जे. कृष्णमूर्ति (संभाषण, भयमुक्त शिक्षा)', 'पाठ 13: शिक्षा — जे. कृष्णमूर्ति'],
      ]),
    ],
    3: [
      T('3.1', 'पद्य पाठ 1–2: कड़बक (जायसी) एवं पद (सूरदास)', 'पद्य पाठ 1–2: कड़बक एवं सूरदास के पद', [
        ['3.1.1', 'पाठ 1: कड़बक — मलिक मुहम्मद जायसी (पद्मावत प्रेम-दर्शन व गुण की महत्ता)', 'पाठ 1: कड़बक — मलिक मुहम्मद जायसी'],
        ['3.1.2', 'पाठ 2: पद — सूरदास (वात्सल्य रस, बाल-कृष्ण जागरण व भोजन)', 'पाठ 2: पद — सूरदास'],
      ]),
      T('3.2', 'पद्य पाठ 3–4: पद (तुलसीदास) एवं छप्पय (नाभादास)', 'पद्य पाठ 3–4: तुलसीदास के पद एवं छप्पय', [
        ['3.2.1', 'पाठ 3: पद — तुलसीदास (विनय पत्रिका, राम-सीता भक्ति व दैन्य भाव)', 'पाठ 3: पद — तुलसीदास'],
        ['3.2.2', 'पाठ 4: छप्पय — नाभादास (भक्तमाल: कबीर एवं सूरदास की स्तुति)', 'पाठ 4: छप्पय — नाभादास'],
      ]),
      T('3.3', 'पद्य पाठ 5–6: कवित्त (भूषण) एवं तुमुल कोलाहल कलह में (जयशंकर प्रसाद)', 'पद्य पाठ 5–6: कवित्त (भूषण) एवं तुमुल कोलाहल कलह में', [
        ['3.3.1', 'पाठ 5: कवित्त — भूषण (वीर रस: शिवाजी एवं छत्रसाल की शौर्य गाथा)', 'पाठ 5: कवित्त — भूषण'],
        ['3.3.2', 'पाठ 6: तुमुल कोलाहल कलह में — जयशंकर प्रसाद (कामायनी श्रद्धा-गीत)', 'पाठ 6: तुमुल कोलाहल कलह में — जयशंकर प्रसाद'],
      ]),
    ],
    4: [
      T('4.1', 'पद्य पाठ 7–9: पुत्र वियोग, उषा एवं जन-जन का चेहरा एक', 'पद्य पाठ 7–9: पुत्र वियोग, उषा एवं जन-जन का चेहरा एक', [
        ['4.1.1', 'पाठ 7: पुत्र वियोग — सुभद्रा कुमारी चौहान (मातृ शोकगीत)', 'पाठ 7: पुत्र वियोग — सुभद्रा कुमारी चौहान'],
        ['4.1.2', 'पाठ 8: उषा — शमशेर बहादुर सिंह (प्रातःकालीन आकाश बिंब)', 'पाठ 8: उषा — शमशेर बहादुर सिंह'],
        ['4.1.3', 'पाठ 9: जन-जन का चेहरा एक — गजानन माधव मुक्तिबोध (वैश्विक जन-एकता)', 'पाठ 9: जन-जन का चेहरा एक — मुक्तिबोध'],
      ]),
      T('4.2', 'पद्य पाठ 10–11: अधिनायक (रघुवीर सहाय) एवं प्यारे नन्हे बेटे को (विनोद कुमार शुक्ल)', 'पद्य पाठ 10–11: अधिनायक एवं प्यारे नन्हे बेटे को', [
        ['4.2.1', 'पाठ 10: अधिनायक — रघुवीर सहाय (हरचरना व लोकतांत्रिक व्यंग्य)', 'पाठ 10: अधिनायक — रघुवीर सहाय'],
        ['4.2.2', 'पाठ 11: प्यारे नन्हे बेटे को — विनोद कुमार शुक्ल (लोहा — कर्म व श्रम प्रतीक)', 'पाठ 11: प्यारे नन्हे बेटे को — विनोद कुमार शुक्ल'],
      ]),
      T('4.3', 'पद्य पाठ 12–13: हार-जीत (अशोक वाजपेयी) एवं गाँव का घर (ज्ञानेंद्रपति)', 'पद्य पाठ 12–13: हार-जीत एवं गाँव का घर', [
        ['4.3.1', 'पाठ 12: हार-जीत — अशोक वाजपेयी (गद्य-कविता, बूढ़ा मशकवाला)', 'पाठ 12: हार-जीत — अशोक वाजपेयी'],
        ['4.3.2', 'पाठ 13: गाँव का घर — ज्ञानेंद्रपति (ग्रामीण संस्कृति एवं बदलते मूल्य)', 'पाठ 13: गाँव का घर — ज्ञानेंद्रपति'],
      ]),
    ],
    5: [
      T('5.1', 'प्रतिपूर्ति (संपूरक विश्व साहित्य — 3 पाठ)', 'प्रतिपूर्ति (3 पाठ)', [
        ['5.1.1', 'पाठ 1: रस्सी का टुकड़ा — गाइ डी मोपासाँ (होशकोर्न व मेयर)', 'पाठ 1: रस्सी का टुकड़ा — गाइ डी मोपासाँ'],
        ['5.1.2', 'पाठ 2: क्लर्क की मौत — अंतोन चेखव (इवान दिमित्रिच चेर्व्याकोव)', 'पाठ 2: क्लर्क की मौत — अंतोन चेखव'],
        ['5.1.3', 'पाठ 3: पेशगी — हेनरी लोपेज़ (कारमेन व औपनिवेशिक यथार्थ)', 'पाठ 3: पेशगी — हेनरी लोपेज़'],
      ]),
    ],
    6: [
      T('6.1', 'हिंदी व्याकरण (BSEB 100-अंक नियम)', 'हिंदी व्याकरण', [
        ['6.1.1', 'वर्ण-विचार, संधि, समास, उपसर्ग एवं प्रत्यय', 'वर्ण-विचार, संधि, समास, उपसर्ग एवं प्रत्यय'],
        ['6.1.2', 'संज्ञा, सर्वनाम, विशेषण, क्रिया, कारक, लिंग, वचन एवं काल', 'संज्ञा, सर्वनाम, विशेषण, कारक, लिंग, वचन एवं काल'],
        ['6.1.3', 'विलोम, पर्यायवाची, मुहावरे, वाक्य-शुद्धि एवं अनेक शब्दों के एक शब्द', 'विलोम, पर्यायवाची, मुहावरे एवं वाक्य-शुद्धि'],
      ]),
      T('6.2', 'रचनात्मक लेखन (निबंध, पत्र, संक्षेपण व व्याख्या)', 'रचनात्मक लेखन', [
        ['6.2.1', 'आवेदन-पत्र, औपचारिक/अनौपचारिक पत्र एवं संक्षेपण (1/3 नियम)', 'पत्र-लेखन एवं संक्षेपण (1/3 नियम)'],
        ['6.2.2', 'VVI बोर्ड निबंध (8 अंक) एवं सप्रसंग व्याख्या (4 अंक)', 'VVI निबंध एवं सप्रसंग व्याख्या'],
      ]),
    ],
  },

  // ==================== ENGLISH (BSEB Rainbow Part-II + Story of English + Grammar) ====================
  english: {
    1: [
      T('1.1', 'Prose Ch 1–2: Indian Civilization and Culture & Bharat is My Home', 'गद्य 1–2: Indian Civilization & Bharat is My Home', [
        ['1.1.1', 'Ch 1: Indian Civilization and Culture — Mahatma Gandhi', 'Ch 1: Indian Civilization and Culture (महात्मा गांधी)'],
        ['1.1.2', 'Ch 2: Bharat is My Home — Dr. Zakir Husain', 'Ch 2: Bharat is My Home (डॉ. ज़ाकिर हुसैन)'],
      ]),
      T('1.2', 'Prose Ch 3–4: A Pinch of Snuff & I Have a Dream', 'गद्य 3–4: A Pinch of Snuff & I Have a Dream', [
        ['1.2.1', 'Ch 3: A Pinch of Snuff — Manohar Malgonkar (Nanukaka)', 'Ch 3: A Pinch of Snuff (मनोहर मालगांवकर)'],
        ['1.2.2', 'Ch 4: I Have a Dream — Martin Luther King, Jr.', 'Ch 4: I Have a Dream (मार्टिन लूथर किंग जूनियर)'],
      ]),
    ],
    2: [
      T('2.1', 'Prose Ch 5–6: Ideas That Have Helped Mankind & The Artist', 'गद्य 5–6: Ideas That Have Helped Mankind & The Artist', [
        ['2.1.1', 'Ch 5: Ideas That Have Helped Mankind — Bertrand Russell', 'Ch 5: Ideas That Have Helped Mankind (बर्ट्रेंड रसेल)'],
        ['2.1.2', 'Ch 6: The Artist — Shiga Naoya (Seibei & Gourds)', 'Ch 6: The Artist (शिगा नाओया — सेइबेई)'],
      ]),
      T('2.2', 'Prose Ch 7–8: A Child is Born & How Free is the Press', 'गद्य 7–8: A Child is Born & How Free is the Press', [
        ['2.2.1', 'Ch 7: A Child is Born — Germaine Greer', 'Ch 7: A Child is Born (जर्मेन ग्रीयर)'],
        ['2.2.2', 'Ch 8: How Free is the Press — Dorothy L. Sayers', 'Ch 8: How Free is the Press (डोरोथी एल. सेयर्स)'],
      ]),
    ],
    3: [
      T('3.1', 'Prose Ch 9–11: The Earth, India Through a Traveller’s Eyes & A Marriage Proposal', 'गद्य 9–11: The Earth, India Through a Traveller’s Eyes & A Marriage Proposal', [
        ['3.1.1', 'Ch 9: The Earth — H.E. Bates (Johnson, Benjy & Florence)', 'Ch 9: The Earth (एच.ई. बेट्स — बेंजी)'],
        ['3.1.2', 'Ch 10: India Through a Traveller’s Eyes — Pearl S. Buck', 'Ch 10: India Through a Traveller’s Eyes (पर्ल एस. बक)'],
        ['3.1.3', 'Ch 11: A Marriage Proposal — Anton Chekhov (Lomov, Natalia, Chubukov)', 'Ch 11: A Marriage Proposal (अंतोन चेखव)'],
      ]),
    ],
    4: [
      T('4.1', 'Poetry 1–3: Sweetest Love, Song of Myself & Now the Leaves are Falling Fast', 'पद्य 1–3: Sweetest Love, Song of Myself & Now the Leaves', [
        ['4.1.1', 'Poem 1: Sweetest Love, I Do Not Goe — John Donne', 'Poem 1: Sweetest Love, I Do Not Goe (जॉन डन)'],
        ['4.1.2', 'Poem 2: Song of Myself — Walt Whitman', 'Poem 2: Song of Myself (वॉल्ट व्हिटमैन)'],
        ['4.1.3', 'Poem 3: Now the Leaves are Falling Fast — W.H. Auden', 'Poem 3: Now the Leaves are Falling Fast (डब्ल्यू.एच. ऑडेन)'],
      ]),
      T('4.2', 'Poetry 4–5: Ode to Autumn & An Epitaph', 'पद्य 4–5: Ode to Autumn & An Epitaph', [
        ['4.2.1', 'Poem 4: Ode to Autumn — John Keats', 'Poem 4: Ode to Autumn (जॉन कीट्स)'],
        ['4.2.2', 'Poem 5: An Epitaph — Walter de la Mare', 'Poem 5: An Epitaph (वॉल्टर डी ला मेयर)'],
      ]),
    ],
    5: [
      T('5.1', 'Poetry 6–8: The Soldier, Macavity & Fire-Hymn', 'पद्य 6–8: The Soldier, Macavity & Fire-Hymn', [
        ['5.1.1', 'Poem 6: The Soldier — Rupert Brooke', 'Poem 6: The Soldier (रूपर्ट ब्रुक)'],
        ['5.1.2', 'Poem 7: Macavity: The Mystery Cat — T.S. Eliot', 'Poem 7: Macavity: The Mystery Cat (टी.एस. इलियट)'],
        ['5.1.3', 'Poem 8: Fire-Hymn — Keki N. Daruwalla', 'Poem 8: Fire-Hymn (केकी एन. दारूवाला)'],
      ]),
      T('5.2', 'Poetry 9–10: Snake & My Grandmother’s House', 'पद्य 9–10: Snake & My Grandmother’s House', [
        ['5.2.1', 'Poem 9: Snake — D.H. Lawrence', 'Poem 9: Snake (डी.एच. लॉरेंस)'],
        ['5.2.2', 'Poem 10: My Grandmother’s House — Kamala Das', 'Poem 10: My Grandmother’s House (कमला दास)'],
      ]),
    ],
    6: [
      T('6.1', 'Story of English (BSEB Official Textbook)', 'Story of English (अंग्रेजी का इतिहास)', [
        ['6.1.1', 'Old English, Middle English, Modern English & English as a World Language', 'प्राचीन, मध्य व आधुनिक अंग्रेजी एवं विश्व भाषा के रूप में अंग्रेजी'],
        ['6.1.2', 'Story of English Drama, Novel & Major Indian English Writers', 'अंग्रेजी नाटक, उपन्यास एवं प्रमुख भारतीय लेखक'],
      ]),
      T('6.2', 'Board English Grammar & Writing Skills', 'संपूर्ण बोर्ड व्याकरण एवं लेखन', [
        ['6.2.1', 'Time & Tense, Active-Passive Voice & Direct-Indirect Narration', 'काल (Tense), वाच्य (Voice) एवं कथन (Narration)'],
        ['6.2.2', 'Prepositions, Articles, Modals, Subject-Verb Agreement, Synthesis & Spelling', 'प्रीपोज़िशन, आर्टिकल्स, मॉडल्स एवं वाक्य संयोजन'],
        ['6.2.3', 'Essays (8M), Letter/Application (5M), Precis, Comprehension & Translation', 'निबंध, पत्र/आवेदन, संक्षेपण, गद्यांश एवं अनुवाद'],
      ]),
    ],
  },

  // ==================== URDU (BSEB Kahkashan Part-2 + Urdu Qawaid) ====================
  urdu: {
    1: [
      T('1.1', 'Prose Ch 1–3: Nazir Ahmad ki Kahani, Mitti ka Tel & Baaz Purane Lafzon ki Nayi Tahqeeq', 'حصہ نثر ۱ تا ۳: نذیر احمد کی کہانی، مٹی کا تیل اور بعض پرانے لفظوں کی نئی تحقیق', [
        ['1.1.1', 'Ch 1: Nazir Ahmad ki Kahani (Khaka) — Mirza Farhatullah Baig', 'سبق ۱: نذیر احمد کی کہانی — مرزا فرحت اللہ بیگ'],
        ['1.1.2', 'Ch 2: Mitti ka Tel (Mazmoon) — Khawaja Hasan Nizami', 'سبق ۲: مٹی کا تیل — خواجہ حسن نظامی'],
        ['1.1.3', 'Ch 3: Baaz Purane Lafzon ki Nayi Tahqeeq — Syed Sulaiman Nadvi', 'سبق ۳: بعض پرانے لفظوں کی نئی تحقیق — سید سلیمان ندوی'],
      ]),
    ],
    2: [
      T('2.1', 'Prose Ch 4–6: Inshaiya Kya Hai, Hijrat & Bagh-o-Bahar', 'حصہ نثر ۴ تا ۶: انشائیہ کیا ہے، ہجرت اور باغ و بہار', [
        ['2.1.1', 'Ch 4: Inshaiya Kya Hai — Wazir Agha', 'سبق ۴: انشائیہ کیا ہے — وزیر آغا'],
        ['2.1.2', 'Ch 5: Hijrat (Inshaiya) — Ahmad Jamal Pasha', 'سبق ۵: ہجرت — احمد جمال پاشا'],
        ['2.1.3', 'Ch 6: Bagh-o-Bahar (Dastan) — Mir Amman Dehlavi', 'سبق ۶: باغ و بہار — میر امن دہلوی'],
      ]),
    ],
    3: [
      T('3.1', 'Afsana (Short Stories): Toba Tek Singh, Promise, Bhoole Bisre Geet & Ibrahim Saqqa', 'حصہ افسانہ: ٹوبہ ٹیک سنگھ، پرومس، بھولے بسرے گیت اور ابراہیم سقا', [
        ['3.1.1', 'Afsana 1: Toba Tek Singh — Saadat Hasan Manto', 'افسانہ ۱: ٹوبہ ٹیک سنگھ — سعادت حسن منٹو'],
        ['3.1.2', 'Afsana 2: Promise — Jilani Bano', 'افسانہ ۲: پرومس — جیلانی بانو'],
        ['3.1.3', 'Afsana 3: Bhoole Bisre Geet (Shafi Javed) & Afsana 4: Ibrahim Saqqa (Salam Bin Razzaq)', 'افسانہ ۳ و ۴: بھولے بسرے گیت (شفیع جاوید) اور ابراہیم سقا (سلام بن رزاق)'],
      ]),
    ],
    4: [
      T('4.1', 'Hissa Nazm: Guftagu, Mera Safar, Kheti, Barq-e-Kaleesa & Mutashair', 'حصہ نظم: گفتگو، میرا سفر، کھیتی، برقِ کلیسا اور متشاعر', [
        ['4.1.1', 'Guftagu & Mera Safar — Ali Sardar Jafri', 'نظم ۱ و ۲: گفتگو اور میرا سفر — علی سردار جعفری'],
        ['4.1.2', 'Kheti — Ameeq Hanfi', 'نظم ۳: کھیتی — عمیق حنفی'],
        ['4.1.3', 'Barq-e-Kaleesa (Akbar Allahabadi) & Mutashair (Zafar Kamali)', 'نظم ۴ و ۵: برقِ کلیسا (اکبر الہ آبادی) اور متشاعر (ظفر کمالی)'],
      ]),
    ],
    5: [
      T('5.1', 'Hissa Ghazal & Marsiya: Ghalib, Yagana Changezi, Khalil-ur-Rahman Azmi & Ata Kakwi', 'حصہ غزل اور مرثیہ: غالب، یگانہ، خلیل الرحمٰن اعظمی اور عطا کاکوی', [
        ['5.1.1', 'Ghazals — Mirza Ghalib & Yagana Changezi', 'غزلیات — مرزا غالب اور یگانہ چنگیزی'],
        ['5.1.2', 'Ghazal — Khalil-ur-Rahman Azmi & Qita-e-Tarikh/Marsiya (Gham-e-Arshad) — Ata Kakwi', 'خلیل الرحمٰن اعظمی کی غزل اور مرثیہ غمِ ارشد (عطا کاکوی)'],
      ]),
    ],
    6: [
      T('6.1', 'Urdu Qawaid (Grammar)', 'اردو قواعد (گرامر)', [
        ['6.1.1', 'Ism (Marfa/Nakira), Zameer, Sifat, Fail & Zamane (Mazi, Haal, Mustaqbil)', 'اسم، ضمیر، صفت، فعل اور زمانے'],
        ['6.1.2', 'Wahid-Jama, Tazkeer-o-Tanees, Azdad, Mutaradif, Sabiqe-Lahiqe & Muhaware', 'واحد جمع، تذکیر و تانیث، اضداد، سابقے لاحقے اور محاورے'],
      ]),
      T('6.2', 'Insha Pardazi (Composition)', 'انشاء پردازی (مضمون، درخواست، خطوط اور تلخیص)', [
        ['6.2.1', 'Mazmoon Nigari (8M Essays), Darkhwast (Applications) & Khutoot (Letters)', 'مضمون نگاری، درخواست اور خطوط نویسی'],
        ['6.2.2', 'Talkhees Nigari (Precis) & Ashar / Ibarat ki Tashreeh', 'تلخیص نگاری اور اشعار و عبارت کی تشریح'],
      ]),
    ],
  },
};

const masterTaxonomy = {};
let updatedChapters = 0;
let totalTopics = 0;
let totalSubTopics = 0;

for (const [subjectId, chaptersMap] of Object.entries(TAXONOMY)) {
  masterTaxonomy[subjectId] = {};
  const subDir = path.join(NOTES_DIR, subjectId);
  if (!fs.existsSync(subDir)) {
    console.warn(`Missing dir: ${subDir}`);
    continue;
  }
  const files = fs.readdirSync(subDir).filter((f) => f.endsWith('.json')).sort();
  for (const fname of files) {
    const fullPath = path.join(subDir, fname);
    const ch = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const chNum = Number(ch.id);
    const rawTopics = chaptersMap[chNum];
    if (!rawTopics || !rawTopics.length) {
      console.warn(`No taxonomy defined for ${subjectId} ch${chNum}`);
      continue;
    }
    const enrichedTopics = rawTopics.map((t, ti) => {
      const topicId = `${subjectId}-${chNum}-t${ti + 1}`;
      totalTopics++;
      const subs = (t.subTopics || []).map((st, si) => {
        totalSubTopics++;
        return {
          id: `${topicId}-s${si + 1}`,
          code: st.code,
          titleEn: st.titleEn,
          titleHi: st.titleHi,
        };
      });
      return {
        id: topicId,
        code: t.code,
        titleEn: t.titleEn,
        titleHi: t.titleHi,
        subTopics: subs,
      };
    });
    ch.ncertTopics = enrichedTopics;
    fs.writeFileSync(fullPath, JSON.stringify(ch, null, 2) + '\n', 'utf8');
    masterTaxonomy[subjectId][String(chNum)] = enrichedTopics;
    updatedChapters++;
  }
}

const taxonomyPath = path.join(NOTES_DIR, 'topic_taxonomy.json');
fs.writeFileSync(taxonomyPath, JSON.stringify(masterTaxonomy, null, 2) + '\n', 'utf8');

console.log(
  `[populate-ncert-topics] Updated ${updatedChapters} chapters | ${totalTopics} official NCERT topics | ${totalSubTopics} granular NCERT sub-topics | wrote topic_taxonomy.json`
);
