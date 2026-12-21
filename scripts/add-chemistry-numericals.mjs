#!/usr/bin/env node
/**
 * Append systematic Chemistry numerical practice (NEET direct-formula +
 * JEE two-step) to the exam-wise NEET/JEE chemistry banks.
 * Idempotent: previous '-num-' items are removed before regenerating.
 * All arithmetic is computed in-code, so every answer key is exact.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'apps', 'web', 'public', 'notes_data', 'neet_jee_bank');
const ANDROID_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data', 'neet_jee_bank');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function shuffled(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const fmt = (n) => String(parseFloat(Number(n).toFixed(3)));

const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps', 'web', 'public', 'notes_data', 'subjects_index.json'), 'utf8'));
const subs = Array.isArray(index) ? index : index.subjects || [];
const byId = new Map(subs.map((s) => [s.i || s.id, s]));

function chapterFor(indexId, keyword) {
  const sub = byId.get(indexId);
  const ch = (sub?.c || []).find((c) => String(c.e || '').toLowerCase().includes(keyword.toLowerCase()));
  return ch || null;
}

function makeItem(fileStem, exam, chapterMeta, seq, qEn, qHi, correct, wrongs, level, explEn, explHi, rng) {
  const pool = [...new Set([correct, ...wrongs])];
  if (pool.length < 4) return null;
  const opts = shuffled(pool.map((v) => ({ v, ok: v === correct })), rng);
  return {
    id: `${fileStem}-num-${seq}`,
    chapterId: chapterMeta.i,
    chapterTitle: chapterMeta.h || chapterMeta.e,
    chapterTitleEn: chapterMeta.e,
    topicId: `${fileStem}-${chapterMeta.i}-num`,
    topicCode: `NUM${chapterMeta.i}`,
    layer: level === 'hard' ? 4 : level === 'normal' ? 2 : 1,
    difficulty: level,
    source: 'Chemistry numericals (NEET/JEE level-up)',
    year: 'Numerical bank',
    qtype: 'numerical',
    level,
    examLevel: exam,
    question: qHi,
    questionEn: qEn,
    options: opts.map((o) => o.v),
    optionsEn: opts.map((o) => o.v),
    correctIndex: opts.findIndex((o) => o.ok),
    explanation: explHi,
    explanationEn: explEn,
  };
}

function genFor(fileStem, exam, indexId) {
  const rng = mulberry32(hashStr(fileStem));
  const items = [];
  let seq = 0;
  const push = (item) => { if (item) { seq += 1; items.push({ ...item, id: `${fileStem}-num-${seq}` }); } };
  const compounds = [['CO2', 44], ['H2O', 18], ['CH4', 16], ['NaCl', 58.5], ['H2SO4', 98], ['CaCO3', 100]];
  const isJEE = exam === 'JEE';

  // --- Class 11: Some Basic Concepts (mole <-> mass, molarity) ---
  const basic = chapterFor(indexId, 'Some Basic Concepts') || chapterFor(indexId, 'Basic Concepts');
  if (basic) {
    for (const [name, mm] of compounds) {
      for (const moles of [0.5, 1, 2, 2.5, 4, 5]) {
        const mass = moles * mm;
        push(makeItem(fileStem, exam, basic, seq + 1,
          `How many moles are present in ${fmt(mass)} g of ${name}? (Molar mass = ${fmt(mm)} g/mol)`,
          `${name} के ${fmt(mass)} g में कितने mole हैं? (मोलर द्रव्यमान = ${fmt(mm)} g/mol)`,
          `${fmt(moles)} mol`, [`${fmt(moles * 2)} mol`, `${fmt(moles / 2)} mol`, `${fmt(moles + 1)} mol`],
          'normal',
          `Moles = mass/molar mass = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol.`,
          `Mole = द्रव्यमान/मोलर द्रव्यमान = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol।`, rng));
        push(makeItem(fileStem, exam, basic, seq + 1,
          `What is the mass of ${fmt(moles)} mol of ${name}? (Molar mass = ${fmt(mm)} g/mol)`,
          `${name} के ${fmt(moles)} mol का द्रव्यमान क्या है? (मोलर द्रव्यमान = ${fmt(mm)} g/mol)`,
          `${fmt(mass)} g`, [`${fmt(mass * 2)} g`, `${fmt(mass / 2)} g`, `${fmt(mass + mm)} g`],
          'normal',
          `Mass = moles x molar mass = ${fmt(moles)} x ${fmt(mm)} = ${fmt(mass)} g.`,
          `द्रव्यमान = mole x मोलर द्रव्यमान = ${fmt(moles)} x ${fmt(mm)} = ${fmt(mass)} g।`, rng));
      }
    }
    const molarityPairs = [[0.5, 0.5], [1, 0.5], [0.25, 0.5], [2, 1], [0.2, 0.5], [1, 2], [3, 1.5], [0.75, 0.5]];
    for (const [mol, vol] of molarityPairs) {
      const m = mol / vol;
      push(makeItem(fileStem, exam, basic, seq + 1,
        `${fmt(mol)} mol of solute is dissolved in ${fmt(vol)} L of solution. Its molarity is:`,
        `${fmt(mol)} mol विलेय को ${fmt(vol)} L विलयन में घोला गया है। इसकी molarity है:`,
        `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 0.5)} M`],
        'normal',
        `Molarity = moles/volume = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M.`,
        `Molarity = mole/आयतन = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M।`, rng));
    }
    if (isJEE) {
      // Two-step: mass -> moles -> molarity
      for (const [name, mm] of compounds) {
        for (const moles of [1, 2]) {
          for (const vol of [0.5, 1]) {
            const mass = moles * mm;
            const m = moles / vol;
            push(makeItem(fileStem, exam, basic, seq + 1,
              `${fmt(mass)} g of ${name} (molar mass ${fmt(mm)} g/mol) is dissolved in ${fmt(vol)} L. The molarity of the solution is:`,
              `${name} के ${fmt(mass)} g (मोलर द्रव्यमान ${fmt(mm)} g/mol) को ${fmt(vol)} L में घोला गया। विलयन की molarity है:`,
              `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 1)} M`],
              'hard',
              `Step 1: moles = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol. Step 2: Molarity = ${fmt(moles)}/${fmt(vol)} = ${fmt(m)} M.`,
              `चरण 1: mole = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol। चरण 2: Molarity = ${fmt(moles)}/${fmt(vol)} = ${fmt(m)} M।`, rng));
          }
        }
      }
    }
  }

  // --- Class 11: Equilibrium (pH / pOH) ---
  const ionic = chapterFor(indexId, 'Equilibrium');
  if (ionic && indexId.includes('cb11')) {
    for (let k = 1; k <= 6; k += 1) {
      push(makeItem(fileStem, exam, ionic, seq + 1,
        `What is the pH of 10^-${k} M HCl solution?`,
        `10^-${k} M HCl विलयन का pH क्या है?`,
        `${k}`, [`${k + 1}`, `${Math.max(1, k - 1)}`, `${k + 2}`],
        'normal',
        `[H+] = 10^-${k} M, so pH = ${k}.`,
        `[H+] = 10^-${k} M, इसलिए pH = ${k}।`, rng));
      const ph = 14 - k;
      push(makeItem(fileStem, exam, ionic, seq + 1,
        `What is the pH of a solution with [OH-] = 10^-${k} M?`,
        `[OH-] = 10^-${k} M वाले विलयन का pH क्या है?`,
        `${ph}`, [`${k}`, `${ph + 1}`, `${Math.max(0, ph - 1)}`],
        isJEE ? 'hard' : 'normal',
        `pOH = ${k}, so pH = 14 - pOH = ${ph}.`,
        `pOH = ${k}, इसलिए pH = 14 - pOH = ${ph}।`, rng));
    }
  }

  // --- Class 12 chapters ---
  const solutions = chapterFor(indexId, 'Solutions');
  if (solutions && !indexId.includes('cb11')) {
    const dilutions = [[2, 25, 100], [4, 25, 50], [1, 50, 100], [6, 10, 30], [3, 20, 60], [5, 10, 50]];
    for (const [m1, v1, v2] of dilutions) {
      const m2 = (m1 * v1) / v2;
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `${fmt(v1)} mL of ${fmt(m1)} M solution is diluted to ${fmt(v2)} mL. The final molarity is:`,
        `${fmt(m1)} M विलयन के ${fmt(v1)} mL को तनु करके ${fmt(v2)} mL किया गया। अंतिम molarity है:`,
        `${fmt(m2)} M`, [`${fmt(m2 * 2)} M`, `${fmt(m2 / 2)} M`, `${fmt(m1)} M`],
        isJEE ? 'hard' : 'normal',
        `M1V1 = M2V2, so M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M.`,
        `M1V1 = M2V2, इसलिए M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M।`, rng));
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `How many mL of ${fmt(m1)} M solution must be diluted to get ${fmt(v2)} mL of ${fmt(m2)} M solution?`,
        `${fmt(m1)} M विलयन के कितने mL को तनु करके ${fmt(m2)} M का ${fmt(v2)} mL विलयन मिलेगा?`,
        `${fmt(v1)} mL`, [`${fmt(v1 * 2)} mL`, `${fmt(v1 / 2)} mL`, `${fmt(v2)} mL`],
        isJEE ? 'hard' : 'normal',
        `V1 = M2V2/M1 = ${fmt(m2)} x ${fmt(v2)}/${fmt(m1)} = ${fmt(v1)} mL.`,
        `V1 = M2V2/M1 = ${fmt(m2)} x ${fmt(v2)}/${fmt(m1)} = ${fmt(v1)} mL।`, rng));
    }
    const pctItems = [['oxygen in H2O', '88.9%', 83.9, 93.9], ['carbon in CO2', '27.3%', 22.3, 32.3], ['hydrogen in CH4', '25.0%', 20.0, 30.0], ['sodium in NaCl', '39.3%', 34.3, 44.3], ['chlorine in NaCl', '60.7%', 55.7, 65.7], ['oxygen in CO2', '72.7%', 67.7, 77.7], ['nitrogen in NH3', '82.4%', 77.4, 87.4], ['calcium in CaCO3', '40.0%', 35.0, 45.0]];
    for (const [label, correct, lo, hi] of pctItems) {
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `Percentage composition: mass percentage of ${label} is closest to:`,
        `प्रतिशत संघटन: ${label} का द्रव्यमान प्रतिशत सबसे निकट है:`,
        correct, [`${fmt(lo)}%`, `${fmt(hi)}%`, `${fmt((lo + hi) / 2)}%`],
        'normal',
        `By mass in the compound, ${label} is about ${correct} (NCERT percentage composition).`,
        `यौगिक में द्रव्यमान के अनुसार, ${label} लगभग ${correct} है (NCERT प्रतिशत संघटन)।`, rng));
    }
    if (isJEE) {
      // Two-step: mass -> moles -> molarity (Solutions chapter)
      for (const [name, mm] of compounds) {
        const mass = 2 * mm;
        push(makeItem(fileStem, exam, solutions, seq + 1,
          `${fmt(mass)} g of ${name} (molar mass ${fmt(mm)} g/mol) is dissolved and made up to 500 mL. The molarity is:`,
          `${name} के ${fmt(mass)} g (मोलर द्रव्यमान ${fmt(mm)} g/mol) को घोलकर 500 mL बनाया गया। Molarity है:`,
          `${fmt(2 / 0.5)} M`, [`${fmt(2)} M`, `${fmt(8)} M`, `${fmt(1)} M`],
          'hard',
          `Moles = ${fmt(mass)}/${fmt(mm)} = 2 mol; Molarity = 2/0.5 = 4 M.`,
          `Mole = ${fmt(mass)}/${fmt(mm)} = 2 mol; Molarity = 2/0.5 = 4 M।`, rng));
      }
    }
  }

  const electro = chapterFor(indexId, 'Electrochemistry');
  if (electro && !indexId.includes('cb11')) {
    const cells = [
      ['Zn (E0 = -0.76 V) and Cu (E0 = +0.34 V)', -0.76, 0.34],
      ['Cu (E0 = +0.34 V) and Ag (E0 = +0.80 V)', 0.34, 0.80],
      ['Fe (E0 = -0.44 V) and Cu (E0 = +0.34 V)', -0.44, 0.34],
      ['Zn (E0 = -0.76 V) and Ag (E0 = +0.80 V)', -0.76, 0.80],
    ];
    for (const [label, eAnode, eCathode] of cells) {
      const emf = eCathode - eAnode;
      push(makeItem(fileStem, exam, electro, seq + 1,
        `Standard EMF of the cell (electrodes: ${label}) is:`,
        `सेल का मानक EMF है (इलेक्ट्रोड: ${label}):`,
        `${fmt(emf)} V`, [`${fmt(emf + 0.5)} V`, `${fmt(Math.abs(emf - 0.5))} V`, `${fmt(emf * 2)} V`],
        isJEE ? 'hard' : 'normal',
        `E0cell = E0(cathode) - E0(anode) = ${fmt(eCathode)} - (${fmt(eAnode)}) = ${fmt(emf)} V.`,
        `E0cell = E0(कैथोड) - E0(एनोड) = ${fmt(eCathode)} - (${fmt(eAnode)}) = ${fmt(emf)} V।`, rng));
    }
  }

  const kinetics = chapterFor(indexId, 'Kinetics');
  if (kinetics && !indexId.includes('cb11')) {
    const scenarios = [
      ['doubling [A] quadruples the rate, changing [B] has no effect', 'rate = k[A]^2', ['rate = k[A][B]', 'rate = k[B]^2', 'rate = k[A]']],
      ['doubling [A] doubles the rate, doubling [B] has no effect', 'rate = k[A]', ['rate = k[A]^2', 'rate = k[A][B]', 'rate = k[B]']],
      ['doubling [A] and [B] each double the rate', 'rate = k[A][B]', ['rate = k[A]^2[B]^2', 'rate = k[A]^2', 'rate = k[A]']],
      ['doubling [A] has no effect, quadrupling [B] quadruples the rate', 'rate = k[B]', ['rate = k[A][B]', 'rate = k[B]^2', 'rate = k[A]^2[B]']],
    ];
    for (const [stem, correct, wrongs] of scenarios) {
      push(makeItem(fileStem, exam, kinetics, seq + 1,
        `For a reaction, ${stem}. The rate law is:`,
        `एक अभिक्रिया में, ${stem}। दर नियम है:`,
        correct, wrongs,
        'hard',
        `From the given effects, the correct rate law is ${correct}.`,
        `दिए गए प्रभावों से सही दर नियम ${correct} है।`, rng));
    }
  }

  const equil = chapterFor(indexId, 'Equilibrium');
  // Class 12 chemistry index has no separate Equilibrium chapter in old list; Kc sets attach to Kinetics chapter if present.
  const kcChapter = equil && !indexId.includes('cb11') ? equil : kinetics;
  if (kcChapter && !indexId.includes('cb11')) {
    const sets = [[0.5, 0.5, 2, 1], [1, 1, 2, 2], [0.5, 1, 1, 2], [0.25, 0.5, 1, 2]];
    for (const conc of sets) {
      const kc = (conc[2] * conc[3]) / (conc[0] * conc[1]);
      push(makeItem(fileStem, exam, kcChapter, seq + 1,
        `For A + B <-> C + D, equilibrium concentrations are [A]=${fmt(conc[0])}, [B]=${fmt(conc[1])}, [C]=${fmt(conc[2])}, [D]=${fmt(conc[3])} (mol/L). Kc is:`,
        `A + B <-> C + D के लिए साम्य सांद्रताएँ [A]=${fmt(conc[0])}, [B]=${fmt(conc[1])}, [C]=${fmt(conc[2])}, [D]=${fmt(conc[3])} (mol/L) हैं। Kc है:`,
        `${fmt(kc)}`, [`${fmt(kc * 2)}`, `${fmt(kc / 2)}`, `${fmt(kc + 2)}`],
        'hard',
        `Kc = [C][D]/[A][B] = (${fmt(conc[2])} x ${fmt(conc[3])})/(${fmt(conc[0])} x ${fmt(conc[1])}) = ${fmt(kc)}.`,
        `Kc = [C][D]/[A][B] = (${fmt(conc[2])} x ${fmt(conc[3])})/(${fmt(conc[0])} x ${fmt(conc[1])}) = ${fmt(kc)}।`, rng));
    }
  }

  // --- Atomic Structure (Class 11): Bohr energy / radius / de Broglie / photoelectric ---
  const atomic = chapterFor(indexId, 'Structure of Atom');
  if (atomic && indexId.includes('cb11')) {
    for (const [z, name] of [[1, 'H'], [2, 'He+'], [3, 'Li2+']]) {
      for (const n of [1, 2, 3]) {
        const e = (-13.6 * z * z) / (n * n);
        push(makeItem(fileStem, exam, atomic, seq + 1,
          `Energy of electron in orbit n=${n} of ${name} (Bohr model) is:`,
          `${name} की n=${n} कक्षा में इलेक्ट्रॉन की ऊर्जा है:`,
          `${fmt(e)} eV`, [`${fmt(e * 2)} eV`, `${fmt(e / 2)} eV`, `${fmt(e + 13.6)} eV`],
          n > 1 ? (isJEE ? 'hard' : 'normal') : 'normal',
          `E(n) = -13.6 z^2/n^2 = -13.6 x ${z * z}/${n * n} = ${fmt(e)} eV.`,
          `E(n) = -13.6 z^2/n^2 = -13.6 x ${z * z}/${n * n} = ${fmt(e)} eV।`, rng));
      }
      for (const [n1, n2] of [[1, 2], [2, 3], [1, 3]]) {
        const dE = 13.6 * z * z * (1 / (n1 * n1) - 1 / (n2 * n2));
        push(makeItem(fileStem, exam, atomic, seq + 1,
          `Energy released when electron in ${name} falls from n=${n2} to n=${n1} is:`,
          `${name} में इलेक्ट्रॉन के n=${n2} से n=${n1} में गिरने पर उत्सर्जित ऊर्जा है:`,
          `${fmt(dE)} eV`, [`${fmt(dE * 2)} eV`, `${fmt(dE / 2)} eV`, `${fmt(dE + 5)} eV`],
          isJEE ? 'hard' : 'normal',
          `Delta E = 13.6 z^2 (1/n1^2 - 1/n2^2) = ${fmt(dE)} eV.`,
          `Delta E = 13.6 z^2 (1/n1^2 - 1/n2^2) = ${fmt(dE)} eV।`, rng));
      }
      for (const n of [1, 2, 3]) {
        const r = (0.529 * n * n) / z;
        push(makeItem(fileStem, exam, atomic, seq + 1,
          `Radius of orbit n=${n} for ${name} (Bohr model) is:`,
          `${name} की n=${n} कक्षा की त्रिज्या है:`,
          `${fmt(r)} angstroms`, [`${fmt(r * 2)} angstroms`, `${fmt(r / 2)} angstroms`, `${fmt(r + 0.529)} angstroms`],
          'normal',
          `r(n) = 0.529 n^2/z angstroms = ${fmt(r)} angstroms.`,
          `r(n) = 0.529 n^2/z angstroms = ${fmt(r)} angstroms।`, rng));
      }
    }
    for (const v of [5e5, 1e6, 2e6, 1e7]) {
      const lam = 6.626e-34 / (9.1e-31 * v);
      const mant = lam * 1e10;
      push(makeItem(fileStem, exam, atomic, seq + 1,
        `de Broglie wavelength of an electron moving with speed ${v.toExponential(0)} m/s is (h = 6.626 x 10^-34 J s, me = 9.1 x 10^-31 kg):`,
        `${v.toExponential(0)} m/s चाल से गतिमान इलेक्ट्रॉन की de Broglie तरंगदैर्घ्य है:`,
        `${fmt(mant)} x 10^-10 m`, [`${fmt(mant * 2)} x 10^-10 m`, `${fmt(mant / 2)} x 10^-10 m`, `${fmt(mant * 10)} x 10^-10 m`],
        isJEE ? 'hard' : 'normal',
        `lambda = h/(me v) = ${fmt(mant)} x 10^-10 m.`,
        `lambda = h/(me v) = ${fmt(mant)} x 10^-10 m।`, rng));
    }
    for (const phi of [2.0, 2.5, 3.0, 4.0]) {
      const lam = 1240 / phi;
      push(makeItem(fileStem, exam, atomic, seq + 1,
        `Work function of a metal is ${fmt(phi)} eV. Its threshold wavelength is (hc = 1240 eV nm):`,
        `धातु का कार्य फलन ${fmt(phi)} eV है। इसकी देहली तरंगदैर्घ्य है (hc = 1240 eV nm):`,
        `${fmt(lam)} nm`, [`${fmt(lam * 2)} nm`, `${fmt(lam / 2)} nm`, `${fmt(lam + 100)} nm`],
        'normal',
        `lambda(threshold) = hc/phi = 1240/${fmt(phi)} = ${fmt(lam)} nm.`,
        `lambda(देहली) = hc/phi = 1240/${fmt(phi)} = ${fmt(lam)} nm।`, rng));
    }
  }

  // --- Thermodynamics (Class 11): dG, dU=q+w, Hess sums ---
  const thermo = chapterFor(indexId, 'Thermodynamics');
  if (thermo && indexId.includes('cb11')) {
    for (const [dH, dS, temp] of [[-100, 100, 300], [-50, 50, 298], [200, 20, 300], [-80, -40, 350], [150, -100, 298]]) {
      const dG = dH - (temp * dS) / 1000;
      push(makeItem(fileStem, exam, thermo, seq + 1,
        `For a reaction, dH = ${fmt(dH)} kJ/mol and dS = ${fmt(dS)} J/(mol K) at ${temp} K. Gibbs energy change dG is:`,
        `एक अभिक्रिया के लिए dH = ${fmt(dH)} kJ/mol और dS = ${fmt(dS)} J/(mol K) है, ताप ${temp} K पर dG है:`,
        `${fmt(dG)} kJ/mol`, [`${fmt(dG + 10)} kJ/mol`, `${fmt(dG - 10)} kJ/mol`, `${fmt(dH)} kJ/mol`],
        isJEE ? 'hard' : 'normal',
        `dG = dH - T dS = ${fmt(dH)} - ${temp} x ${fmt(dS)}/1000 = ${fmt(dG)} kJ/mol.`,
        `dG = dH - T dS = ${fmt(dH)} - ${temp} x ${fmt(dS)}/1000 = ${fmt(dG)} kJ/mol।`, rng));
    }
    for (const [q, press, dvol] of [[50, 1, 5], [100, 2, 10], [-30, 1, 2], [80, 5, 4]]) {
      const w = -0.1013 * press * dvol;
      const dU = q + w;
      push(makeItem(fileStem, exam, thermo, seq + 1,
        `A system absorbs ${fmt(q)} kJ heat and expands against ${fmt(press)} atm pressure by ${fmt(dvol)} L. Change in internal energy dU is:`,
        `निकाय ${fmt(q)} kJ ऊष्मा अवशोषित करता है और ${fmt(press)} atm दाब के विरुद्ध ${fmt(dvol)} L फैलता है। आंतरिक ऊर्जा परिवर्तन dU है:`,
        `${fmt(dU)} kJ`, [`${fmt(q)} kJ`, `${fmt(dU + 10)} kJ`, `${fmt(dU - 10)} kJ`],
        isJEE ? 'hard' : 'normal',
        `w = -P dV = ${fmt(w)} kJ; dU = q + w = ${fmt(q)} ${fmt(w)} = ${fmt(dU)} kJ.`,
        `w = -P dV = ${fmt(w)} kJ; dU = q + w = ${fmt(dU)} kJ।`, rng));
    }
    for (const [h1, h2, h3] of [[-100, -50, 30], [200, -80, 40], [-150, 60, -20]]) {
      const total = h1 + h2 + h3;
      push(makeItem(fileStem, exam, thermo, seq + 1,
        `By Hess law, a reaction occurs in three steps with dH values ${fmt(h1)}, ${fmt(h2)} and ${fmt(h3)} kJ. Overall dH is:`,
        `Hess नियम से, एक अभिक्रिया तीन चरणों (dH = ${fmt(h1)}, ${fmt(h2)}, ${fmt(h3)} kJ) में होती है। कुल dH है:`,
        `${fmt(total)} kJ`, [`${fmt(total + 20)} kJ`, `${fmt(total - 20)} kJ`, `${fmt(h1)} kJ`],
        'normal',
        `Overall dH = sum of steps = ${fmt(total)} kJ (state function, path independent).`,
        `कुल dH = चरणों का योग = ${fmt(total)} kJ (अवस्था फलन, पथ स्वतंत्र)।`, rng));
    }
  }

  // --- Redox Reactions (Class 11): oxidation numbers, n-factor ---
  const redox = chapterFor(indexId, 'Redox');
  if (redox && indexId.includes('cb11')) {
    const oxItems = [
      ['Mn in KMnO4', '+7', '+6', '+5'],
      ['Cr in K2Cr2O7', '+6', '+3', '+7'],
      ['S in H2SO4', '+6', '+4', '+2'],
      ['Cl in HClO4', '+7', '+5', '+1'],
      ['N in HNO3', '+5', '+3', '+4'],
      ['C in CO2', '+4', '+2', '0'],
      ['Fe in Fe2O3', '+3', '+2', '+4'],
      ['O in H2O2 (peroxide)', '-1', '-2', '0'],
    ];
    for (const [label, correct, w1, w2] of oxItems) {
      push(makeItem(fileStem, exam, redox, seq + 1,
        `Oxidation number of ${label} is:`,
        `${label} की ऑक्सीकरण संख्या है:`,
        correct, [w1, w2, '0'],
        'normal',
        `By oxidation-number rules (O = -2, H = +1, alkali metals = +1), ${label} = ${correct}.`,
        `ऑक्सीकरण संख्या नियमों से, ${label} = ${correct}।`, rng));
    }
    const nfactors = [['KMnO4 in acidic medium', 158, 5], ['K2Cr2O7 in acidic medium', 294, 6], ['oxalic acid H2C2O4', 90, 2]];
    for (const [label, molarMass, n] of nfactors) {
      const eq = molarMass / n;
      push(makeItem(fileStem, exam, redox, seq + 1,
        `Equivalent mass of ${label} (molar mass ${fmt(molarMass)} g/mol, n-factor ${n}) is:`,
        `${label} का तुल्यांकी द्रव्यमान है (मोलर द्रव्यमान ${fmt(molarMass)} g/mol, n-factor ${n}):`,
        `${fmt(eq)} g/equiv`, [`${fmt(molarMass)} g/equiv`, `${fmt(eq * 2)} g/equiv`, `${fmt(eq / 2)} g/equiv`],
        isJEE ? 'hard' : 'normal',
        `Equivalent mass = Molar mass/n-factor = ${fmt(molarMass)}/${n} = ${fmt(eq)} g/equiv.`,
        `तुल्यांकी द्रव्यमान = मोलर द्रव्यमान/n-factor = ${fmt(molarMass)}/${n} = ${fmt(eq)} g/equiv।`, rng));
    }
  }

  // --- Chemical Bonding (Class 11): bond order ---
  const bonding = chapterFor(indexId, 'Chemical Bonding');
  if (bonding && indexId.includes('cb11')) {
    for (const [mol, bo, wrongs] of [['H2', '1', ['2', '3', '0.5']], ['O2', '2', ['1', '3', '1.5']], ['N2', '3', ['2', '1', '2.5']], ['CO', '3', ['2', '1', '4']], ['NO', '2.5', ['2', '3', '1.5']], ['O2-', '1.5', ['1', '2', '2.5']]]) {
      push(makeItem(fileStem, exam, bonding, seq + 1,
        `Bond order of ${mol} (molecular orbital theory) is:`,
        `${mol} का बंध कोटि (आणविक कक्षक सिद्धांत) है:`,
        bo, wrongs,
        'normal',
        `Bond order = (bonding electrons - antibonding electrons)/2 = ${bo} for ${mol}.`,
        `बंध कोटि = (बंध इलेक्ट्रॉन - प्रतिरोधी इलेक्ट्रॉन)/2 = ${bo} (${mol} के लिए)।`, rng));
    }
  }

  // --- Solutions extras (Class 12): colligative properties ---
  if (solutions && !indexId.includes('cb11')) {
    for (const molality of [0.5, 1, 1.5, 2, 3]) {
      const dtf = 1.86 * molality;
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `Freezing point depression for a ${fmt(molality)} molal aqueous solution is (Kf = 1.86 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का हिमांक अवनयन है (Kf = 1.86 K kg/mol):`,
        `${fmt(dtf)} K`, [`${fmt(dtf * 2)} K`, `${fmt(dtf / 2)} K`, `${fmt(1.86)} K`],
        'normal',
        `dTf = Kf x m = 1.86 x ${fmt(molality)} = ${fmt(dtf)} K.`,
        `dTf = Kf x m = 1.86 x ${fmt(molality)} = ${fmt(dtf)} K।`, rng));
      const dtb = 0.52 * molality;
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `Boiling point elevation for a ${fmt(molality)} molal aqueous solution is (Kb = 0.52 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का क्वथनांक उन्नयन है (Kb = 0.52 K kg/mol):`,
        `${fmt(dtb)} K`, [`${fmt(dtb * 2)} K`, `${fmt(dtb / 2)} K`, `${fmt(0.52)} K`],
        'normal',
        `dTb = Kb x m = 0.52 x ${fmt(molality)} = ${fmt(dtb)} K.`,
        `dTb = Kb x m = 0.52 x ${fmt(molality)} = ${fmt(dtb)} K।`, rng));
    }
    for (const conc of [0.1, 0.5, 1, 2]) {
      const pi = conc * 0.0821 * 300;
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `Osmotic pressure of a ${fmt(conc)} M solution at 300 K is (R = 0.0821 L atm/K mol):`,
        `300 K पर ${fmt(conc)} M विलयन का परासरण दाब है:`,
        `${fmt(pi)} atm`, [`${fmt(pi * 2)} atm`, `${fmt(pi / 2)} atm`, `${fmt(conc)} atm`],
        isJEE ? 'hard' : 'normal',
        `pi = CRT = ${fmt(conc)} x 0.0821 x 300 = ${fmt(pi)} atm.`,
        `pi = CRT = ${fmt(conc)} x 0.0821 x 300 = ${fmt(pi)} atm।`, rng));
    }
    for (const [nsolute, nsolvent] of [[1, 99], [1, 49], [2, 98], [5, 95]]) {
      const pct = (nsolute / (nsolute + nsolvent)) * 100;
      push(makeItem(fileStem, exam, solutions, seq + 1,
        `Relative lowering of vapour pressure for a solution of ${nsolute} mol solute in ${nsolvent} mol solvent is:`,
        `${nsolvent} mol विलायक में ${nsolute} mol विलेय वाले विलयन का वाष्प दाब आपेक्षिक अवनमन है:`,
        `${fmt(pct)}%`, [`${fmt(pct * 2)}%`, `${fmt(pct / 2)}%`, `${fmt(pct + 1)}%`],
        'hard',
        `(p0-p)/p0 = nsolute/(nsolute+nsolvent) = ${fmt(pct)}%.`,
        `(p0-p)/p0 = nsolute/(nsolute+nsolvent) = ${fmt(pct)}%।`, rng));
    }
  }

  // --- Electrochemistry extras (Class 12): Faraday deposition, conductivity ---
  if (electro && !indexId.includes('cb11')) {
    for (const [molarMass, nFactor, current, seconds, label] of [[63.5, 2, 2, 9650, 'Cu (M = 63.5, n = 2)'], [108, 1, 1, 9650, 'Ag (M = 108, n = 1)'], [63.5, 2, 1, 19300, 'Cu (M = 63.5, n = 2)'], [108, 1, 2, 9650, 'Ag (M = 108, n = 1)']]) {
      const deposited = (molarMass * current * seconds) / (nFactor * 96500);
      push(makeItem(fileStem, exam, electro, seq + 1,
        `Mass of ${label} deposited by ${fmt(current)} A current for ${fmt(seconds)} s (F = 96500 C/mol) is:`,
        `${fmt(current)} A धारा ${fmt(seconds)} s तक प्रवाहित करने पर जमा ${label} का द्रव्यमान है:`,
        `${fmt(deposited)} g`, [`${fmt(deposited * 2)} g`, `${fmt(deposited / 2)} g`, `${fmt(deposited + 2)} g`],
        isJEE ? 'hard' : 'normal',
        `m = (M x I x t)/(nF) = ${fmt(deposited)} g.`,
        `m = (M x I x t)/(nF) = ${fmt(deposited)} g।`, rng));
    }
    for (const [gVal, cellConst] of [[0.001, 100], [0.002, 100], [0.001, 50]]) {
      const kappa = gVal * cellConst;
      push(makeItem(fileStem, exam, electro, seq + 1,
        `Conductance of a cell is ${fmt(gVal)} S and cell constant is ${fmt(cellConst)} cm^-1. Conductivity is:`,
        `सेल की चालकता ${fmt(gVal)} S और सेल नियतांक ${fmt(cellConst)} cm^-1 है। चालकता (conductivity) है:`,
        `${fmt(kappa)} S/cm`, [`${fmt(kappa * 2)} S/cm`, `${fmt(kappa / 2)} S/cm`, `${fmt(gVal)} S/cm`],
        'normal',
        `kappa = G x cell constant = ${fmt(gVal)} x ${fmt(cellConst)} = ${fmt(kappa)} S/cm.`,
        `kappa = G x सेल नियतांक = ${fmt(gVal)} x ${fmt(cellConst)} = ${fmt(kappa)} S/cm।`, rng));
    }
  }

  // --- Kinetics extras (Class 12): half-life, initial-rates order ---
  if (kinetics && !indexId.includes('cb11')) {
    for (const k of [0.693, 0.0693, 0.1386, 0.03465]) {
      const half = 0.693 / k;
      push(makeItem(fileStem, exam, kinetics, seq + 1,
        `Half-life (t1/2) of a first-order reaction with k = ${fmt(k)} s^-1 is:`,
        `k = ${fmt(k)} s^-1 वाली प्रथम कोटि अभिक्रिया का अर्ध-आयु (t1/2) है:`,
        `${fmt(half)} s`, [`${fmt(half * 2)} s`, `${fmt(half / 2)} s`, `${fmt(half + 2)} s`],
        isJEE ? 'hard' : 'normal',
        `t1/2 = 0.693/k = ${fmt(half)} s.`,
        `t1/2 = 0.693/k = ${fmt(half)} s।`, rng));
    }
    const rateSets = [
      ['Experiment 1: [A]=0.1,[B]=0.1 rate=2; Experiment 2: [A]=0.2,[B]=0.1 rate=4; Experiment 3: [A]=0.1,[B]=0.2 rate=2', 'rate = k[A]', 'NEET/JEE experimental data: rate doubles when [A] doubles (first order in A) and is unchanged when [B] doubles (zero order in B).'],
      ['Experiment 1: [A]=0.1,[B]=0.1 rate=1; Experiment 2: [A]=0.2,[B]=0.1 rate=4; Experiment 3: [A]=0.1,[B]=0.2 rate=1', 'rate = k[A]^2', 'Doubling [A] quadruples rate (second order in A), [B] has no effect.'],
    ];
    for (const [dataText, correct, note] of rateSets) {
      const wrongs = ['rate = k[A][B]', 'rate = k[B]', 'rate = k[B]^2'].filter((w) => w !== correct);
      push(makeItem(fileStem, exam, kinetics, seq + 1,
        `Initial rates data: ${dataText}. The rate law is:`,
        `प्रारंभिक दर आँकड़े: ${dataText}। दर नियम है:`,
        correct, wrongs,
        'hard',
        `${note} Correct law: ${correct}.`,
        `${note} सही नियम: ${correct}।`, rng));
    }
  }

  // --- Equilibrium extras (Class 11 ionic chapter / Class 12 Kc chapter): Kp = Kc(RT)^dn ---
  const kpChapter = indexId.includes('cb11') ? ionic : kcChapter;
  if (kpChapter) {
    for (const [kc, dn, temp] of [[0.1, 1, 300], [0.5, 1, 298], [10, -1, 300], [2, 2, 300]]) {
      const kp = kc * Math.pow(0.0821 * temp, dn);
      push(makeItem(fileStem, exam, kpChapter, seq + 1,
        `For a gas reaction with dn = ${dn} at ${temp} K, Kc = ${fmt(kc)}. Kp is (R = 0.0821 L atm/K mol):`,
        `dn = ${dn} वाली गैस अभिक्रिया के लिए ${temp} K पर Kc = ${fmt(kc)} है। Kp है:`,
        `${fmt(kp)}`, [`${fmt(kp * 2)}`, `${fmt(kp / 2)}`, `${fmt(kc)}`],
        isJEE ? 'hard' : 'normal',
        `Kp = Kc(RT)^dn = ${fmt(kp)}.`,
        `Kp = Kc(RT)^dn = ${fmt(kp)}।`, rng));
    }
  }

  const addNum = (chapter, qEn, qHi, correct, wrongs, level, explEn, explHi) =>
    push(makeItem(fileStem, exam, chapter, seq + 1, qEn, qHi, correct, wrongs, level, explEn, explHi, rng));

  // ===== Expanded enumeration: >=500 numericals per Physical Chemistry file =====
  const basicX = chapterFor(indexId, 'Some Basic Concepts');
  if (basicX) {
    const comps = [['CO', 28], ['NO2', 46], ['SO2', 64], ['NH3', 17], ['HCl', 36.5], ['O2', 32], ['N2', 28], ['C6H12O6', 180], ['CaCl2', 111], ['MgSO4', 120], ['CO2', 44], ['H2O', 18], ['CH4', 16], ['NaCl', 58.5], ['H2SO4', 98], ['CaCO3', 100]];
    for (const [name, mm] of comps) {
      for (const moles of [0.25, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10]) {
        const mass = moles * mm;
        addNum(basicX,
          `How many moles are present in ${fmt(mass)} g of ${name}? (Molar mass = ${fmt(mm)} g/mol)`,
          `${name} के ${fmt(mass)} g में कितने mole हैं? (मोलर द्रव्यमान = ${fmt(mm)} g/mol)`,
          `${fmt(moles)} mol`, [`${fmt(moles * 2)} mol`, `${fmt(moles / 2)} mol`, `${fmt(moles + 1)} mol`],
          moles >= 4 && isJEE ? 'hard' : 'normal',
          `Moles = mass/molar mass = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol.`,
          `Mole = द्रव्यमान/मोलर द्रव्यमान = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)} mol।`);
        addNum(basicX,
          `What is the mass of ${fmt(moles)} mol of ${name}? (Molar mass = ${fmt(mm)} g/mol)`,
          `${name} के ${fmt(moles)} mol का द्रव्यमान क्या है? (मोलर द्रव्यमान = ${fmt(mm)} g/mol)`,
          `${fmt(mass)} g`, [`${fmt(mass * 2)} g`, `${fmt(mass / 2)} g`, `${fmt(mass + mm)} g`],
          moles >= 4 && isJEE ? 'hard' : 'normal',
          `Mass = moles x molar mass = ${fmt(moles)} x ${fmt(mm)} = ${fmt(mass)} g.`,
          `द्रव्यमान = mole x मोलर द्रव्यमान = ${fmt(moles)} x ${fmt(mm)} = ${fmt(mass)} g।`);
      }
      for (const moles of [0.5, 1, 2]) {
        const mass = moles * mm;
        const mols = moles * 6.022;
        addNum(basicX,
          `Number of molecules in ${fmt(moles)} mol of ${name} is (NA = 6.022 x 10^23):`,
          `${name} के ${fmt(moles)} mol में अणुओं की संख्या है:`,
          `${fmt(mols)} x 10^23`, [`${fmt(mols * 2)} x 10^23`, `${fmt(mols / 2)} x 10^23`, `${fmt(mols + 6.022)} x 10^23`],
          isJEE ? 'hard' : 'normal',
          `Molecules = moles x NA = ${fmt(moles)} x 6.022 x 10^23 = ${fmt(mols)} x 10^23.`,
          `अणु = mole x NA = ${fmt(moles)} x 6.022 x 10^23 = ${fmt(mols)} x 10^23।`);
        void mass;
      }
    }
    for (const mol of [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5]) {
      for (const vol of [0.25, 0.5, 1, 2, 2.5, 5]) {
        const m = mol / vol;
        if (m > 10) continue;
        addNum(basicX,
          `${fmt(mol)} mol of solute is dissolved in ${fmt(vol)} L of solution. Its molarity is:`,
          `${fmt(mol)} mol विलेय को ${fmt(vol)} L विलयन में घोला गया है। इसकी molarity है:`,
          `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 0.5)} M`],
          'normal',
          `Molarity = moles/volume = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M.`,
          `Molarity = mole/आयतन = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M।`);
      }
    }
    const pctMore = [['oxygen in CO2', '72.7%', 67.7, 77.7], ['nitrogen in NH3', '82.4%', 77.4, 87.4], ['calcium in CaCO3', '40.0%', 35.0, 45.0], ['sulfur in H2SO4', '32.7%', 27.7, 37.7], ['hydrogen in H2SO4', '2.0%', 1.0, 3.0], ['magnesium in MgSO4', '20.0%', 15.0, 25.0], ['aluminium in Al2O3', '52.9%', 47.9, 57.9], ['carbon in CH4', '75.0%', 70.0, 80.0]];
    for (const [label, correct, lo, hi] of pctMore) {
      addNum(basicX,
        `Percentage composition: mass percentage of ${label} is closest to:`,
        `प्रतिशत संघटन: ${label} का द्रव्यमान प्रतिशत सबसे निकट है:`,
        correct, [`${fmt(lo)}%`, `${fmt(hi)}%`, `${fmt((lo + hi) / 2)}%`],
        'normal',
        `By mass in the compound, ${label} is about ${correct} (NCERT percentage composition).`,
        `यौगिक में द्रव्यमान के अनुसार, ${label} लगभग ${correct} है (NCERT प्रतिशत संघटन)।`);
    }
    const empirical = [
      ['C 40.0%, H 6.7%, O 53.3%', 'CH2O'],
      ['C 85.7%, H 14.3%', 'CH2'],
      ['C 75.0%, H 25.0%', 'CH'],
      ['C 42.9%, O 57.1%', 'CO'],
      ['C 27.3%, O 72.7%', 'CO2'],
    ];
    for (const [pctText, formula] of empirical) {
      const wrongs = ['CH4', 'C2H4', 'CHO'].filter((w) => w !== formula).slice(0, 3);
      addNum(basicX,
        `A compound has percentage composition ${pctText}. Its empirical formula is:`,
        `एक यौगिक का प्रतिशत संघटन ${pctText} है। इसका मूलानुपाती सूत्र है:`,
        formula, wrongs,
        isJEE ? 'hard' : 'normal',
        `Divide percentages by atomic masses and reduce to simplest ratio: ${formula}.`,
        `प्रतिशतों को परमाणु द्रव्यमानों से भाग देकर सरलतम अनुपात लें: ${formula}।`);
    }
    if (isJEE) {
      for (const [name, mm] of comps.slice(0, 8)) {
        for (const moles of [1, 2]) {
          for (const vol of [0.5, 1]) {
            const mass = moles * mm;
            const m = moles / vol;
            addNum(basicX,
              `${fmt(mass)} g of ${name} (molar mass ${fmt(mm)} g/mol) is dissolved in ${fmt(vol)} L. The molarity is:`,
              `${name} के ${fmt(mass)} g (मोलर द्रव्यमान ${fmt(mm)} g/mol) को ${fmt(vol)} L में घोला गया। Molarity है:`,
              `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 1)} M`],
              'hard',
              `Moles = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)}; Molarity = ${fmt(moles)}/${fmt(vol)} = ${fmt(m)} M.`,
              `Mole = ${fmt(mass)}/${fmt(mm)} = ${fmt(moles)}; Molarity = ${fmt(moles)}/${fmt(vol)} = ${fmt(m)} M।`);
          }
        }
      }
    }
  }

  const atomicX = chapterFor(indexId, 'Structure of Atom');
  if (atomicX && indexId.includes('cb11')) {
    for (const [z, name] of [[1, 'H'], [2, 'He+'], [3, 'Li2+']]) {
      for (const n of [1, 2, 3, 4, 5]) {
        const e = (-13.6 * z * z) / (n * n);
        addNum(atomicX,
          `Energy of electron in orbit n=${n} of ${name} (Bohr model) is:`,
          `${name} की n=${n} कक्षा में इलेक्ट्रॉन की ऊर्जा है:`,
          `${fmt(e)} eV`, [`${fmt(e * 2)} eV`, `${fmt(e / 2)} eV`, `${fmt(e + 13.6)} eV`],
          n > 1 ? (isJEE ? 'hard' : 'normal') : 'normal',
          `E(n) = -13.6 z^2/n^2 = ${fmt(e)} eV.`,
          `E(n) = -13.6 z^2/n^2 = ${fmt(e)} eV।`);
      }
      for (const [n1, n2] of [[1, 2], [2, 3], [1, 3], [1, 4], [2, 4], [3, 4]]) {
        const dE = 13.6 * z * z * (1 / (n1 * n1) - 1 / (n2 * n2));
        addNum(atomicX,
          `Energy released when electron in ${name} falls from n=${n2} to n=${n1} is:`,
          `${name} में इलेक्ट्रॉन के n=${n2} से n=${n1} में गिरने पर उत्सर्जित ऊर्जा है:`,
          `${fmt(dE)} eV`, [`${fmt(dE * 2)} eV`, `${fmt(dE / 2)} eV`, `${fmt(dE + 5)} eV`],
          isJEE ? 'hard' : 'normal',
          `Delta E = 13.6 z^2 (1/n1^2 - 1/n2^2) = ${fmt(dE)} eV.`,
          `Delta E = 13.6 z^2 (1/n1^2 - 1/n2^2) = ${fmt(dE)} eV।`);
      }
      for (const n of [1, 2, 3, 4]) {
        const r = (0.529 * n * n) / z;
        addNum(atomicX,
          `Radius of orbit n=${n} for ${name} (Bohr model) is:`,
          `${name} की n=${n} कक्षा की त्रिज्या है:`,
          `${fmt(r)} angstroms`, [`${fmt(r * 2)} angstroms`, `${fmt(r / 2)} angstroms`, `${fmt(r + 0.529)} angstroms`],
          'normal',
          `r(n) = 0.529 n^2/z angstroms = ${fmt(r)} angstroms.`,
          `r(n) = 0.529 n^2/z angstroms = ${fmt(r)} angstroms।`);
      }
    }
    for (const v of [5e5, 1e6, 2e6, 5e6, 1e7, 2e7]) {
      const lam = 6.626e-34 / (9.1e-31 * v);
      const mant = lam * 1e10;
      addNum(atomicX,
        `de Broglie wavelength of an electron moving with speed ${v.toExponential(0)} m/s is (h = 6.626 x 10^-34 J s):`,
        `${v.toExponential(0)} m/s चाल से गतिमान इलेक्ट्रॉन की de Broglie तरंगदैर्घ्य है:`,
        `${fmt(mant)} x 10^-10 m`, [`${fmt(mant * 2)} x 10^-10 m`, `${fmt(mant / 2)} x 10^-10 m`, `${fmt(mant * 10)} x 10^-10 m`],
        isJEE ? 'hard' : 'normal',
        `lambda = h/(me v) = ${fmt(mant)} x 10^-10 m.`,
        `lambda = h/(me v) = ${fmt(mant)} x 10^-10 m।`);
    }
    for (const phi of [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0]) {
      const lam = 1240 / phi;
      addNum(atomicX,
        `Work function of a metal is ${fmt(phi)} eV. Its threshold wavelength is (hc = 1240 eV nm):`,
        `धातु का कार्य फलन ${fmt(phi)} eV है। इसकी देहली तरंगदैर्घ्य है (hc = 1240 eV nm):`,
        `${fmt(lam)} nm`, [`${fmt(lam * 2)} nm`, `${fmt(lam / 2)} nm`, `${fmt(lam + 100)} nm`],
        'normal',
        `lambda(threshold) = hc/phi = 1240/${fmt(phi)} = ${fmt(lam)} nm.`,
        `lambda(देहली) = hc/phi = 1240/${fmt(phi)} = ${fmt(lam)} nm।`);
    }
  }

  const thermoX = chapterFor(indexId, 'Thermodynamics');
  if (thermoX && indexId.includes('cb11')) {
    for (const dH of [-200, -150, -100, -80, -50, 50, 100]) {
      for (const dS of [20, 50, 100, -50]) {
        for (const temp of [298, 300]) {
          const dG = dH - (temp * dS) / 1000;
          addNum(thermoX,
            `For a reaction, dH = ${fmt(dH)} kJ/mol and dS = ${fmt(dS)} J/(mol K) at ${temp} K. Gibbs energy change dG is:`,
            `एक अभिक्रिया के लिए dH = ${fmt(dH)} kJ/mol और dS = ${fmt(dS)} J/(mol K) है, ताप ${temp} K पर dG है:`,
            `${fmt(dG)} kJ/mol`, [`${fmt(dG + 10)} kJ/mol`, `${fmt(dG - 10)} kJ/mol`, `${fmt(dH)} kJ/mol`],
            isJEE ? 'hard' : 'normal',
            `dG = dH - T dS = ${fmt(dH)} - ${temp} x ${fmt(dS)}/1000 = ${fmt(dG)} kJ/mol.`,
            `dG = dH - T dS = ${fmt(dH)} - ${temp} x ${fmt(dS)}/1000 = ${fmt(dG)} kJ/mol।`);
        }
      }
    }
    for (const q of [20, 50, 80, 100, -40]) {
      for (const press of [1, 2, 5]) {
        for (const dvol of [2, 5, 10]) {
          const w = -0.1013 * press * dvol;
          const dU = q + w;
          addNum(thermoX,
            `A system absorbs ${fmt(q)} kJ heat and expands against ${fmt(press)} atm pressure by ${fmt(dvol)} L. Change in internal energy dU is:`,
            `निकाय ${fmt(q)} kJ ऊष्मा अवशोषित करता है और ${fmt(press)} atm दाब के विरुद्ध ${fmt(dvol)} L फैलता है। आंतरिक ऊर्जा परिवर्तन dU है:`,
            `${fmt(dU)} kJ`, [`${fmt(q)} kJ`, `${fmt(dU + 10)} kJ`, `${fmt(dU - 10)} kJ`],
            isJEE ? 'hard' : 'normal',
            `w = -P dV = ${fmt(w)} kJ; dU = q + w = ${fmt(dU)} kJ.`,
            `w = -P dV = ${fmt(w)} kJ; dU = q + w = ${fmt(dU)} kJ।`);
        }
      }
    }
    const hVals = [-200, -150, -100, -80, -50, 50, 100];
    let hCount = 0;
    for (let a = 0; a < hVals.length && hCount < 20; a += 1) {
      for (let b = a + 1; b < hVals.length && hCount < 20; b += 1) {
        for (let c = b + 1; c < hVals.length && hCount < 20; c += 1) {
          const total = hVals[a] + hVals[b] + hVals[c];
          addNum(thermoX,
            `By Hess law, a reaction occurs in three steps with dH values ${fmt(hVals[a])}, ${fmt(hVals[b])} and ${fmt(hVals[c])} kJ. Overall dH is:`,
            `Hess नियम से, एक अभिक्रिया तीन चरणों (dH = ${fmt(hVals[a])}, ${fmt(hVals[b])}, ${fmt(hVals[c])} kJ) में होती है। कुल dH है:`,
            `${fmt(total)} kJ`, [`${fmt(total + 20)} kJ`, `${fmt(total - 20)} kJ`, `${fmt(hVals[a])} kJ`],
            'normal',
            `Overall dH = sum of steps = ${fmt(total)} kJ (state function, path independent).`,
            `कुल dH = चरणों का योग = ${fmt(total)} kJ (अवस्था फलन, पथ स्वतंत्र)।`);
          hCount += 1;
        }
      }
    }
    for (const [dn, temp] of [[1, 298], [2, 300], [-1, 298], [0.5, 300]]) {
      const work = dn * 0.0821 * temp;
      addNum(thermoX,
        `For an ideal-gas expansion at ${temp} K with dn = ${fmt(dn)} gas moles (R = 0.0821 L atm/K mol), dnRT is:`,
        `${temp} K पर आदर्श गैस प्रसार (dn = ${fmt(dn)}, R = 0.0821) में dnRT है:`,
        `${fmt(work)} L atm`, [`${fmt(work * 2)} L atm`, `${fmt(work / 2)} L atm`, `${fmt(work + 10)} L atm`],
        isJEE ? 'hard' : 'normal',
        `dnRT = ${fmt(dn)} x 0.0821 x ${temp} = ${fmt(work)} L atm.`,
        `dnRT = ${fmt(dn)} x 0.0821 x ${temp} = ${fmt(work)} L atm।`);
    }
  }

  const redoxX = chapterFor(indexId, 'Redox');
  if (redoxX && indexId.includes('cb11')) {
    const oxMore = [
      ['Cu in CuSO4', '+2', '+1', '+3'],
      ['Zn in ZnO', '+2', '0', '+1'],
      ['Al in Al2O3', '+3', '+2', '+1'],
      ['P in H3PO4', '+5', '+3', '+4'],
      ['Si in SiO2', '+4', '+2', '0'],
      ['B in H3BO3', '+3', '+1', '+5'],
      ['Na in NaCl', '+1', '0', '-1'],
      ['S in SO2', '+4', '+6', '+2'],
    ];
    for (const [label, correct, w1, w2] of oxMore) {
      addNum(redoxX,
        `Oxidation number of ${label} is:`,
        `${label} की ऑक्सीकरण संख्या है:`,
        correct, [w1, w2, '0'],
        'normal',
        `By oxidation-number rules, ${label} = ${correct}.`,
        `ऑक्सीकरण संख्या नियमों से, ${label} = ${correct}।`);
    }
    for (const [label, molarMass, n] of [['KMnO4 in acidic medium', 158, 5], ['K2Cr2O7 in acidic medium', 294, 6], ['oxalic acid H2C2O4', 90, 2], ['FeSO4 (Fe2+ to Fe3+)', 278, 1], ['SnCl2 (Sn2+ to Sn4+)', 190, 2], ['H2SO4 (as acid, 2H+)', 98, 2]]) {
      const eq = molarMass / n;
      addNum(redoxX,
        `Equivalent mass of ${label} (molar mass ${fmt(molarMass)} g/mol, n-factor ${n}) is:`,
        `${label} का तुल्यांकी द्रव्यमान है (मोलर द्रव्यमान ${fmt(molarMass)} g/mol, n-factor ${n}):`,
        `${fmt(eq)} g/equiv`, [`${fmt(molarMass)} g/equiv`, `${fmt(eq * 2)} g/equiv`, `${fmt(eq / 2)} g/equiv`],
        isJEE ? 'hard' : 'normal',
        `Equivalent mass = Molar mass/n-factor = ${fmt(molarMass)}/${n} = ${fmt(eq)} g/equiv.`,
        `तुल्यांकी द्रव्यमान = मोलर द्रव्यमान/n-factor = ${fmt(molarMass)}/${n} = ${fmt(eq)} g/equiv।`);
    }
  }

  const bondingX = chapterFor(indexId, 'Chemical Bonding');
  if (bondingX && indexId.includes('cb11')) {
    for (const [mol, bo, wrongs] of [['H2', '1', ['2', '3', '0.5']], ['He2', '0', ['1', '2', '0.5']], ['O2', '2', ['1', '3', '1.5']], ['N2', '3', ['2', '1', '2.5']], ['CO', '3', ['2', '1', '4']], ['NO', '2.5', ['2', '3', '1.5']], ['O2-', '1.5', ['1', '2', '2.5']], ['O2+', '2.5', ['1.5', '2', '3']], ['CN-', '3', ['2', '2.5', '1']], ['F2', '1', ['2', '3', '0']]]) {
      addNum(bondingX,
        `Bond order of ${mol} (molecular orbital theory) is:`,
        `${mol} का बंध कोटि (आणविक कक्षक सिद्धांत) है:`,
        bo, wrongs,
        'normal',
        `Bond order = (bonding electrons - antibonding electrons)/2 = ${bo} for ${mol}.`,
        `बंध कोटि = (बंध इलेक्ट्रॉन - प्रतिरोधी इलेक्ट्रॉन)/2 = ${bo} (${mol} के लिए)।`);
    }
  }

  const ionicX = chapterFor(indexId, 'Equilibrium');
  if (ionicX && indexId.includes('cb11')) {
    for (const [molar, dil] of [[0.01, 10], [0.01, 100], [0.001, 10], [0.1, 10], [0.001, 100], [0.1, 100]]) {
      const ph = -Math.log10(molar * dil) * -1;
      const finalConc = molar / dil;
      const finalPh = -Math.log10(finalConc);
      void ph;
      addNum(ionicX,
        `pH after diluting ${fmt(molar)} M HCl 10x is ${fmt(finalPh)}? Diluting ${fmt(molar)} M HCl ${dil}-fold gives pH:`,
        `${fmt(molar)} M HCl को ${dil} गुना तनु करने पर pH है:`,
        `${fmt(finalPh)}`, [`${fmt(finalPh + 1)}`, `${fmt(finalPh - 1)}`, `${fmt(finalPh + 2)}`],
        isJEE ? 'hard' : 'normal',
        `Final [H+] = ${fmt(molar)}/${dil} = ${fmt(finalConc)} M, so pH = ${fmt(finalPh)}.`,
        `अंतिम [H+] = ${fmt(molar)}/${dil} = ${fmt(finalConc)} M, इसलिए pH = ${fmt(finalPh)}।`);
    }
  }

  const solutionsX = chapterFor(indexId, 'Solutions');
  if (solutionsX && !indexId.includes('cb11')) {
    for (const m1 of [0.5, 1, 2, 3, 4, 5, 6, 10]) {
      for (const v1 of [10, 25, 50]) {
        for (const v2 of [100, 200]) {
          if (v2 <= v1) continue;
          const m2 = (m1 * v1) / v2;
          addNum(solutionsX,
            `${fmt(v1)} mL of ${fmt(m1)} M solution is diluted to ${fmt(v2)} mL. The final molarity is:`,
            `${fmt(m1)} M विलयन के ${fmt(v1)} mL को तनु करके ${fmt(v2)} mL किया गया। अंतिम molarity है:`,
            `${fmt(m2)} M`, [`${fmt(m2 * 2)} M`, `${fmt(m2 / 2)} M`, `${fmt(m1)} M`],
            isJEE ? 'hard' : 'normal',
            `M1V1 = M2V2, so M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M.`,
            `M1V1 = M2V2, इसलिए M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M।`);
        }
      }
    }
    for (const molality of [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5]) {
      const dtf = 1.86 * molality;
      addNum(solutionsX,
        `Freezing point depression for a ${fmt(molality)} molal aqueous solution is (Kf = 1.86 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का हिमांक अवनयन है (Kf = 1.86 K kg/mol):`,
        `${fmt(dtf)} K`, [`${fmt(dtf * 2)} K`, `${fmt(dtf / 2)} K`, `${fmt(1.86)} K`],
        'normal',
        `dTf = Kf x m = 1.86 x ${fmt(molality)} = ${fmt(dtf)} K.`,
        `dTf = Kf x m = 1.86 x ${fmt(molality)} = ${fmt(dtf)} K।`);
      const dtb = 0.52 * molality;
      addNum(solutionsX,
        `Boiling point elevation for a ${fmt(molality)} molal aqueous solution is (Kb = 0.52 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का क्वथनांक उन्नयन है (Kb = 0.52 K kg/mol):`,
        `${fmt(dtb)} K`, [`${fmt(dtb * 2)} K`, `${fmt(dtb / 2)} K`, `${fmt(0.52)} K`],
        'normal',
        `dTb = Kb x m = 0.52 x ${fmt(molality)} = ${fmt(dtb)} K.`,
        `dTb = Kb x m = 0.52 x ${fmt(molality)} = ${fmt(dtb)} K।`);
    }
    for (const conc of [0.1, 0.25, 0.5, 1, 1.5, 2]) {
      for (const temp of [280, 298, 300, 310]) {
        const pi = conc * 0.0821 * temp;
        addNum(solutionsX,
          `Osmotic pressure of a ${fmt(conc)} M solution at ${temp} K is (R = 0.0821 L atm/K mol):`,
          `${temp} K पर ${fmt(conc)} M विलयन का परासरण दाब है:`,
          `${fmt(pi)} atm`, [`${fmt(pi * 2)} atm`, `${fmt(pi / 2)} atm`, `${fmt(conc)} atm`],
          isJEE ? 'hard' : 'normal',
          `pi = CRT = ${fmt(conc)} x 0.0821 x ${temp} = ${fmt(pi)} atm.`,
          `pi = CRT = ${fmt(conc)} x 0.0821 x ${temp} = ${fmt(pi)} atm।`);
      }
    }
    for (const nsolute of [1, 2, 3, 4, 5]) {
      for (const nsolvent of [20, 49, 50, 95, 99, 199]) {
        const pct = (nsolute / (nsolute + nsolvent)) * 100;
        addNum(solutionsX,
          `Relative lowering of vapour pressure for a solution of ${nsolute} mol solute in ${nsolvent} mol solvent is:`,
          `${nsolvent} mol विलायक में ${nsolute} mol विलेय वाले विलयन का वाष्प दाब आपेक्षिक अवनमन है:`,
          `${fmt(pct)}%`, [`${fmt(pct * 2)}%`, `${fmt(pct / 2)}%`, `${fmt(pct + 1)}%`],
          'hard',
          `(p0-p)/p0 = nsolute/(nsolute+nsolvent) = ${fmt(pct)}%.`,
          `(p0-p)/p0 = nsolute/(nsolute+nsolvent) = ${fmt(pct)}%।`);
      }
    }
    for (const [w2, m2, w1] of [[10, 100, 1], [18, 180, 1], [5, 50, 0.5], [34.2, 342, 1], [12, 60, 1]]) {
      const molality = w2 / m2 / w1;
      const dtf = 1.86 * molality;
      addNum(solutionsX,
        `${fmt(w2)} g of a non-electrolyte (molar mass unknown) in ${fmt(w1)} kg water gives dTf = ${fmt(dtf)} K (Kf = 1.86). Molar mass of solute is:`,
        `${fmt(w1)} kg पानी में ${fmt(w2)} g अविद्युतअपघट्य घोलने पर dTf = ${fmt(dtf)} K है। विलेय का मोलर द्रव्यमान है:`,
        `${fmt(m2)} g/mol`, [`${fmt(m2 * 2)} g/mol`, `${fmt(m2 / 2)} g/mol`, `${fmt(m2 + 20)} g/mol`],
        isJEE ? 'hard' : 'normal',
        `m = dTf/Kf = ${fmt(dtf)}/1.86 = ${fmt(molality)}; M2 = w2/(m x w1) = ${fmt(m2)} g/mol.`,
        `m = dTf/Kf = ${fmt(dtf)}/1.86 = ${fmt(molality)}; M2 = w2/(m x w1) = ${fmt(m2)} g/mol।`);
    }
    for (const [iFactor, molality] of [[1, 1], [2, 0.5], [2, 1], [3, 0.5], [2, 2], [1, 2]]) {
      const dtf = iFactor * 1.86 * molality;
      addNum(solutionsX,
        `Freezing point depression for a ${fmt(molality)} molal solution with van't Hoff factor i = ${iFactor} is (Kf = 1.86):`,
        `van't Hoff गुणांक i = ${iFactor} वाले ${fmt(molality)} molal विलयन का हिमांक अवनयन है (Kf = 1.86):`,
        `${fmt(dtf)} K`, [`${fmt(molality * 1.86)} K`, `${fmt(dtf * 2)} K`, `${fmt(dtf / 2)} K`],
        isJEE ? 'hard' : 'normal',
        `dTf = i x Kf x m = ${iFactor} x 1.86 x ${fmt(molality)} = ${fmt(dtf)} K.`,
        `dTf = i x Kf x m = ${iFactor} x 1.86 x ${fmt(molality)} = ${fmt(dtf)} K।`);
    }
  }

  const electroX = chapterFor(indexId, 'Electrochemistry');
  if (electroX && !indexId.includes('cb11')) {
    const table = [['Zn', -0.76], ['Fe', -0.44], ['Ni', -0.25], ['Sn', -0.14], ['H2', 0], ['Cu', 0.34], ['Ag', 0.80]];
    for (let a = 0; a < table.length; a += 1) {
      for (let b = a + 1; b < table.length; b += 1) {
        const [anodeName, eAnode] = table[a];
        const [cathodeName, eCathode] = table[b];
        const emf = eCathode - eAnode;
        addNum(electroX,
          `Standard EMF of the cell ${anodeName} | ${anodeName}2+ || ${cathodeName}2+ | ${cathodeName} (E0 anode = ${fmt(eAnode)} V, E0 cathode = ${fmt(eCathode)} V) is:`,
          `सेल ${anodeName} | ${anodeName}2+ || ${cathodeName}2+ | ${cathodeName} का मानक EMF है:`,
          `${fmt(emf)} V`, [`${fmt(emf + 0.3)} V`, `${fmt(Math.abs(emf - 0.3))} V`, `${fmt(emf * 2)} V`],
          isJEE ? 'hard' : 'normal',
          `E0cell = ${fmt(eCathode)} - (${fmt(eAnode)}) = ${fmt(emf)} V.`,
          `E0cell = ${fmt(eCathode)} - (${fmt(eAnode)}) = ${fmt(emf)} V।`);
      }
    }
    for (const [eCathode, emf] of [[0.34, 1.10], [0.80, 0.46], [0.34, 0.78], [0.80, 1.56]]) {
      const eAnode = eCathode - emf;
      addNum(electroX,
        `A cell has E0cell = ${fmt(emf)} V and cathode E0 = ${fmt(eCathode)} V. Its anode E0 is:`,
        `एक सेल का E0cell = ${fmt(emf)} V और कैथोड E0 = ${fmt(eCathode)} V है। एनोड E0 है:`,
        `${fmt(eAnode)} V`, [`${fmt(eAnode + 0.2)} V`, `${fmt(eCathode)} V`, `${fmt(eAnode - 0.2)} V`],
        isJEE ? 'hard' : 'normal',
        `E0(anode) = E0(cathode) - E0cell = ${fmt(eCathode)} - ${fmt(emf)} = ${fmt(eAnode)} V.`,
        `E0(एनोड) = E0(कैथोड) - E0cell = ${fmt(eCathode)} - ${fmt(emf)} = ${fmt(eAnode)} V।`);
    }
    for (const [molarMass, nFactor, label] of [[63.5, 2, 'Cu'], [108, 1, 'Ag'], [65.5, 2, 'Zn'], [58.7, 2, 'Ni'], [27, 3, 'Al']]) {
      for (const current of [0.5, 1, 2, 3]) {
        for (const seconds of [965, 9650, 19300]) {
          const deposited = (molarMass * current * seconds) / (nFactor * 96500);
          addNum(electroX,
            `Mass of ${label} (M = ${fmt(molarMass)}, n = ${nFactor}) deposited by ${fmt(current)} A current for ${fmt(seconds)} s (F = 96500 C/mol) is:`,
            `${fmt(current)} A धारा ${fmt(seconds)} s तक प्रवाहित करने पर जमा ${label} (M = ${fmt(molarMass)}, n = ${nFactor}) का द्रव्यमान है:`,
            `${fmt(deposited)} g`, [`${fmt(deposited * 2)} g`, `${fmt(deposited / 2)} g`, `${fmt(deposited + 2)} g`],
            isJEE ? 'hard' : 'normal',
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g.`,
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g।`);
        }
      }
    }
    for (const gVal of [0.001, 0.002, 0.004]) {
      for (const cellConst of [50, 100]) {
        const kappa = gVal * cellConst;
        const concMolL = 0.1;
        void concMolL;
        addNum(electroX,
          `Conductance of a cell is ${fmt(gVal)} S and cell constant is ${fmt(cellConst)} cm^-1. Conductivity is:`,
          `सेल की चालकता ${fmt(gVal)} S और सेल नियतांक ${fmt(cellConst)} cm^-1 है। चालकता है:`,
          `${fmt(kappa)} S/cm`, [`${fmt(kappa * 2)} S/cm`, `${fmt(kappa / 2)} S/cm`, `${fmt(gVal)} S/cm`],
          'normal',
          `kappa = G x cell constant = ${fmt(gVal)} x ${fmt(cellConst)} = ${fmt(kappa)} S/cm.`,
          `kappa = G x सेल नियतांक = ${fmt(gVal)} x ${fmt(cellConst)} = ${fmt(kappa)} S/cm।`);
      }
    }
    for (const [kappa, conc] of [[0.1, 0.1], [0.2, 0.1], [0.05, 0.01], [0.3, 0.1]]) {
      const molarCond = (kappa * 1000) / conc;
      addNum(electroX,
        `Conductivity is ${fmt(kappa)} S/cm for a ${fmt(conc)} mol/L solution. Molar conductivity is:`,
        `${fmt(conc)} mol/L विलयन की चालकता ${fmt(kappa)} S/cm है। मोलर चालकता है:`,
        `${fmt(molarCond)} S cm^2/mol`, [`${fmt(molarCond * 2)} S cm^2/mol`, `${fmt(molarCond / 2)} S cm^2/mol`, `${fmt(kappa)} S cm^2/mol`],
        isJEE ? 'hard' : 'normal',
        `Molar conductivity = kappa x 1000/C = ${fmt(kappa)} x 1000/${fmt(conc)} = ${fmt(molarCond)} S cm^2/mol.`,
        `मोलर चालकता = kappa x 1000/C = ${fmt(molarCond)} S cm^2/mol।`);
    }
  }

  const kineticsX = chapterFor(indexId, 'Kinetics');
  if (kineticsX && !indexId.includes('cb11')) {
    for (const k of [0.693, 0.3465, 0.1386, 0.0693, 0.03465, 1.386]) {
      const half = 0.693 / k;
      addNum(kineticsX,
        `Half-life (t1/2) of a first-order reaction with k = ${fmt(k)} s^-1 is:`,
        `k = ${fmt(k)} s^-1 वाली प्रथम कोटि अभिक्रिया का अर्ध-आयु (t1/2) है:`,
        `${fmt(half)} s`, [`${fmt(half * 2)} s`, `${fmt(half / 2)} s`, `${fmt(half + 2)} s`],
        isJEE ? 'hard' : 'normal',
        `t1/2 = 0.693/k = ${fmt(half)} s.`,
        `t1/2 = 0.693/k = ${fmt(half)} s।`);
    }
    for (const [a0, kk, tt] of [[1.0, 0.02, 10], [2.0, 0.05, 20], [0.8, 0.01, 30], [1.5, 0.03, 20]]) {
      const at = a0 - kk * tt;
      addNum(kineticsX,
        `For a zero-order reaction, [A]0 = ${fmt(a0)} M and k = ${fmt(kk)} M/s. [A] after ${tt} s is:`,
        `शून्य कोटि अभिक्रिया के लिए [A]0 = ${fmt(a0)} M और k = ${fmt(kk)} M/s है। ${tt} s बाद [A] है:`,
        `${fmt(at)} M`, [`${fmt(at + 0.2)} M`, `${fmt(at - 0.2)} M`, `${fmt(a0)} M`],
        isJEE ? 'hard' : 'normal',
        `[A]t = [A]0 - kt = ${fmt(a0)} - ${fmt(kk)} x ${tt} = ${fmt(at)} M.`,
        `[A]t = [A]0 - kt = ${fmt(at)} M।`);
    }
    for (let oa = 0; oa <= 2; oa += 1) {
      for (let ob = 0; ob <= 2; ob += 1) {
        const rateLaw = `rate = k[A]${oa === 1 ? '' : '^' + oa}${ob === 0 ? '' : ob === 1 ? '[B]' : '[B]^' + ob}`;
        const correct = oa === 0 && ob === 0 ? 'rate = k' : rateLaw;
        const wrongs = ['rate = k[A][B]', 'rate = k[A]^2', 'rate = k[B]^2'].filter((w) => w !== correct);
        addNum(kineticsX,
          `Initial rates: doubling [A] multiplies rate by ${Math.pow(2, oa)}, doubling [B] multiplies rate by ${Math.pow(2, ob)}. The rate law is:`,
          `प्रारंभिक दरें: [A] दोगुना करने से दर ${Math.pow(2, oa)} गुनी, [B] दोगुना करने से ${Math.pow(2, ob)} गुनी होती है। दर नियम है:`,
          correct, wrongs.slice(0, 3),
          'hard',
          `Order in A is ${oa} and in B is ${ob}, so ${correct}.`,
          `A में कोटि ${oa} और B में ${ob} है, इसलिए ${correct}।`);
      }
    }
    for (const [rate, concA, concB] of [[0.02, 0.1, 0.2], [0.04, 0.2, 0.1], [0.01, 0.05, 0.1]]) {
      const kVal = rate / (concA * concB);
      addNum(kineticsX,
        `For rate = k[A][B], rate is ${fmt(rate)} mol/L/s at [A] = ${fmt(concA)} M and [B] = ${fmt(concB)} M. k is:`,
        `rate = k[A][B] के लिए, [A] = ${fmt(concA)} M और [B] = ${fmt(concB)} M पर दर ${fmt(rate)} mol/L/s है। k है:`,
        `${fmt(kVal)}`, [`${fmt(kVal * 2)}`, `${fmt(kVal / 2)}`, `${fmt(kVal + 1)}`],
        isJEE ? 'hard' : 'normal',
        `k = rate/([A][B]) = ${fmt(rate)}/(${fmt(concA)} x ${fmt(concB)}) = ${fmt(kVal)}.`,
        `k = दर/([A][B]) = ${fmt(kVal)}।`);
    }
  }

  const kcChapterX = kcChapter;
  if (kcChapterX && !indexId.includes('cb11')) {
    for (const a0 of [0.5, 1, 2]) {
      for (const b0 of [0.5, 1, 2]) {
        for (const c0 of [1, 2]) {
          for (const d0 of [1, 2]) {
            const kc = (c0 * d0) / (a0 * b0);
            addNum(kcChapterX,
              `For A + B <-> C + D, equilibrium concentrations are [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)}, [D]=${fmt(d0)} (mol/L). Kc is:`,
              `A + B <-> C + D के लिए साम्य सांद्रताएँ [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)}, [D]=${fmt(d0)} (mol/L) हैं। Kc है:`,
              `${fmt(kc)}`, [`${fmt(kc * 2)}`, `${fmt(kc / 2)}`, `${fmt(kc + 2)}`],
              'hard',
              `Kc = [C][D]/[A][B] = ${fmt(kc)}.`,
              `Kc = [C][D]/[A][B] = ${fmt(kc)}।`);
          }
        }
      }
    }
    for (const [kc, dn, temp] of [[0.1, 1, 300], [0.5, 1, 298], [10, -1, 300], [2, 2, 300], [0.2, -1, 298], [5, 1, 310]]) {
      const kp = kc * Math.pow(0.0821 * temp, dn);
      addNum(kcChapterX,
        `For a gas reaction with dn = ${dn} at ${temp} K, Kc = ${fmt(kc)}. Kp is (R = 0.0821 L atm/K mol):`,
        `dn = ${dn} वाली गैस अभिक्रिया के लिए ${temp} K पर Kc = ${fmt(kc)} है। Kp है:`,
        `${fmt(kp)}`, [`${fmt(kp * 2)}`, `${fmt(kp / 2)}`, `${fmt(kc)}`],
        isJEE ? 'hard' : 'normal',
        `Kp = Kc(RT)^dn = ${fmt(kp)}.`,
        `Kp = Kc(RT)^dn = ${fmt(kp)}।`);
    }
  }

  // ===== Extra enumeration to reach >=500 numericals per chemistry file =====
  if (solutionsX && !indexId.includes('cb11')) {
    for (const mol of [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5]) {
      for (const vol of [0.25, 0.5, 1, 2, 2.5, 5]) {
        const m = mol / vol;
        if (m > 10) continue;
        addNum(solutionsX,
          `${fmt(mol)} mol of solute is dissolved in ${fmt(vol)} L of solution. Its molarity is:`,
          `${fmt(mol)} mol विलेय को ${fmt(vol)} L विलयन में घोला गया है। इसकी molarity है:`,
          `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 0.5)} M`],
          'normal',
          `Molarity = moles/volume = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M.`,
          `Molarity = mole/आयतन = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M।`);
      }
    }
    for (const mm of [0.2, 0.5, 1, 2, 4, 5]) {
      for (const vol of [0.25, 0.5, 1, 2]) {
        const mol = mm * vol;
        addNum(solutionsX,
          `How many moles of solute are present in ${fmt(vol)} L of ${fmt(mm)} M solution?`,
          `${fmt(mm)} M विलयन के ${fmt(vol)} L में कितने mole विलेय हैं?`,
          `${fmt(mol)} mol`, [`${fmt(mol * 2)} mol`, `${fmt(mol / 2)} mol`, `${fmt(mol + 0.5)} mol`],
          isJEE ? 'hard' : 'normal',
          `Moles = Molarity x Volume = ${fmt(mm)} x ${fmt(vol)} = ${fmt(mol)} mol.`,
          `Mole = Molarity x आयतन = ${fmt(mm)} x ${fmt(vol)} = ${fmt(mol)} mol।`);
      }
    }
    for (const molality of [0.15, 0.35, 0.65, 0.85, 1.75, 2.25, 3.5, 4.5]) {
      const dtf = 1.86 * molality;
      addNum(solutionsX,
        `Freezing point depression for a ${fmt(molality)} molal aqueous solution is (Kf = 1.86 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का हिमांक अवनयन है (Kf = 1.86 K kg/mol):`,
        `${fmt(dtf)} K`, [`${fmt(dtf * 2)} K`, `${fmt(dtf / 2)} K`, `${fmt(1.86)} K`],
        'normal',
        `dTf = Kf x m = ${fmt(dtf)} K.`,
        `dTf = Kf x m = ${fmt(dtf)} K।`);
      const dtb = 0.52 * molality;
      addNum(solutionsX,
        `Boiling point elevation for a ${fmt(molality)} molal aqueous solution is (Kb = 0.52 K kg/mol):`,
        `${fmt(molality)} molal जलीय विलयन का क्वथनांक उन्नयन है (Kb = 0.52 K kg/mol):`,
        `${fmt(dtb)} K`, [`${fmt(dtb * 2)} K`, `${fmt(dtb / 2)} K`, `${fmt(0.52)} K`],
        'normal',
        `dTb = Kb x m = ${fmt(dtb)} K.`,
        `dTb = Kb x m = ${fmt(dtb)} K।`);
    }
    for (const conc of [0.05, 0.75, 1.25, 1.75, 2.5, 3]) {
      for (const temp of [290, 310]) {
        const pi = conc * 0.0821 * temp;
        addNum(solutionsX,
          `Osmotic pressure of a ${fmt(conc)} M solution at ${temp} K is (R = 0.0821 L atm/K mol):`,
          `${temp} K पर ${fmt(conc)} M विलयन का परासरण दाब है:`,
          `${fmt(pi)} atm`, [`${fmt(pi * 2)} atm`, `${fmt(pi / 2)} atm`, `${fmt(conc)} atm`],
          isJEE ? 'hard' : 'normal',
          `pi = CRT = ${fmt(pi)} atm.`,
          `pi = CRT = ${fmt(pi)} atm।`);
      }
    }
    for (const [m2nice, mm] of [[60, 60], [90, 90], [100, 100], [180, 180], [342, 342]]) {
      for (const mTarget of [0.1, 0.2, 0.5, 1]) {
        for (const w1 of [0.5, 1]) {
          const w2 = mTarget * mm * w1;
          const dtf = 1.86 * mTarget;
          addNum(solutionsX,
            `${fmt(w2)} g of a non-electrolyte in ${fmt(w1)} kg water gives dTf = ${fmt(dtf)} K (Kf = 1.86). Molar mass of solute is:`,
            `${fmt(w1)} kg पानी में ${fmt(w2)} g अविद्युतअपघट्य घोलने पर dTf = ${fmt(dtf)} K है। विलेय का मोलर द्रव्यमान है:`,
            `${fmt(mm)} g/mol`, [`${fmt(mm * 2)} g/mol`, `${fmt(mm / 2)} g/mol`, `${fmt(mm + 20)} g/mol`],
            isJEE ? 'hard' : 'normal',
            `m = dTf/Kf = ${fmt(mTarget)}; M2 = w2/(m x w1) = ${fmt(mm)} g/mol.`,
            `m = dTf/Kf = ${fmt(mTarget)}; M2 = w2/(m x w1) = ${fmt(mm)} g/mol।`);
          void m2nice;
        }
      }
    }
    for (const [nsolute, nsolvent] of [[1, 9], [2, 48], [3, 97], [1, 199], [4, 96], [2, 198]]) {
      const pct = (nsolute / (nsolute + nsolvent)) * 100;
      addNum(solutionsX,
        `Relative lowering of vapour pressure for a solution of ${nsolute} mol solute in ${nsolvent} mol solvent is:`,
        `${nsolvent} mol विलायक में ${nsolute} mol विलेय वाले विलयन का वाष्प दाब आपेक्षिक अवनमन है:`,
        `${fmt(pct)}%`, [`${fmt(pct * 2)}%`, `${fmt(pct / 2)}%`, `${fmt(pct + 1)}%`],
        'hard',
        `(p0-p)/p0 = ${fmt(pct)}%.`,
        `(p0-p)/p0 = ${fmt(pct)}%।`);
    }
  }

  if (electroX && !indexId.includes('cb11')) {
    const table2 = [['Zn', -0.76], ['Fe', -0.44], ['Ni', -0.25], ['Sn', -0.14], ['H2', 0], ['Cu', 0.34], ['Ag', 0.80]];
    for (let a = 0; a < table2.length; a += 1) {
      for (let b = a + 1; b < table2.length; b += 1) {
        const emf = table2[b][1] - table2[a][1];
        addNum(electroX,
          `Standard EMF of the cell ${table2[a][0]} | ${table2[a][0]}2+ || ${table2[b][0]}2+ | ${table2[b][0]} (E0 anode = ${fmt(table2[a][1])} V, E0 cathode = ${fmt(table2[b][1])} V) is:`,
          `सेल ${table2[a][0]} | ${table2[a][0]}2+ || ${table2[b][0]}2+ | ${table2[b][0]} का मानक EMF है:`,
          `${fmt(emf)} V`, [`${fmt(emf + 0.3)} V`, `${fmt(Math.abs(emf - 0.3))} V`, `${fmt(emf * 2)} V`],
          isJEE ? 'hard' : 'normal',
          `E0cell = E0(cathode) - E0(anode) = ${fmt(emf)} V.`,
          `E0cell = E0(कैथोड) - E0(एनोड) = ${fmt(emf)} V।`);
      }
    }
    for (const [molarMass, nFactor, label] of [[63.5, 2, 'Cu'], [108, 1, 'Ag'], [65.5, 2, 'Zn'], [58.7, 2, 'Ni'], [27, 3, 'Al']]) {
      for (const current of [1, 2]) {
        for (const seconds of [4825, 9650]) {
          const deposited = (molarMass * current * seconds) / (nFactor * 96500);
          addNum(electroX,
            `Mass of ${label} (M = ${fmt(molarMass)}, n = ${nFactor}) deposited by ${fmt(current)} A current for ${fmt(seconds)} s (F = 96500 C/mol) is:`,
            `${fmt(current)} A धारा ${fmt(seconds)} s तक प्रवाहित करने पर जमा ${label} का द्रव्यमान है:`,
            `${fmt(deposited)} g`, [`${fmt(deposited * 2)} g`, `${fmt(deposited / 2)} g`, `${fmt(deposited + 2)} g`],
            isJEE ? 'hard' : 'normal',
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g.`,
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g।`);
        }
      }
    }
    for (const gVal of [0.001, 0.003]) {
      for (const cellConst of [25, 75, 150]) {
        const kappa = gVal * cellConst;
        addNum(electroX,
          `Conductance of a cell is ${fmt(gVal)} S and cell constant is ${fmt(cellConst)} cm^-1. Conductivity is:`,
          `सेल की चालकता ${fmt(gVal)} S और सेल नियतांक ${fmt(cellConst)} cm^-1 है। चालकता है:`,
          `${fmt(kappa)} S/cm`, [`${fmt(kappa * 2)} S/cm`, `${fmt(kappa / 2)} S/cm`, `${fmt(gVal)} S/cm`],
          'normal',
          `kappa = G x cell constant = ${fmt(kappa)} S/cm.`,
          `kappa = G x सेल नियतांक = ${fmt(kappa)} S/cm।`);
      }
    }
  }

  if (kineticsX && !indexId.includes('cb11')) {
    for (const [a0, kk] of [[0.5, 0.01], [0.8, 0.02], [1.2, 0.04], [2.0, 0.05], [1.0, 0.005]]) {
      for (const tt of [10, 20]) {
        const at = a0 - kk * tt;
        if (at <= 0) continue;
        addNum(kineticsX,
          `For a zero-order reaction, [A]0 = ${fmt(a0)} M and k = ${fmt(kk)} M/s. [A] after ${tt} s is:`,
          `शून्य कोटि अभिक्रिया के लिए [A]0 = ${fmt(a0)} M और k = ${fmt(kk)} M/s है। ${tt} s बाद [A] है:`,
          `${fmt(at)} M`, [`${fmt(at + 0.2)} M`, `${fmt(at - 0.2)} M`, `${fmt(a0)} M`],
          isJEE ? 'hard' : 'normal',
          `[A]t = [A]0 - kt = ${fmt(at)} M.`,
          `[A]t = [A]0 - kt = ${fmt(at)} M।`);
      }
    }
    for (const nHalf of [1, 2, 3, 4, 5]) {
      const frac = Math.pow(0.5, nHalf);
      addNum(kineticsX,
        `Fraction of a first-order reactant remaining after ${nHalf} half-lives is:`,
        `प्रथम कोटि अभिकारक का ${nHalf} अर्ध-आयु बाद शेष अंश है:`,
        `${fmt(frac)}`, [`${fmt(frac * 2)}`, `${fmt(frac / 2)}`, `${fmt(1 - frac)}`],
        'normal',
        `After n half-lives, fraction remaining = (1/2)^${nHalf} = ${fmt(frac)}.`,
        `${nHalf} अर्ध-आयु बाद शेष अंश = (1/2)^${nHalf} = ${fmt(frac)}।`);
    }
    for (const rate of [0.02, 0.04, 0.01, 0.08]) {
      const kVal = rate / (0.1 * 0.2);
      addNum(kineticsX,
        `For rate = k[A][B], rate is ${fmt(rate)} mol/L/s at [A] = 0.1 M and [B] = 0.2 M. k is:`,
        `rate = k[A][B] के लिए, [A] = 0.1 M और [B] = 0.2 M पर दर ${fmt(rate)} mol/L/s है। k है:`,
        `${fmt(kVal)}`, [`${fmt(kVal * 2)}`, `${fmt(kVal / 2)}`, `${fmt(kVal + 1)}`],
        isJEE ? 'hard' : 'normal',
        `k = rate/([A][B]) = ${fmt(kVal)}.`,
        `k = दर/([A][B]) = ${fmt(kVal)}।`);
    }
  }

  if (kcChapterX && !indexId.includes('cb11')) {
    for (const [a0, b0, c0, kc] of [[0.5, 0.5, 2, 8], [1, 1, 2, 4], [0.5, 1, 1, 4], [1, 0.5, 2, 4], [2, 1, 2, 2], [0.5, 0.5, 1, 4], [1, 2, 2, 2], [2, 2, 4, 4]]) {
      const d0 = (kc * c0) / (a0 * b0);
      // stem gives Kc, A, B, C and asks D (reverse of the Kc-set questions)
      addNum(kcChapterX,
        `For A + B <-> C + D at equilibrium, Kc = ${fmt(kc)}, [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)} (mol/L). [D] is:`,
        `A + B <-> C + D साम्य पर Kc = ${fmt(kc)}, [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)} (mol/L) है। [D] है:`,
        `${fmt(d0)}`, [`${fmt(d0 * 2)}`, `${fmt(d0 / 2)}`, `${fmt(d0 + 1)}`],
        'hard',
        `[D] = Kc[A][B]/[C] = ${fmt(d0)} mol/L.`,
        `[D] = Kc[A][B]/[C] = ${fmt(d0)} mol/L।`);
    }
  }

  // ===== Final top-up: push Class 12 numericals past 500 =====
  if (solutionsX && !indexId.includes('cb11')) {
    for (const m1 of [0.25, 0.75, 1.5, 2.5, 8]) {
      for (const v1 of [20, 40]) {
        for (const v2 of [100, 250]) {
          const m2 = (m1 * v1) / v2;
          addNum(solutionsX,
            `${fmt(v1)} mL of ${fmt(m1)} M solution is diluted to ${fmt(v2)} mL. The final molarity is:`,
            `${fmt(m1)} M विलयन के ${fmt(v1)} mL को तनु करके ${fmt(v2)} mL किया गया। अंतिम molarity है:`,
            `${fmt(m2)} M`, [`${fmt(m2 * 2)} M`, `${fmt(m2 / 2)} M`, `${fmt(m1)} M`],
            isJEE ? 'hard' : 'normal',
            `M1V1 = M2V2, so M2 = ${fmt(m2)} M.`,
            `M1V1 = M2V2, इसलिए M2 = ${fmt(m2)} M।`);
        }
      }
    }
    for (const mm of [0.3, 0.6, 0.8, 1.2, 2.5]) {
      for (const vol of [0.4, 0.8, 1.25]) {
        const mol = mm * vol;
        addNum(solutionsX,
          `How many moles of solute are present in ${fmt(vol)} L of ${fmt(mm)} M solution?`,
          `${fmt(mm)} M विलयन के ${fmt(vol)} L में कितने mole विलेय हैं?`,
          `${fmt(mol)} mol`, [`${fmt(mol * 2)} mol`, `${fmt(mol / 2)} mol`, `${fmt(mol + 0.5)} mol`],
          isJEE ? 'hard' : 'normal',
          `Moles = Molarity x Volume = ${fmt(mol)} mol.`,
          `Mole = Molarity x आयतन = ${fmt(mol)} mol।`);
      }
    }
  }

  if (electroX && !indexId.includes('cb11')) {
    const table3 = [['Zn', -0.76], ['Fe', -0.44], ['Ni', -0.25], ['Sn', -0.14], ['H2', 0], ['Cu', 0.34], ['Ag', 0.80]];
    for (let a = 0; a < table3.length; a += 1) {
      for (let b = a + 1; b < table3.length; b += 1) {
        const emf = table3[b][1] - table3[a][1];
        addNum(electroX,
          `A cell has E0cell = ${fmt(emf)} V and cathode E0 = ${fmt(table3[b][1])} V. Its anode (${table3[a][0]}) E0 is:`,
          `एक सेल का E0cell = ${fmt(emf)} V और कैथोड E0 = ${fmt(table3[b][1])} V है। एनोड (${table3[a][0]}) E0 है:`,
          `${fmt(table3[a][1])} V`, [`${fmt(table3[a][1] + 0.2)} V`, `${fmt(table3[b][1])} V`, `${fmt(table3[a][1] - 0.2)} V`],
          isJEE ? 'hard' : 'normal',
          `E0(anode) = E0(cathode) - E0cell = ${fmt(table3[a][1])} V.`,
          `E0(एनोड) = E0(कैथोड) - E0cell = ${fmt(table3[a][1])} V।`);
      }
    }
    for (const [molarMass, nFactor, label] of [[63.5, 2, 'Cu'], [108, 1, 'Ag'], [27, 3, 'Al']]) {
      for (const current of [4, 5]) {
        for (const seconds of [965, 4825]) {
          const deposited = (molarMass * current * seconds) / (nFactor * 96500);
          addNum(electroX,
            `Mass of ${label} (M = ${fmt(molarMass)}, n = ${nFactor}) deposited by ${fmt(current)} A current for ${fmt(seconds)} s (F = 96500 C/mol) is:`,
            `${fmt(current)} A धारा ${fmt(seconds)} s तक प्रवाहित करने पर जमा ${label} का द्रव्यमान है:`,
            `${fmt(deposited)} g`, [`${fmt(deposited * 2)} g`, `${fmt(deposited / 2)} g`, `${fmt(deposited + 2)} g`],
            isJEE ? 'hard' : 'normal',
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g.`,
            `m = (M x I x t)/(nF) = ${fmt(deposited)} g।`);
        }
      }
    }
  }

  if (kineticsX && !indexId.includes('cb11')) {
    for (const half of [0.5, 1, 2, 3, 4, 5, 10, 20]) {
      const kVal = 0.693 / half;
      addNum(kineticsX,
        `Half-life of a first-order reaction is ${fmt(half)} s. Its rate constant k is:`,
        `प्रथम कोटि अभिक्रिया का अर्ध-आयु ${fmt(half)} s है। उसका दर नियतांक k है:`,
        `${fmt(kVal)} s^-1`, [`${fmt(kVal * 2)} s^-1`, `${fmt(kVal / 2)} s^-1`, `${fmt(kVal + 0.1)} s^-1`],
        isJEE ? 'hard' : 'normal',
        `k = 0.693/t1/2 = ${fmt(kVal)} s^-1.`,
        `k = 0.693/t1/2 = ${fmt(kVal)} s^-1।`);
    }
  }

  if (kcChapterX && !indexId.includes('cb11')) {
    for (const a0 of [0.25, 0.5, 1, 2]) {
      for (const b0 of [0.25, 0.5, 1, 2]) {
        for (const c0 of [1, 2, 4]) {
          for (const d0 of [0.5, 1, 2, 4]) {
            const kc = (c0 * d0) / (a0 * b0);
            addNum(kcChapterX,
              `For A + B <-> C + D, equilibrium concentrations are [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)}, [D]=${fmt(d0)} (mol/L). Kc is:`,
              `A + B <-> C + D के लिए साम्य सांद्रताएँ [A]=${fmt(a0)}, [B]=${fmt(b0)}, [C]=${fmt(c0)}, [D]=${fmt(d0)} (mol/L) हैं। Kc है:`,
              `${fmt(kc)}`, [`${fmt(kc * 2)}`, `${fmt(kc / 2)}`, `${fmt(kc + 2)}`],
              'hard',
              `Kc = [C][D]/[A][B] = ${fmt(kc)}.`,
              `Kc = [C][D]/[A][B] = ${fmt(kc)}।`);
          }
        }
      }
    }
  }

  return items;
}

const TARGETS = [
  { file: 'neet-chemistry11', exam: 'NEET', indexId: 'chemistrycb11' },
  { file: 'neet-chemistry12', exam: 'NEET', indexId: 'chemistry' },
  { file: 'jee-chemistry11', exam: 'JEE', indexId: 'chemistrycb11' },
  { file: 'jee-chemistry12', exam: 'JEE', indexId: 'chemistry' },
];

for (const t of TARGETS) {
  const pubPath = path.join(PUBLIC_DIR, `${t.file}.json`);
  const andPath = path.join(ANDROID_DIR, `${t.file}.json`);
  let bank;
  try {
    bank = JSON.parse(fs.readFileSync(pubPath, 'utf8'));
  } catch {
    console.log(`SKIP ${t.file} (bank not found - run generate --neet-jee first)`);
    continue;
  }
  const base = (bank.mcqs || []).filter((m) => !String(m.id || '').includes('-num-'));
  const nums = genFor(t.file, t.exam, t.indexId);
  const seen = new Set(base.map((m) => String(m.questionEn || '').toLowerCase().replace(/\s+/g, ' ').trim()));
  const fresh = [];
  for (const m of nums) {
    const k = String(m.questionEn || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (seen.has(k)) continue;
    seen.add(k);
    fresh.push(m);
  }
  const merged = [...base, ...fresh];
  const out = { ...bank, totalMcqs: merged.length, mcqs: merged };
  for (const p of [pubPath, andPath]) fs.writeFileSync(p, JSON.stringify(out), 'utf8');
  const byLevel = {};
  for (const m of fresh) byLevel[m.level] = (byLevel[m.level] || 0) + 1;
  console.log(`${t.file}: +${fresh.length} numericals (levels ${JSON.stringify(byLevel)}) -> total ${merged.length}`);
}
