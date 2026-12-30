# Part 08 — AMU, JMI, Islamic Studies & Bihar Madarsa Board (11 Exams)

**Attach with:** `00-master-prompt-and-schema.md` + **1 subject slice** (2 chapters/turn) from `apps/php/data/exam_data/exams/by_exam/{examId}.json`.
**Exams Covered (11):** `amu`, `amu-class9`, `amu-class11`, `jmi`, `jmi-class9`, `jmi-class11`, `islamic`, `madarsa-munshi`, `madarsa-maulvi`, `madarsa-alim`, `madarsa-kamil`.

> **TERMINOLOGY PRESERVATION RULE (MANDATORY):**
> For `islamic`, `amu-class11`, `jmi-class11`, and all 4 `madarsa-*` exams, **preserve authentic Arabic terminology** (e.g., *Makharij*, *Isnad*, *Matn*, *Taharah*, *Nisab*, *Tawheed*, *Riba*, Arabic script terms/surah names) alongside clear **Hindi, English, and Urdu** explanations (where Urdu is present). Do NOT emit banned template stems (incl. Urdu `مختصر وضاحت کریں`).
>
> **CRITICAL SYNC WARNING:** `build_indices.py --apply` overwrites `by_exam/*.json` from `competitive_exams.json`! Sync edits back into `competitive_exams.json` before running `build_indices.py --apply`.

---

## 1. Exam Configs Registry (11 Exams)

| `examId` | Exam Date | Classes | Tier | Marks / Min | File Size | Live Notes | PYQ / Test / Rev Sets |
|----------|-----------|---------|------|-------------|-----------|------------|-----------------------|
| `amu` | 2027-05-10 | 6 | competitive | 100 / 120m | 364 KB | 40 | 5 / 5 / 5 |
| `amu-class9` | 2027-05-12 | 9 | competitive | 100 / 120m | 367 KB | 40 | 5 / 5 / 5 |
| `amu-class11` | 2027-05-14 | 11 | competitive | 100 / 120m | 511 KB | 54 | 7 (280) / 7 (210) / 7 |
| `jmi` | 2027-05-20 | 6 | competitive | 100 / 120m | 363 KB | 40 | 5 / 5 / 5 |
| `jmi-class9` | 2027-05-22 | 9 | competitive | 100 / 120m | 369 KB | 40 | 5 / 5 / 5 |
| `jmi-class11` | 2027-05-24 | 11 | competitive | 100 / 120m | 448 KB | 48 | 6 (240) / 6 (180) / 6 |
| `islamic` | 2027-06-10 | 5, 8, 11 | foundation | 100 / 120m | 562 KB | 56 | 8 / 8 / 8 |
| `madarsa-munshi` | 2027-03-15 | 5, 6, 7, 8 | board | 100 / 120m | 382 KB | 32 | 6 / 6 / 6 |
| `madarsa-maulvi` | 2027-03-20 | 10 | board | 150 / 180m | 663 KB | 60 | 10 / 10 / 10 |
| `madarsa-alim` | 2027-03-25 | 12 | board | 150 / 180m | 731 KB | 80 | 10 / 10 / 10 |
| `madarsa-kamil` | 2027-03-30 | 13, 14, 15 | board | 200 / 240m | 729 KB | 92 | 9 / 9 / 9 |

*(Live note baseline: ~631–684 HI / ~666–724 EN chars; starter revision sheets: 2 pts + 2 formulas each. PYQ/test MCQs already have 0 templates & full EN/explanations.)*

---

## 2. AMU & JMI Subject Tables

### `amu`, `amu-class9`, `jmi`, `jmi-class9` (40 notes each)
`math` (10 ch, 10k/8k, 40/25 MCQs, rev 15), `science` (10 ch, 10k/8k, 40/25, rev 15), `english` (6 ch, 10k/8k, 30/20, rev 10), `hindi` (6 ch, 10k/8k, 30/20, rev 10), `gk` (8 ch, 8k/6k, 30/20, rev 10).

### `amu-class11` (54 notes) & `jmi-class11` (48 notes)
| Subject (`subjectId`) | Ch | Curr Avg HI/EN | Target HI/EN | Live PYQ / Test MCQs | Rev Pts | In AMU-11 | In JMI-11 |
|-----------------------|----|----------------|--------------|----------------------|---------|-----------|-----------|
| Math (`math`) | 10 | 665 / 718 | 10k / 8k | 40 / 30 | 15 | ✅ | ✅ |
| Science (`science`) | 10 | 672 / 695 | 10k / 8k | 40 / 30 | 15 | ✅ | ✅ |
| English (`english`) | 6 | 648 / 704 | 10k / 8k | 40 / 30 | 10 | ✅ | ✅ |
| Hindi (`hindi`) | 6 | 633 / 692 | 10k / 8k | 40 / 30 | 10 | ✅ | — |
| Urdu (`urdu`) | 6 | 636 / 689 | 8k / 6k | 40 / 30 | 10 | ✅ | ✅ |
| Islamic Studies (`islamic-studies`) | 8 | 684 / 724 | 10k / 8k | 40 / 30 | 15 | ✅ | ✅ |
| GK (`gk`) | 8 | 631 / 666 | 8k / 6k | 40 / 30 | 10 | ✅ | ✅ |

---

## 3. Complete Islamic Studies Chapter/Topic Tables (`islamic` — 56 Notes)

Subjects: `quran` (8 ch, 10k/8k), `hadith` (8 ch, 10k/8k), `fiqh` (8 ch, 10k/8k), `history` (8 ch, 10k/8k), `seerah` (6 ch, 10k/8k), `arabic` (6 ch, 8k/6k), `aqeedah` (6 ch, 10k/8k), `akhlaq` (6 ch, 8k/6k).

### 3.1 Quran & Tajweed (`quran`, 8×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Makharij (Articulation Points) | Sifaat (Attributes) | Rules of Noon Sakinah | Rules of Meem Sakinah |
| 2 | Qalqalah | Madd (Elongation) | Leen Letters | Stopping Rules (Waqf) |
| 3 | Surah Al-Fatiha | Surah Al-Baqarah (Selected) | Surah Al-Imran (Selected) | Surah An-Nisa (Selected) |
| 4 | Surah Al-Maidah | Surah Al-An'am | Surah Al-A'raf | Surah Al-Anfal |
| 5 | Surah At-Tawbah | Surah Yunus | Surah Hud | Surah Yusuf |
| 6 | Surah Ar-Ra'd | Surah Ibrahim | Surah Al-Hijr | Surah An-Nahl |
| 7 | Surah Al-Isra | Surah Al-Kahf | Surah Maryam | Surah Ta-Ha |
| 8 | Surah Al-Anbiya | Surah Al-Hajj | Surah Al-Mu'minun | Surah An-Nur |

### 3.2 Hadith (`hadith`, 8×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Introduction to Hadith | Types of Hadith | Sahihain | Six Books (Kutub al-Sittah) |
| 2 | Hadith Collection | Chain of Narrators (Isnad) | Text (Matn) | Grading of Hadith |
| 3 | Forty Hadith of Nawawi | Hadith on Faith | Hadith on Prayer | Hadith on Charity |
| 4 | Hadith on Fasting | Hadith on Pilgrimage | Hadith on Character | Hadith on Knowledge |
| 5 | Hadith on Parents | Hadith on Neighbors | Hadith on Truthfulness | Hadith on Patience |
| 6 | Hadith on Leadership | Hadith on Justice | Hadith on Mercy | Hadith on Brotherhood |
| 7 | Hadith on Cleanliness | Hadith on Dress | Hadith on Food | Hadith on Sleep |
| 8 | Hadith on Death | Hadith on Grave | Hadith on Hereafter | Hadith on Supplication |

### 3.3 Fiqh (`fiqh`, 8×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Taharah (Purification) | Wudu (Ablution) | Ghusl (Bath) | Tayammum (Dry Ablution) |
| 2 | Salah (Prayer) | Adhan & Iqamah | Prayer Times | Congregational Prayer |
| 3 | Zakat (Charity) | Nisab | Zakat Recipients | Zakat on Wealth |
| 4 | Sawm (Fasting) | Suhoor & Iftar | Fasting Exemptions | Eid Prayers |
| 5 | Hajj & Umrah | Ihram | Tawaf | Sa'i |
| 6 | Halal & Haram | Food Laws | Drink Laws | Clothing Laws |
| 7 | Marriage (Nikah) | Divorce (Talaq) | Child Custody | Inheritance Basics |
| 8 | Islamic Finance | Interest (Riba) | Trade | Contracts |

### 3.4 Islamic History (`history`, 8×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Pre-Islamic Arabia | Jahiliyyah | Life Before Prophethood | Year of the Elephant |
| 2 | Life of Prophet Muhammad | Birth | Early Life | First Revelation |
| 3 | Makkah Period | Persecution | Migration to Abyssinia | Boycott |
| 4 | Madinah Period | Hijrah | Constitution of Madinah | Battles |
| 5 | Rightly Guided Caliphs | Abu Bakr | Umar | Uthman |
| 6 | Rightly Guided Caliphs (cont.) | Ali | Hasan | Muawiyah |
| 7 | Umayyad Dynasty | Expansion | Administration | Decline |
| 8 | Abbasid Dynasty | Golden Age | Baghdad | Contributions |

### 3.5 Seerah (`seerah`, 6×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Early Life of Prophet | Childhood | Youth | Marriage to Khadija |
| 2 | Prophethood | First Revelation | Early Converts | Opposition in Makkah |
| 3 | Migration to Madinah | Hijrah | Arrival in Madinah | Mosque of Prophet |
| 4 | Major Battles | Badr | Uhud | Trench |
| 5 | Conquest of Makkah | Peace | Amnesty | Farewell Pilgrimage |
| 6 | Last Days & Legacy | Death | Successors | Teachings |

### 3.6 Arabic Language (`arabic`, 6×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Arabic Alphabet | Pronunciation | Joining Letters | Vowels (Harakat) |
| 2 | Basic Vocabulary | Nouns | Verbs | Adjectives |
| 3 | Sentence Structure | Nominal Sentence | Verbal Sentence | Questions |
| 4 | Grammar | Gender | Number | Definite & Indefinite |
| 5 | Quranic Arabic | Common Words | Phrases | Verses Vocabulary |
| 6 | Conversation | Greetings | Introductions | Daily Expressions |

### 3.7 Aqeedah (`aqeedah`, 6×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Tawheed (Oneness of God) | Attributes of Allah | Shirk | Kufr |
| 2 | Angels | Jinn | Books of Allah | Prophets |
| 3 | Day of Judgment | Paradise | Hell | Divine Decree (Qadar) |
| 4 | Iman (Faith) | Articles of Faith | Signs of Faith | Levels of Faith |
| 5 | Islamic Sects | Ahl al-Sunnah | Shia | Khawarij |
| 6 | Contemporary Issues | Innovation (Bid'ah) | Sunnah | Ijtihad |

### 3.8 Akhlaq (`akhlaq`, 6×4)
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 |
|----|---------|---------|---------|---------|
| 1 | Good Character | Honesty | Truthfulness | Trustworthiness |
| 2 | Respect | Parents | Elders | Teachers |
| 3 | Kindness | Neighbors | Orphans | Poor |
| 4 | Patience | Gratitude | Humility | Forgiveness |
| 5 | Justice | Fairness | Equality | Brotherhood |
| 6 | Social Ethics | Community | Environment | Public Welfare |

---

## 4. Bihar Madarsa Board Subject Tables

- **`madarsa-munshi` (32 notes, 6 subj):** Quran & Tajweed (6 ch), Hadith (6), Fiqh (6), Arabic Language (6) — 8k/6k, 40/25 MCQs, rev 15; Urdu (4), GK (4) — 8k/6k, 30/20, rev 10.
- **`madarsa-maulvi` (60 notes, 10 subj):** Quran (8), Hadith (8), Fiqh (8), Arabic (8) — 10k/8k, 40/25, rev 15; History (6), Urdu (6), Seerah (4), Aqeedah (4), Akhlaq (4), GK (4) — 8k/6k, 30/20, rev 10.
- **`madarsa-alim` (80 notes, 10 subj):** Same 10 subjects as Maulvi expanded toward 10 ch/subject with deeper 10k/8k notes (Tier 3 for core Quran/Hadith/Fiqh/Arabic).
- **`madarsa-kamil` (92 notes, 9 subj):** Quran, Hadith, Fiqh (12 ch each), History, Seerah, Arabic, Urdu (8–12 ch each), Aqeedah, Akhlaq (8 ch each) — deep 10k/8k notes (Tier 3).

---

## 5. Checklist & Batch Prompt
- [ ] `amu` (40) | [ ] `amu-class9` (40) | [ ] `amu-class11` (54)
- [ ] `jmi` (40) | [ ] `jmi-class9` (40) | [ ] `jmi-class11` (48)
- [ ] `islamic` (56) | [ ] `madarsa-munshi` (32) | [ ] `madarsa-maulvi` (60) | [ ] `madarsa-alim` (80) | [ ] `madarsa-kamil` (92)

**Prompt:** Use Prompt `(c)` from [00-master-prompt-and-schema.md](00-master-prompt-and-schema.md) and append:
```text
Islamic/Madarsa/Urdu mode: Preserve authentic Arabic terminology (with Arabic script where relevant + transliteration) alongside clear Hindi and English explanations. Expand revisionSheets to 10-15 points and 8-12 key terms/rules.
```
