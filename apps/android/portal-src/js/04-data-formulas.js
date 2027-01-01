  const CURATED_FORMULA_BANK = {
    physics: [
      {
        id: "phy-coulomb",
        unitId: "u1",
        unitLabelEn: "Unit 1: Electrostatics",
        unitLabelHi: "इकाई 1: स्थिरवैद्युतिकी",
        chapterTag: "Ch 1",
        nameEn: "Coulomb's Law & Force",
        nameHi: "कूलॉम का नियम",
        lhsHtml: `${V("F")}`,
        op: "=",
        rhsHtml: `${FRAC("1", "4πε<sub>0</sub>")} · ${FRAC("q<sub>1</sub>q<sub>2</sub>", "r<sup>2</sup>")} r̂`,
        speechText: "Coulomb law: F equals 1 over 4 pi epsilon naught times q1 q2 by r squared.",
        siUnit: "SI: N · 1/(4πε₀) = 9×10⁹ N·m²C⁻² · ε₀ = 8.854×10⁻¹² C²N⁻¹m⁻²",
        vviTipEn: "BSEB VVI: Dimension of ε₀ is [M⁻¹L⁻³T⁴A²]; unit is F·m⁻¹ or C²N⁻¹m⁻².",
        vviTipHi: "BSEB VVI: ε₀ का विमीय सूत्र [M⁻¹L⁻³T⁴A²] और मात्रक F·m⁻¹ बार-बार पूछा जाता है।"
      },
      {
        id: "phy-dipole",
        unitId: "u1",
        unitLabelEn: "Unit 1: Electrostatics",
        unitLabelHi: "इकाई 1: स्थिरवैद्युतिकी",
        chapterTag: "Ch 1",
        nameEn: "Electric Dipole Torque & Axial Field",
        nameHi: "द्विध्रुव बल-आघूर्ण व अक्षीय क्षेत्र",
        lhsHtml: `${V("τ")} ; E<sub>axial</sub>`,
        op: "=",
        rhsHtml: `${V("p")} × ${V("E")} (pE sinθ) ; ${FRAC("2kp", "r<sup>3</sup>")}`,
        speechText: "Dipole torque tau equals p cross E, and axial electric field equals 2 k p by r cubed.",
        siUnit: "p = q·2a (SI: C·m or Debye) · E<sub>axial</sub> = 2 E<sub>equatorial</sub>",
        vviTipEn: "Torque is max at θ = 90° and stable equilibrium occurs at θ = 0° (U = −pE cosθ).",
        vviTipHi: "θ = 90° पर बल-आघूर्ण अधिकतम तथा θ = 0° पर स्थायी संतुलन (U = −pE cosθ) होता है।"
      },
      {
        id: "phy-gauss",
        unitId: "u1",
        unitLabelEn: "Unit 1: Electrostatics",
        unitLabelHi: "इकाई 1: स्थिरवैद्युतिकी",
        chapterTag: "Ch 1",
        nameEn: "Gauss's Theorem (Electric Flux)",
        nameHi: "गॉस का प्रमेय (विद्युत फ्लक्स)",
        lhsHtml: `Φ<sub>E</sub> = ∮ ${V("E")} · d${V("S")}`,
        op: "=",
        rhsHtml: `${FRAC("q<sub>in</sub>", "ε<sub>0</sub>")}`,
        speechText: "Gauss theorem: electric flux phi E equals q enclosed divided by epsilon naught.",
        siUnit: "SI: N·m²C⁻¹ or V·m (Scalar quantity)",
        vviTipEn: "Inside a hollow charged conductor, E = 0 and V = constant everywhere.",
        vviTipHi: "खोखले आवेशित चालक के भीतर विद्युत क्षेत्र E = 0 तथा विभव V नियत रहता है।"
      },
      {
        id: "phy-capacitor",
        unitId: "u1",
        unitLabelEn: "Unit 1: Electrostatics",
        unitLabelHi: "इकाई 1: स्थिरवैद्युतिकी",
        chapterTag: "Ch 2",
        nameEn: "Parallel Plate Capacitor & Energy",
        nameHi: "समांतर प्लेट संधारित्र व ऊर्जा",
        lhsHtml: `C ; U`,
        op: "=",
        rhsHtml: `${FRAC("Kε<sub>0</sub>A", "d")} ; ½CV<sup>2</sup> = ${FRAC("Q<sup>2</sup>", "2C")}`,
        speechText: "Parallel plate capacitance C equals K epsilon naught A by d. Stored energy U equals half C V squared.",
        siUnit: "SI: Farad (F) · Energy density u = ½ε₀E² (J·m⁻³)",
        vviTipEn: "Series: 1/Cₛ = Σ(1/Cᵢ) · Parallel: Cₚ = ΣCᵢ (opposite of resistors!).",
        vviTipHi: "श्रेणीक्रम में 1/Cₛ = Σ(1/Cᵢ) तथा समांतर में Cₚ = ΣCᵢ (प्रतिरोध के विपरीत)।"
      },
      {
        id: "phy-drift",
        unitId: "u2",
        unitLabelEn: "Unit 2: Current Electricity",
        unitLabelHi: "इकाई 2: विद्युत धारा",
        chapterTag: "Ch 3",
        nameEn: "Drift Velocity & Current Relation",
        nameHi: "अनुगमन वेग व धारा संबंध",
        lhsHtml: `v<sub>d</sub> ; I`,
        op: "=",
        rhsHtml: `${FRAC("eEτ", "m")} ; n e A v<sub>d</sub>`,
        speechText: "Drift velocity v d equals e E tau by m, and current I equals n e A v d.",
        siUnit: "Mobility μ = v_d / E (m²V⁻¹s⁻¹) · Current density J = σE",
        vviTipEn: "Kirchhoff 1st Law (Junction) = Charge conservation · 2nd Law (Loop) = Energy conservation.",
        vviTipHi: "किरचॉफ प्रथम नियम = आवेश संरक्षण · द्वितीय नियम = ऊर्जा संरक्षण (BSEB 100% VVI)।"
      },
      {
        id: "phy-wheatstone",
        unitId: "u2",
        unitLabelEn: "Unit 2: Current Electricity",
        unitLabelHi: "इकाई 2: विद्युत धारा",
        chapterTag: "Ch 3",
        nameEn: "Wheatstone Bridge & Cell EMF",
        nameHi: "व्हीटस्टोन सेतु व सेल वि.वा.ब.",
        lhsHtml: `Balanced Bridge ; V`,
        op: "=",
        rhsHtml: `${FRAC("P", "Q")} = ${FRAC("R", "S")} ; ε − I r`,
        speechText: "Balanced Wheatstone bridge P by Q equals R by S. Terminal voltage V equals emf minus I r.",
        siUnit: "Power P = VI = I²R = V²/R (Watt) · 1 kWh = 3.6 × 10⁶ J",
        vviTipEn: "1 kWh is a unit of Electrical Energy (NOT power) — top BSEB objective trap!",
        vviTipHi: "1 kWh विद्युत ऊर्जा का मात्रक है (शक्ति का नहीं) — BSEB का सबसे लोकप्रिय प्रश्न।"
      },
      {
        id: "phy-lorentz",
        unitId: "u3",
        unitLabelEn: "Unit 3: Magnetism & Matter",
        unitLabelHi: "इकाई 3: चुंबकत्व",
        chapterTag: "Ch 4",
        nameEn: "Lorentz Force & Biot-Savart Law",
        nameHi: "लॉरेंट्ज़ बल व बायो-सावर्त नियम",
        lhsHtml: `${V("F")} ; d${V("B")}`,
        op: "=",
        rhsHtml: `q(${V("E")} + ${V("v")} × ${V("B")}) ; ${FRAC("μ<sub>0</sub>", "4π")} · ${FRAC("I d" + V("l") + " × r̂", "r<sup>2</sup>")}`,
        speechText: "Lorentz force F equals q times E plus v cross B. Biot Savart law dB equals mu naught by 4 pi times I dl cross r hat by r squared.",
        siUnit: "SI of B: Tesla (T) = Wb·m⁻² = 10⁴ Gauss · μ₀ = 4π×10⁻⁷ T·mA⁻¹",
        vviTipEn: "Solenoid inside field B = μ₀nI · Circular coil center B = μ₀NI / (2R).",
        vviTipHi: "परिनालिका के भीतर B = μ₀nI तथा वृत्ताकार कुंडली के केंद्र पर B = μ₀NI / (2R)।"
      },
      {
        id: "phy-emi-ac",
        unitId: "u4",
        unitLabelEn: "Unit 4: EMI & Alternating Current",
        unitLabelHi: "इकाई 4: विद्युतचुंबकीय प्रेरण व AC",
        chapterTag: "Ch 6–7",
        nameEn: "Faraday Law, LCR Impedance & Resonance",
        nameHi: "फैराडे नियम, LCR प्रतिबाधा व अनुनाद",
        lhsHtml: `ε ; Z ; f<sub>r</sub>`,
        op: "=",
        rhsHtml: `−N ${FRAC("dΦ<sub>B</sub>", "dt")} ; √(R<sup>2</sup> + (X<sub>L</sub> − X<sub>C</sub>)<sup>2</sup>) ; ${FRAC("1", "2π√(LC)")}`,
        speechText: "Faraday emf equals minus N d phi by dt. LCR impedance Z equals square root of R squared plus XL minus XC whole squared. Resonance frequency equals 1 over 2 pi root L C.",
        siUnit: "X_L = ωL · X_C = 1/(ωC) · Power factor cosφ = R/Z · I_rms = I₀/√2",
        vviTipEn: "Lenz Law obeys Conservation of Energy; Transformer works ONLY on AC (step-up: Nₛ > Nₚ).",
        vviTipHi: "लेंज का नियम ऊर्जा संरक्षण पर आधारित है; ट्रांसफॉर्मर केवल AC पर कार्य करता है।"
      },
      {
        id: "phy-optics",
        unitId: "u6",
        unitLabelEn: "Unit 6: Ray & Wave Optics",
        unitLabelHi: "इकाई 6: प्रकाशिकी (किरण व तरंग)",
        chapterTag: "Ch 9–10",
        nameEn: "Lens Maker, Prism & YDSE Fringe Width",
        nameHi: "लेंस मेकर सूत्र, प्रिज्म व YDSE फ्रिंज चौड़ाई",
        lhsHtml: `${FRAC("1", "f")} ; β`,
        op: "=",
        rhsHtml: `(μ − 1)(${FRAC("1", "R<sub>1</sub>")} − ${FRAC("1", "R<sub>2</sub>")}) ; ${FRAC("λD", "d")}`,
        speechText: "Lens maker formula 1 by f equals mu minus 1 times 1 by R1 minus 1 by R2. Fringe width beta equals lambda D by d.",
        siUnit: "Power P = 1/f(m) Dioptre (D) · Brewster Law: μ = tan i_p",
        vviTipEn: "Total Internal Reflection requires: Denser → Rarer medium & i > i_c (sin i_c = 1/μ).",
        vviTipHi: "पूर्ण आंतरिक परावर्तन के लिए सघन से विरल माध्यम व i > i_c (sin i_c = 1/μ) आवश्यक है।"
      },
      {
        id: "phy-modern",
        unitId: "u7",
        unitLabelEn: "Unit 7–9: Modern Physics & Logic Gates",
        unitLabelHi: "इकाई 7–9: आधुनिक भौतिकी व लॉजिक गेट",
        chapterTag: "Ch 11–14",
        nameEn: "Einstein Photoelectric, de Broglie & Half-Life",
        nameHi: "आइंस्टीन प्रकाश-विद्युत, डी-ब्रॉग्ली व अर्द्ध-आयु",
        lhsHtml: `K<sub>max</sub> ; λ ; T<sub>1/2</sub>`,
        op: "=",
        rhsHtml: `hν − φ<sub>0</sub> ; ${FRAC("h", "mv")} = ${FRAC("12.27", "√V")} Å ; ${FRAC("0.693", "λ")}`,
        speechText: "Photoelectric K max equals h nu minus phi naught. de Broglie lambda equals h by m v. Half life T half equals 0.693 by lambda.",
        siUnit: "h = 6.626×10⁻³⁴ J·s · 1 eV = 1.6×10⁻¹⁹ J · Eₙ = −13.6/n² eV",
        vviTipEn: "Universal Gates: NAND & NOR · Truth tables of AND, OR, NOT, NAND, NOR are 5-mark VVI.",
        vviTipHi: "सार्वत्रिक गेट: NAND व NOR · AND, OR, NOT, NAND, NOR की सत्यता सारणी VVI है।"
      }
    ],
    chemistry: [
      {
        id: "chem-solutions",
        unitId: "u1",
        unitLabelEn: "Unit 1: Solutions",
        unitLabelHi: "इकाई 1: विलयन",
        chapterTag: "Ch 1",
        nameEn: "Raoult's Law & Colligative Properties",
        nameHi: "राउल्ट का नियम व अणुसंख्य गुणधर्म",
        lhsHtml: `ΔT<sub>b</sub> ; ΔT<sub>f</sub> ; π`,
        op: "=",
        rhsHtml: `i·K<sub>b</sub>·m ; i·K<sub>f</sub>·m ; i·C·R·T`,
        speechText: "Delta T b equals i K b m, Delta T f equals i K f m, and osmotic pressure pi equals i C R T.",
        siUnit: "R = 0.0821 L·atm·K⁻¹mol⁻¹ · RLVP: (P°−Pₛ)/P° = x_B",
        vviTipEn: "Molality (m) & Mole fraction (x) are temperature-independent; Molarity (M) depends on T.",
        vviTipHi: "मोललता (m) व मोल प्रभाज (x) ताप पर निर्भर नहीं करते; मोलरता (M) ताप पर निर्भर है।"
      },
      {
        id: "chem-nernst",
        unitId: "u2",
        unitLabelEn: "Unit 2: Electrochemistry",
        unitLabelHi: "इकाई 2: वैद्युत रसायन",
        chapterTag: "Ch 2",
        nameEn: "Nernst Equation & Faraday Laws (298 K)",
        nameHi: "नर्न्स्ट समीकरण व फैराडे नियम",
        lhsHtml: `E<sub>cell</sub> ; ΔG°`,
        op: "=",
        rhsHtml: `E°<sub>cell</sub> − ${FRAC("0.0591", "n")} log Q ; −nFE°<sub>cell</sub>`,
        speechText: "Nernst equation: E cell equals E naught cell minus 0.0591 by n log Q. Delta G naught equals minus n F E naught cell.",
        siUnit: "1 Faraday (F) = 96500 C·mol⁻¹ · Λₘ = (κ × 1000)/M (S·cm²mol⁻¹)",
        vviTipEn: "Kohlrausch Law: Λ°ₘ(AₓBᵧ) = xλ°₊ + yλ°₋ · Faraday 1st Law: w = Z·I·t.",
        vviTipHi: "कोलराउश नियम: Λ°ₘ = xλ°₊ + yλ°₋ · फैराडे प्रथम नियम: w = Z·I·t (2M VVI)।"
      },
      {
        id: "chem-kinetics",
        unitId: "u3",
        unitLabelEn: "Unit 3: Chemical Kinetics",
        unitLabelHi: "इकाई 3: रासायनिक बलगतिकी",
        chapterTag: "Ch 3",
        nameEn: "Zero & First-Order Rate Constant & Half-Life",
        nameHi: "शून्य व प्रथम कोटि वेग स्थिरांक एवं अर्द्ध-आयु",
        lhsHtml: `k<sub>1</sub> ; t<sub>1/2</sub>(1st) ; k`,
        op: "=",
        rhsHtml: `${FRAC("2.303", "t")} log ${FRAC("[R]<sub>0</sub>", "[R]")} ; ${FRAC("0.693", "k<sub>1</sub>")} ; A e<sup>−E<sub>a</sub>/RT</sup>`,
        speechText: "First order k equals 2.303 by t log R naught by R. Half life equals 0.693 by k. Arrhenius k equals A e to the minus Ea by RT.",
        siUnit: "Unit of k: Zero = mol·L⁻¹s⁻¹ · 1st = s⁻¹ · 2nd = L·mol⁻¹s⁻¹",
        vviTipEn: "First-order t₁/₂ is independent of initial concentration [R]₀ (asked 8× in BSEB!).",
        vviTipHi: "प्रथम कोटि की अर्द्ध-आयु t₁/₂ प्रारंभिक सांद्रता [R]₀ पर निर्भर नहीं करती।"
      },
      {
        id: "chem-dblock",
        unitId: "u4",
        unitLabelEn: "Unit 4: d & f-Block + Coordination",
        unitLabelHi: "इकाई 4: d, f-ब्लॉक व उपसहसंयोजन",
        chapterTag: "Ch 4–5",
        nameEn: "Spin-Only Magnetic Moment & EAN",
        nameHi: "चुंबकीय आघूर्ण (μ) व समन्वय संख्या",
        lhsHtml: `μ ; Δ<sub>t</sub>`,
        op: "=",
        rhsHtml: `√(n(n + 2)) BM ; ${FRAC("4", "9")} Δ<sub>o</sub>`,
        speechText: "Magnetic moment mu equals square root of n times n plus 2 Bohr Magneton. Tetrahedral splitting equals 4 by 9 of octahedral splitting.",
        siUnit: "n = unpaired electrons · Strong ligands (CN⁻, CO) pair e⁻",
        vviTipEn: "Zn, Cd, Hg have d¹⁰ configuration (not true transition metals); Cu²⁺ (n=1) → 1.73 BM.",
        vviTipHi: "Zn, Cd, Hg (d¹⁰) संक्रमण तत्व नहीं हैं; Cu²⁺ (n=1) का μ = 1.73 BM।"
      },
      {
        id: "chem-named-1",
        unitId: "u6",
        unitLabelEn: "Unit 6–8: Organic Named Reactions",
        unitLabelHi: "इकाई 6–8: प्रमुख कार्बनिक अभिक्रियाएँ",
        chapterTag: "Ch 6–7",
        nameEn: "Sandmeyer, Wurtz & Williamson Synthesis",
        nameHi: "सैंडमायर, वुर्ट्ज व विलियमसन संश्लेषण",
        lhsHtml: `ArN<sub>2</sub><sup>+</sup>Cl<sup>−</sup> + CuCl/HCl ; R–X + R'ONa`,
        op: "→",
        rhsHtml: `Ar–Cl + N<sub>2</sub> ; R–O–R' + NaX (Ether)`,
        speechText: "Sandmeyer converts diazonium chloride with CuCl to chlorobenzene. Williamson synthesis reacts alkyl halide with sodium alkoxide to form ether.",
        siUnit: "Reimer-Tiemann: Phenol + CHCl₃ + NaOH → Salicylaldehyde",
        vviTipEn: "Kolbe Reaction: Phenol + NaOH + CO₂ → Salicylic acid (for Aspirin synthesis).",
        vviTipHi: "कोल्बे अभिक्रिया: फिनॉल + NaOH + CO₂ → सैलिसिलिक अम्ल (एस्पिरिन निर्माण)।"
      },
      {
        id: "chem-named-2",
        unitId: "u6",
        unitLabelEn: "Unit 6–8: Organic Named Reactions",
        unitLabelHi: "इकाई 6–8: प्रमुख कार्बनिक अभिक्रियाएँ",
        chapterTag: "Ch 8",
        nameEn: "Aldol, Cannizzaro & Rosenmund Reduction",
        nameHi: "एल्डोल, कैनिज़ारो व रोज़ेनमुंड अपचयन",
        lhsHtml: `Aldol (α-H) ; Cannizzaro (no α-H)`,
        op: "→",
        rhsHtml: `β-hydroxy aldehyde (dil. NaOH) ; Alcohol + Carboxylate (conc. NaOH)`,
        speechText: "Aldol needs alpha hydrogen with dilute NaOH. Cannizzaro occurs in aldehydes without alpha hydrogen like HCHO and benzaldehyde with concentrated NaOH.",
        siUnit: "Rosenmund: RCOCl + H₂ / (Pd–BaSO₄) → RCHO · Clemmensen: Zn-Hg/HCl",
        vviTipEn: "Tollen Test (Ag mirror) & Fehling Test distinguish aldehydes from ketones!",
        vviTipHi: "टॉलेन अभिकर्मक (रजत दर्पण) व फेहलिंग विलयन एल्डिहाइड व कीटोन में विभेद करते हैं।"
      },
      {
        id: "chem-amines",
        unitId: "u9",
        unitLabelEn: "Unit 9–10: Amines & Biomolecules",
        unitLabelHi: "इकाई 9–10: ऐमीन व जैव-अणु",
        chapterTag: "Ch 9–10",
        nameEn: "Hofmann Bromamide & Carbylamine Test",
        nameHi: "हॉफमैन ब्रोमामाइड व कार्बिलऐमीन परीक्षण",
        lhsHtml: `RCONH<sub>2</sub> + Br<sub>2</sub> + 4NaOH ; RNH<sub>2</sub> + CHCl<sub>3</sub> + 3KOH`,
        op: "→",
        rhsHtml: `R–NH<sub>2</sub> (1 C less) ; R–NC (foul isocyanide)`,
        speechText: "Hofmann bromamide degrades amide to primary amine with one less carbon. Carbylamine test gives foul smelling isocyanide only for primary amines.",
        siUnit: "Hinsberg Reagent: C₆H₅SO₂Cl (distinguishes 1°, 2°, 3° amines)",
        vviTipEn: "Basicity in aqueous phase: (C₂H₅)₂NH > (C₂H₅)₃N > C₂H₅NH₂ > NH₃ · DNA has A=T, G≡C.",
        vviTipHi: "जलीय विलयन में क्षारीयता क्रम: 2° > 3° > 1° > NH₃ (एथिल ऐमीन के लिए) · कार्बिलऐमीन केवल 1° ऐमीन देते हैं।"
      }
    ],
    biology: [
      {
        id: "bio-repro",
        unitId: "u1",
        unitLabelEn: "Unit 6: Reproduction",
        unitLabelHi: "इकाई 6: जनन",
        chapterTag: "Ch 1–3",
        nameEn: "Angiosperm Embryo Sac & Double Fertilisation",
        nameHi: "आवृतबीजी भ्रूणकोष व दोहरा निषेचन",
        lhsHtml: `Embryo Sac ; Endosperm (PEN)`,
        op: ":",
        rhsHtml: `7-celled, 8-nucleate (Polygonum) ; Triploid (3n)`,
        speechText: "Mature embryo sac is 7 celled and 8 nucleate. Primary endosperm nucleus is triploid 3n.",
        siUnit: "1 MMC → 4 microspores · Menstrual Ovulation = Day 14 (LH surge)",
        vviTipEn: "Human gestation: 9 months (~280 days) · Leydig cells secrete Testosterone · Sertoli cells nourish sperms.",
        vviTipHi: "लेडिग कोशिकाएँ टेस्टोस्टेरोन स्रावित करती हैं; सर्टोली कोशिकाएँ शुक्राणुओं को पोषण देती हैं।"
      },
      {
        id: "bio-genetics",
        unitId: "u2",
        unitLabelEn: "Unit 7: Genetics & Evolution",
        unitLabelHi: "इकाई 7: आनुवंशिकी व विकास",
        chapterTag: "Ch 4",
        nameEn: "Mendelian & Non-Mendelian Ratios",
        nameHi: "मेंडल व अपूर्ण प्रभाविता अनुपात",
        lhsHtml: `Monohybrid ; Dihybrid ; Incomplete Dom.`,
        op: ":",
        rhsHtml: `3:1 (Geno 1:2:1) ; 9:3:3:1 ; 1:2:1 (Pheno = Geno)`,
        speechText: "Monohybrid phenotype ratio is 3 is to 1, genotype 1 is to 2 is to 1. Dihybrid is 9 is to 3 is to 3 is to 1. Incomplete dominance is 1 is to 2 is to 1.",
        siUnit: "Down Syndrome: Trisomy 21 (47) · Klinefelter: XXY (47) · Turner: XO (45)",
        vviTipEn: "Test cross (F₁ × Recessive parent) gives 1:1 (monohybrid) and 1:1:1:1 (dihybrid).",
        vviTipHi: "परीक्षार्थ संकरण (Test cross) का अनुपात एकसंकर में 1:1 तथा द्विसंकर में 1:1:1:1 होता है।"
      },
      {
        id: "bio-dna",
        unitId: "u2",
        unitLabelEn: "Unit 7: Genetics & Evolution",
        unitLabelHi: "इकाई 7: आनुवंशिकी व विकास",
        chapterTag: "Ch 5",
        nameEn: "B-DNA Measurements, Genetic Code & HGP",
        nameHi: "DNA माप, आनुवंशिक कूट व HGP आँकड़े",
        lhsHtml: `DNA Pitch / bp ; Codons ; HGP`,
        op: ":",
        rhsHtml: `3.4 nm (10 bp, 0.34 nm/bp) ; 64 (61 coding + 3 Stop: UAA, UAG, UGA) ; 3164.7 M bp`,
        speechText: "DNA helix pitch is 3.4 nanometer with 10 base pairs per turn. 64 codons total with 3 stop codons UAA, UAG, UGA and start codon AUG.",
        siUnit: "Start Codon: AUG (Methionine) · Chargaff Rule: [A]=[T], [G]=[C]",
        vviTipEn: "DNA replication is semiconservative (5′→3′ via DNA Polymerase III; Okazaki fragments joined by DNA Ligase).",
        vviTipHi: "DNA प्रतिकृति अर्द्ध-संरक्षी (5′→3′) होती है; ओकाज़ाकी खंडों को DNA लाइगेज जोड़ता है।"
      },
      {
        id: "bio-evolution",
        unitId: "u2",
        unitLabelEn: "Unit 7: Genetics & Evolution",
        unitLabelHi: "इकाई 7: आनुवंशिकी व विकास",
        chapterTag: "Ch 6",
        nameEn: "Hardy-Weinberg Equilibrium & Brain Capacities",
        nameHi: "हार्डी-वीनबर्ग समीकरण व मानव विकास",
        lhsHtml: `Hardy-Weinberg ; Miller-Urey Gases`,
        op: ":",
        rhsHtml: `p<sup>2</sup> + 2pq + q<sup>2</sup> = 1 (p + q = 1) ; CH<sub>4</sub>, H<sub>2</sub>, NH<sub>3</sub>, H<sub>2</sub>O (800°C)`,
        speechText: "Hardy Weinberg equation: p squared plus 2 p q plus q squared equals 1. Miller Urey used methane, hydrogen, ammonia, and water vapour at 800 degree Celsius.",
        siUnit: "Homo habilis: 650–800 cc · H. erectus: 900 cc · Neanderthal: 1400 cc",
        vviTipEn: "Homologous organs → Divergent evolution · Analogous organs → Convergent evolution.",
        vviTipHi: "समजात अंग → अपसारी विकास · समवृत्ति अंग → अभिसारी विकास (BSEB VVI अंतर)।"
      },
      {
        id: "bio-health",
        unitId: "u3",
        unitLabelEn: "Unit 8: Human Health & Microbes",
        unitLabelHi: "इकाई 8: मानव स्वास्थ्य व सूक्ष्मजीव",
        chapterTag: "Ch 7–8",
        nameEn: "Key Pathogens, Tests & Bioactive Microbes",
        nameHi: "प्रमुख रोगजनक, परीक्षण व उपयोगी सूक्ष्मजीव",
        lhsHtml: `Typhoid / AIDS Tests ; Statins / Cyclosporin-A`,
        op: ":",
        rhsHtml: `Widal / ELISA ; Monascus purpureus / Trichoderma polysporum`,
        speechText: "Widal test detects typhoid, ELISA detects AIDS. Statins come from Monascus purpureus and Cyclosporin A from Trichoderma polysporum.",
        siUnit: "Antibody: H₂L₂ · Colostrum: IgA · Allergy: IgE · Clot buster: Streptokinase",
        vviTipEn: "Malaria infective stage for human = Sporozoite (Plasmodium) via female Anopheles.",
        vviTipHi: "मलेरिया की संक्रामक अवस्था स्पोरोज़ोइट है (मादा एनोफिलीज मच्छर द्वारा)।"
      },
      {
        id: "bio-biotech",
        unitId: "u4",
        unitLabelEn: "Unit 9: Biotechnology",
        unitLabelHi: "इकाई 9: जैव प्रौद्योगिकी",
        chapterTag: "Ch 9–10",
        nameEn: "Restriction Site (EcoRI), PCR & Bt Cotton",
        nameHi: "EcoRI स्थल, PCR चरण व Bt कॉटन",
        lhsHtml: `EcoRI Palindrome ; PCR Steps`,
        op: ":",
        rhsHtml: `5′-G↓AATTC-3′ ; Denaturation (94°C) → Annealing (55°C) → Extension (72°C, Taq pol.)`,
        speechText: "EcoRI recognizes 5 prime G A A T T C 3 prime. PCR steps are Denaturation at 94 degrees, Annealing at 55 degrees, and Extension at 72 degrees using Taq polymerase.",
        siUnit: "Taq polymerase: Thermus aquaticus · Plasmid vector: pBR322 (ampᴿ, tetᴿ)",
        vviTipEn: "Bt genes: cryIAc & cryIIAb control cotton bollworm; cryIAb controls corn borer · 1st transgenic cow: Rosie.",
        vviTipHi: "cryIAc व cryIIAb कपास के मुकुल कृमि को नियंत्रित करते हैं; प्रथम ट्रांसजेनिक गाय: रोज़ी।"
      },
      {
        id: "bio-ecology",
        unitId: "u5",
        unitLabelEn: "Unit 10: Ecology & Biodiversity",
        unitLabelHi: "इकाई 10: पारिस्थितिकी व जैव विविधता",
        chapterTag: "Ch 11–13",
        nameEn: "Growth Equations, 10% Law & Species-Area",
        nameHi: "समष्टि वृद्धि, 10% नियम व जाति-क्षेत्र संबंध",
        lhsHtml: `Logistic Growth ; Species-Area`,
        op: ":",
        rhsHtml: `${FRAC("dN", "dt")} = rN(${FRAC("K − N", "K")}) ; log S = log C + Z log A`,
        speechText: "Logistic growth dN by dt equals r N times K minus N by K. Species area relation log S equals log C plus Z log A.",
        siUnit: "Lindeman 10% Energy Law · Z = 0.1–0.2 (continents: 0.6–1.2) · India: 8.1% global biodiversity",
        vviTipEn: "Key Years: Chipko (1974), EPA (1986), Montreal Protocol (1987), Earth Summit Rio (1992).",
        vviTipHi: "महत्वपूर्ण वर्ष: चिपको (1974), पर्यावरण संरक्षण अधिनियम (1986), मॉन्ट्रियल प्रोटोकॉल (1987), रियो (1992)।"
      }
    ],
    mathematics: [
      {
        id: "math-itf",
        unitId: "u1",
        unitLabelEn: "Unit 1: Relations & Inverse Trig",
        unitLabelHi: "इकाई 1: संबंध, फलन व प्रतिलोम त्रिकोणमिति",
        chapterTag: "Ch 1–2",
        nameEn: "Inverse Trigonometric Core Identities",
        nameHi: "प्रतिलोम त्रिकोणमितीय मुख्य सर्वसमिकाएँ",
        lhsHtml: `sin<sup>−1</sup>x + cos<sup>−1</sup>x ; tan<sup>−1</sup>x + tan<sup>−1</sup>y`,
        op: "=",
        rhsHtml: `${FRAC("π", "2")} ; tan<sup>−1</sup>(${FRAC("x + y", "1 − xy")}) (xy &lt; 1)`,
        speechText: "sin inverse x plus cos inverse x equals pi by 2. tan inverse x plus tan inverse y equals tan inverse x plus y divided by 1 minus x y.",
        siUnit: "2tan⁻¹x = sin⁻¹(2x/(1+x²)) = cos⁻¹((1−x²)/(1+x²)) = tan⁻¹(2x/(1−x²))",
        vviTipEn: "Principal branch of sin⁻¹x is [−π/2, π/2] and cos⁻¹x is [0, π] — 100% BSEB MCQ.",
        vviTipHi: "sin⁻¹x का मुख्य मान शाखा [−π/2, π/2] तथा cos⁻¹x का [0, π] बार-बार पूछा जाता है।"
      },
      {
        id: "math-det",
        unitId: "u2",
        unitLabelEn: "Unit 2: Matrices & Determinants",
        unitLabelHi: "इकाई 2: आव्यूह व सारणिक",
        chapterTag: "Ch 3–4",
        nameEn: "Inverse, Adjoint & Determinant Properties",
        nameHi: "व्युत्क्रम, सहखंडज व सारणिक गुणधर्म",
        lhsHtml: `A<sup>−1</sup> ; |adj A| ; |kA|`,
        op: "=",
        rhsHtml: `${FRAC("1", "|A|")} adj(A) ; |A|<sup>n−1</sup> ; k<sup>n</sup>|A|`,
        speechText: "A inverse equals 1 over determinant A times adjoint A. Determinant of adjoint A equals determinant A to the power n minus 1. Determinant of k A equals k to the n times determinant A.",
        siUnit: "A·adj(A) = |A|·Iₙ · (AB)⁻¹ = B⁻¹A⁻¹ · (AB)ᵀ = BᵀAᵀ",
        vviTipEn: "Matrix is singular iff |A| = 0; Skew-symmetric matrix has aᵢᵢ = 0 and Aᵀ = −A.",
        vviTipHi: "अव्युत्क्रमणीय आव्यूह में |A| = 0; विषम सममित आव्यूह में विकर्ण अवयव 0 होते हैं।"
      },
      {
        id: "math-diff",
        unitId: "u3",
        unitLabelEn: "Unit 3: Calculus (Diff. & Int.)",
        unitLabelHi: "इकाई 3: कलन (अवकलन व समाकलन)",
        chapterTag: "Ch 5–6",
        nameEn: "Key Derivatives & Chain / Parametric Rules",
        nameHi: "मुख्य अवकलज व प्राचलिक नियम",
        lhsHtml: `${FRAC("d", "dx")}(tan<sup>−1</sup>x) ; ${FRAC("d", "dx")}(a<sup>x</sup>) ; ${FRAC("dy", "dx")}`,
        op: "=",
        rhsHtml: `${FRAC("1", "1 + x<sup>2</sup>")} ; a<sup>x</sup> log<sub>e</sub>a ; ${FRAC("dy/dt", "dx/dt")}`,
        speechText: "Derivative of tan inverse x is 1 over 1 plus x squared. Derivative of a to the x is a to the x log a.",
        siUnit: "d/dx(sin⁻¹x) = 1/√(1−x²) · d/dx(sec⁻¹x) = 1/(|x|√(x²−1))",
        vviTipEn: "Maxima at f′(c)=0 & f″(c)<0; Minima at f′(c)=0 & f″(c)>0.",
        vviTipHi: "उच्चिष्ठ के लिए f′(c)=0, f″(c)<0 तथा निम्निष्ठ के लिए f″(c)>0।"
      },
      {
        id: "math-int",
        unitId: "u3",
        unitLabelEn: "Unit 3: Calculus (Diff. & Int.)",
        unitLabelHi: "इकाई 3: कलन (अवकलन व समाकलन)",
        chapterTag: "Ch 7",
        nameEn: "Standard Integrals, By Parts & King Property",
        nameHi: "मानक समाकल, खंडशः व निश्चित समाकलन गुण",
        lhsHtml: `∫ e<sup>x</sup>[f(x) + f′(x)]dx ; ∫<sub>0</sub><sup>a</sup> f(x)dx`,
        op: "=",
        rhsHtml: `e<sup>x</sup>f(x) + C ; ∫<sub>0</sub><sup>a</sup> f(a − x)dx`,
        speechText: "Integral of e to the x times f x plus f prime x equals e to the x f x plus C. Definite integral from 0 to a of f x equals integral from 0 to a of f of a minus x.",
        siUnit: "∫ dx/(x²+a²) = (1/a)tan⁻¹(x/a)+C · ∫ dx/√(a²−x²) = sin⁻¹(x/a)+C · ILATE rule",
        vviTipEn: "If f(−x) = −f(x) (odd), ∫₋ₐᵃ f(x)dx = 0; if even, = 2∫₀ᵃ f(x)dx (BSEB 5M favorite!).",
        vviTipHi: "विषम फलन के लिए ∫₋ₐᵃ f(x)dx = 0 तथा सम फलन के लिए 2∫₀ᵃ f(x)dx (5 अंक VVI)।"
      },
      {
        id: "math-de",
        unitId: "u3",
        unitLabelEn: "Unit 3: Calculus (Diff. & Int.)",
        unitLabelHi: "इकाई 3: कलन (अवकलन व समाकलन)",
        chapterTag: "Ch 9",
        nameEn: "Linear Differential Equation & Integrating Factor",
        nameHi: "रैखिक अवकल समीकरण व समाकलन गुणांक (IF)",
        lhsHtml: `${FRAC("dy", "dx")} + Py = Q ⇒ IF`,
        op: "=",
        rhsHtml: `e<sup>∫P dx</sup> ; Solution: y·(IF) = ∫ Q·(IF) dx + C`,
        speechText: "For dy by dx plus P y equals Q, Integrating Factor equals e to the integral P dx, and solution is y times IF equals integral Q times IF dx plus C.",
        siUnit: "Order = highest derivative · Degree = power of highest derivative (polynomial)",
        vviTipEn: "Degree is NOT defined if derivative is inside sin(dy/dx), log(dy/dx), or e^(dy/dx).",
        vviTipHi: "sin(dy/dx) या e^(dy/dx) होने पर अवकल समीकरण की घात (Degree) परिभाषित नहीं होती।"
      },
      {
        id: "math-vec",
        unitId: "u4",
        unitLabelEn: "Unit 4: Vectors & 3D Geometry",
        unitLabelHi: "इकाई 4: सदिश व त्रिविमीय ज्यामिति",
        chapterTag: "Ch 10",
        nameEn: "Dot Product, Cross Product & Projection",
        nameHi: "अदिश गुणनफल, सदिश गुणनफल व प्रक्षेप",
        lhsHtml: `${V("a")}·${V("b")} ; |${V("a")} × ${V("b")}| ; Proj<sub>b</sub>(${V("a")})`,
        op: "=",
        rhsHtml: `|${V("a")}||${V("b")}|cosθ ; |${V("a")}||${V("b")}|sinθ ; ${FRAC(V("a") + "·" + V("b"), "|" + V("b") + "|")}`,
        speechText: "a dot b equals mod a mod b cos theta. Magnitude of a cross b equals mod a mod b sin theta. Projection of a on b equals a dot b divided by mod b.",
        siUnit: "î·î = ĵ·ĵ = k̂·k̂ = 1 · î×ĵ = k̂ · Area of △ = ½|a×b|",
        vviTipEn: "Perpendicular vectors: a·b = 0 · Parallel/Collinear vectors: a×b = 0.",
        vviTipHi: "लंबवत सदिश के लिए a·b = 0 तथा समांतर/संरेख सदिश के लिए a×b = 0 होता है।"
      },
      {
        id: "math-3d",
        unitId: "u4",
        unitLabelEn: "Unit 4: Vectors & 3D Geometry",
        unitLabelHi: "इकाई 4: सदिश व त्रिविमीय ज्यामिति",
        chapterTag: "Ch 11",
        nameEn: "Direction Cosines & Shortest Distance (Skew Lines)",
        nameHi: "दिक्-कोसाइन व विषमतलीय रेखाओं की न्यूनतम दूरी",
        lhsHtml: `l<sup>2</sup> + m<sup>2</sup> + n<sup>2</sup> ; d`,
        op: "=",
        rhsHtml: `1 ; ${FRAC("|(" + V("b") + "<sub>1</sub> × " + V("b") + "<sub>2</sub>)·(" + V("a") + "<sub>2</sub> − " + V("a") + "<sub>1</sub>)|", "|" + V("b") + "<sub>1</sub> × " + V("b") + "<sub>2</sub>|")}`,
        speechText: "Sum of squares of direction cosines l squared plus m squared plus n squared equals 1. Shortest distance between skew lines equals mod of b1 cross b2 dot a2 minus a1 over mod b1 cross b2.",
        siUnit: "cosθ = |a₁a₂ + b₁b₂ + c₁c₂| / (√Σa₁² · √Σa₂²)",
        vviTipEn: "Shortest distance between skew lines is a guaranteed 5-mark question in BSEB Maths!",
        vviTipHi: "विषमतलीय रेखाओं के बीच की न्यूनतम दूरी BSEB गणित में 5 अंक का सबसे प्रमुख प्रश्न है।"
      },
      {
        id: "math-prob",
        unitId: "u6",
        unitLabelEn: "Unit 6: Probability",
        unitLabelHi: "इकाई 6: प्रायिकता",
        chapterTag: "Ch 13",
        nameEn: "Conditional Probability, Bayes' Theorem & Binomial",
        nameHi: "सप्रतिबंध प्रायिकता, बेज़ प्रमेय व द्विपद बंटन",
        lhsHtml: `P(A|B) ; P(E<sub>i</sub>|A)`,
        op: "=",
        rhsHtml: `${FRAC("P(A ∩ B)", "P(B)")} ; ${FRAC("P(E<sub>i</sub>)·P(A|E<sub>i</sub>)", "Σ P(E<sub>k</sub>)·P(A|E<sub>k</sub>)")}`,
        speechText: "Conditional probability P of A given B equals P of A intersection B divided by P of B. Independent events satisfy P A intersection B equals P A times P B.",
        siUnit: "Independent: P(A∩B) = P(A)·P(B) · Binomial: Mean = np, Var = npq",
        vviTipEn: "Always check P(A∪B) = P(A) + P(B) − P(A∩B) and ΣP(Xᵢ) = 1.",
        vviTipHi: "स्वतंत्र घटनाओं के लिए P(A∩B) = P(A)·P(B) तथा ΣP(Xᵢ) = 1 हमेशा जाँचें।"
      }
    ]
  };
  function splitFormulaExpression(raw) {
    const clean = String(raw || "").replace(/\s+/g, " ").trim();
    const arrowMatch = clean.match(/^(.{2,90}?)\s*(→|⇒|⇌|⟶)\s*(.+)$/);
    if (arrowMatch) {
      return { lhs: arrowMatch[1].trim(), op: arrowMatch[2], rhs: arrowMatch[3].trim() };
    }
    const eqMatch = clean.match(/^(.{1,80}?)\s*(=|∝|≈)\s*(.+)$/);
    if (eqMatch) {
      return { lhs: eqMatch[1].trim(), op: eqMatch[2], rhs: eqMatch[3].trim() };
    }
    const colonMatch = clean.match(/^(.{2,80}?)\s*[:：–—-]\s*(.+)$/);
    if (colonMatch) {
      return { lhs: colonMatch[1].trim(), op: ":", rhs: colonMatch[2].trim() };
    }
    const words = clean.split(" ");
    if (words.length > 4) {
      return {
        lhs: words.slice(0, 3).join(" "),
        op: "→",
        rhs: words.slice(3).join(" ")
      };
    }
    return { lhs: "Key Fact", op: ":", rhs: clean };
  }
  function capturePdfScrollState() {
    const scroller = document.querySelector(".inapp-pdf-page-scroll") || document.getElementById("inAppPdfStage");
    return {
      top: scroller ? scroller.scrollTop : 0,
      left: scroller ? scroller.scrollLeft : 0
    };
  }
  function restorePdfScrollState(pos) {
    if (pos.top <= 0 && pos.left <= 0) return;
    const scroller = document.querySelector(".inapp-pdf-page-scroll") || document.getElementById("inAppPdfStage");
    if (scroller) {
      scroller.scrollTop = pos.top;
      scroller.scrollLeft = pos.left;
    }
  }
  function renderPreservingPdfScroll(adapter) {
    const pos = capturePdfScrollState();
    adapter.render();
    restorePdfScrollState(pos);
  }
  function closeInAppPdfViewerShared(adapter) {
    const current = adapter.getViewer();
    if (!current) return;
    if (current.blobUrl) {
      try {
        URL.revokeObjectURL(current.blobUrl);
      } catch {
      }
    }
    try {
      adapter.getBridge()?.closeEbookPdfSession?.();
    } catch {
    }
    adapter.setViewer(null);
    adapter.render();
  }
  function renderNativePdfPageShared(adapter, pageIndex, zoom) {
    const viewer = adapter.getViewer();
    if (!viewer || viewer.mode !== "native") return;
    const bridge = adapter.getBridge();
    if (!bridge || typeof bridge.renderEbookPdfPage !== "function") return;
    const samePage = viewer.currentPage === Math.max(0, Math.min(Math.max(0, viewer.pageCount - 1), pageIndex));
    const pos = samePage ? capturePdfScrollState() : { top: 0, left: 0 };
    const safePage = Math.max(0, Math.min(Math.max(0, viewer.pageCount - 1), pageIndex));
    const safeZoom = Math.max(1, Math.min(3, Math.round(zoom * 100) / 100));
    viewer.currentPage = safePage;
    viewer.zoom = safeZoom;
    viewer.loading = true;
    viewer.error = "";
    adapter.render();
    if (samePage) restorePdfScrollState(pos);
    window.setTimeout(() => {
      const active = adapter.getViewer();
      if (!active || active.ebookId !== viewer.ebookId) return;
      try {
        let raw;
        try {
          raw = bridge.renderEbookPdfPage(active.ebookId, safePage, safeZoom, active.nightMode);
        } catch {
          raw = bridge.renderEbookPdfPage(active.ebookId, safePage, safeZoom);
        }
        const res = JSON.parse(raw || "{}");
        if (res.ok && res.dataUrl) {
          active.pageDataUrl = res.dataUrl;
          if (typeof res.pageCount === "number" && res.pageCount > 0) active.pageCount = res.pageCount;
          active.loading = false;
          active.error = "";
        } else {
          active.loading = false;
          active.error = res.error || adapter.t("Could not render PDF page.", "PDF पेज लोड नहीं हो सका।");
        }
      } catch {
        active.loading = false;
        active.error = adapter.t("PDF renderer unavailable for this file.", "इस फ़ाइल के लिए PDF रेंडरर उपलब्ध नहीं है।");
      }
      adapter.render();
      if (samePage) restorePdfScrollState(pos);
    }, 16);
  }
  async function openInAppPdfViewerShared(adapter, ebookId, title, url) {
    const prev = adapter.getViewer();
    if (prev?.blobUrl) {
      try {
        URL.revokeObjectURL(prev.blobUrl);
      } catch {
      }
    }
    const safeTitle = String(title || "").trim() || String(ebookId || "").replace(/_/g, " ");
    const isCurrentlyDark = adapter.isNightDefault();
    const bridge = adapter.getBridge();
    if (bridge && typeof bridge.openEbookPdfSession === "function" && typeof bridge.renderEbookPdfPage === "function") {
      try {
        const sessionRaw = bridge.openEbookPdfSession(ebookId);
        const session = JSON.parse(sessionRaw || "{}");
        if (session.ok && Number(session.pageCount || 0) > 0) {
          adapter.setViewer({
            ebookId,
            title: safeTitle,
            url: url || "",
            mode: "native",
            pageCount: Number(session.pageCount || 1),
            currentPage: 0,
            zoom: 1,
            nightMode: isCurrentlyDark,
            fitWidth: true,
            chromeVisible: true,
            loading: true,
            pageDataUrl: "",
            blobUrl: "",
            error: ""
          });
          renderNativePdfPageShared(adapter, 0, 1);
          return;
        }
      } catch {
      }
      if (typeof bridge.openDownloadedEbook === "function") {
        try {
          if (bridge.openDownloadedEbook(ebookId)) return;
        } catch {
        }
      }
    }
    const cleanUrl = adapter.sanitizeUrl ? adapter.sanitizeUrl(url) : sanitizeHttpUrl(url, "");
    adapter.setViewer({
      ebookId,
      title: safeTitle,
      url: cleanUrl,
      mode: "web_iframe",
      pageCount: 1,
      currentPage: 0,
      zoom: 1,
      nightMode: isCurrentlyDark,
      fitWidth: true,
      chromeVisible: true,
      loading: Boolean(cleanUrl),
      pageDataUrl: "",
      blobUrl: "",
      error: cleanUrl ? "" : adapter.t("PDF source URL missing.", "PDF लिंक उपलब्ध नहीं है।")
    });
    adapter.render();
    if (!cleanUrl) return;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 25e3) : null;
    try {
      const resp = await fetch(cleanUrl, { mode: "cors", ...ctrl ? { signal: ctrl.signal } : {} });
      if (resp.ok) {
        const contentLen = Number(resp.headers.get("content-length") || 0);
        if (contentLen > 50 * 1024 * 1024) {
          throw new Error("PDF exceeds 50 MB size limit.");
        }
        const blob = await resp.blob();
        if (blob.size > 50 * 1024 * 1024) {
          throw new Error("PDF exceeds 50 MB size limit.");
        }
        const cur2 = adapter.getViewer();
        if (blob.size > 512 && cur2 && cur2.ebookId === ebookId) {
          const blobUrl = URL.createObjectURL(blob);
          cur2.mode = "web_blob";
          cur2.blobUrl = blobUrl;
          cur2.loading = false;
          adapter.render();
          return;
        }
      }
    } catch {
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
    const cur = adapter.getViewer();
    if (cur && cur.ebookId === ebookId) {
      cur.mode = "web_iframe";
      cur.loading = false;
      adapter.render();
    }
  }
  function renderInAppPdfModalHtmlShared(v, t) {
    if (!v) return "";
    const zoomPct = Math.round(v.zoom * 100);
    const isNative = v.mode === "native";
    const canStepPage = isNative || v.mode === "web_blob";
    const prevDisabled = !canStepPage || v.currentPage <= 0;
    const nextDisabled = !canStepPage || isNative && v.currentPage >= v.pageCount - 1;
    const zoomOutDisabled = v.zoom <= 1;
    const zoomInDisabled = v.zoom >= 3;
    const iframeSrc = v.mode === "web_blob" && v.blobUrl ? `${v.blobUrl}#toolbar=1&navpanes=0&page=${v.currentPage + 1}` : v.url ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(v.url)}` : "";
    return `
    <div class="modal-backdrop inapp-pdf-backdrop" id="inAppPdfBackdrop" role="dialog" aria-modal="true" aria-label="${escAttr(v.title)}">
      <div class="inapp-pdf-shell ${v.nightMode ? "is-night" : ""} ${!v.chromeVisible && !v.error ? "pdf-chrome-hidden-shell" : ""}">
        <div class="inapp-pdf-topbar">
          <button type="button" class="inapp-pdf-back-btn" id="btnCloseInAppPdf" aria-label="${t("Back", "वापस")}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="inapp-pdf-title">${esc(v.title)}</div>
          <div class="inapp-pdf-top-actions">
            <div class="inapp-pdf-seg" role="group" aria-label="${t("Day / Night", "डे / नाइट")}">
              <button type="button" class="inapp-pdf-seg-btn ${!v.nightMode ? "active" : ""}" id="btnPdfDay">☀️ ${t("Day", "डे")}</button>
              <button type="button" class="inapp-pdf-seg-btn ${v.nightMode ? "active" : ""}" id="btnPdfNight">🌙 ${t("Night", "नाइट")}</button>
            </div>
            <button type="button" class="inapp-pdf-fit-btn ${v.fitWidth ? "active" : ""}" id="btnPdfFitWidth" title="${t("Fit Width", "Fit Width")}">↔ ${t("Fit Width", "Fit Width")}</button>
          </div>
        </div>

        <div class="inapp-pdf-stage ${v.nightMode ? "is-night" : ""}" id="inAppPdfStage">
          ${v.error ? `<div class="inapp-pdf-state-card">
                   <div style="font-size:24px;">📄</div>
                   <div style="font-weight:800;margin-top:6px;">${esc(v.error)}</div>
                 </div>` : isNative ? v.loading && !v.pageDataUrl ? `<div class="inapp-pdf-state-card">${t("Rendering NCERT PDF page…", "NCERT PDF पेज लोड हो रहा है…")}</div>` : `<div class="inapp-pdf-page-scroll">
                       <img
                         src="${escAttr(v.pageDataUrl)}"
                         alt="${escAttr(v.title)} — ${t("Page", "पृष्ठ")} ${v.currentPage + 1}"
                         class="inapp-pdf-page-img"
                         style="width:${v.fitWidth ? 100 : zoomPct}%;"
                       />
                     </div>` : v.loading ? `<div class="inapp-pdf-state-card">${t("Opening NCERT PDF inside app…", "ऐप के अंदर NCERT PDF खुल रहा है…")}</div>` : `<iframe
                       src="${escAttr(iframeSrc)}"
                       title="${escAttr(v.title)}"
                       class="inapp-pdf-iframe ${v.nightMode ? "is-inverted" : ""}"
                       style="${v.fitWidth ? "" : `transform:scale(${v.zoom.toFixed(2)});transform-origin:top left;`}"
                       sandbox="allow-scripts allow-forms"
                     ></iframe>`}
        </div>

        <div class="inapp-pdf-bottom-pill">
          <button type="button" class="pdf-pill-btn" id="btnPdfPrevPage" ${prevDisabled ? "disabled" : ""} aria-label="${t("Previous Page", "पिछला पेज")}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button type="button" class="pdf-pill-page" id="btnPdfPageJumpBtn" title="${t("Tap to jump to page", "पेज पर जाएँ")}"><span class="tabular-nums">${t("Page", "पेज")} ${v.currentPage + 1} / ${isNative ? v.pageCount : "PDF"}</span></button>
          ${canStepPage ? `<input
                   type="number"
                   id="inputPdfPageJump"
                   class="inapp-pdf-page-input"
                   min="1"
                   ${isNative ? `max="${Math.max(1, v.pageCount)}"` : ""}
                   value="${v.currentPage + 1}"
                   aria-label="${t("Jump to page", "पेज नंबर")}"
                 />` : ""}
          ${isNative ? `<input type="range" id="inputPdfPageScrub" class="pdf-scrub" min="1" max="${Math.max(1, v.pageCount)}" value="${v.currentPage + 1}" aria-label="${t("Scrub pages", "पेज स्क्रब करें")}" />` : ""}
          <button type="button" class="pdf-pill-btn" id="btnPdfNextPage" ${nextDisabled ? "disabled" : ""} aria-label="${t("Next Page", "अगला पेज")}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <span class="pdf-pill-divider"></span>
          <button type="button" class="pdf-pill-btn" id="btnPdfZoomOut" ${zoomOutDisabled ? "disabled" : ""} aria-label="${t("Zoom Out", "ज़ूम कम करें")}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>
          <button type="button" class="pdf-pill-zoomval tabular-nums" id="btnPdfZoomReset" title="${t("Reset zoom to 100%", "ज़ूम 100% रीसेट करें")}">${zoomPct}%</button>
          <button type="button" class="pdf-pill-btn" id="btnPdfZoomIn" ${zoomInDisabled ? "disabled" : ""} aria-label="${t("Zoom In", "ज़ूम बढ़ाएँ")}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>
    </div>
  `;
  }
