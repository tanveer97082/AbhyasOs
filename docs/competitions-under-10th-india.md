# Under-10th Competition Exams — Pure India List (Class 6–10)

> Ye list AbhyasOS project ke tracks (`src/ui/abhyasBrand.ts`) aur all-India exams ko
> milakar banayi gayi hai. **Top Level** exams ko sabse upar alag se rakha gaya hai —
> inhi mein National Govt admission, scholarship aur International Olympiad pathway milta hai.

---

## ⭐ TOP LEVEL — Under-10 National Exams (sabse upar, alag tier)

Ye woh exams hain jinka fayda sabse zyada hai: free/quality school mein admission,
paisa scholarship, ya India ko International Olympiad mein represent karne ka rasta.

| Exam | Class | Kya milta hai | Organizer |
|---|---|---|---|
| **JNVST** (Navodaya) | 6 aur 9 | Jawahar Navodaya Vidyalaya (free residential school) mein admission | NVS |
| **AISSEE** (Sainik School) | 6 aur 9 | Sainik School / New Sainik School mein admission, NDA ki taiyari ka base | NTA / SSS |
| **RMS CET** (Rashtriya Military School) | 6 aur 9 | 5 RMS schools (Chail, Ajmer, Dholpur, Belgaum, Bengaluru) mein admission | NTA / MoD |
| **NMMS** | 8 | ₹12,000/saal scholarship Class 9–12 tak (Govt/Aided school + income limit) | State Govt / MoE |
| **NSEJS → INJSO → IJSO** | 8, 9, 10 | Junior Science Olympiad — ISRO/HBCSE-IAPT route se International Junior Science Olympiad tak | IAPT |
| **IOQM → RMO → INMO → IMO** | 8–12 eligible (8–10 bhi de sakte) | Maths Olympiad — International Mathematical Olympiad tak ka rasta | MTA(I) / HBCSE |

Project tracks bhi yahi Top Level group mein hain: `navodaya_jnvst`, `sainik_school`,
`rms_cet`, `nmms_scholarship`, `junior_olympiads` (NSEJS→IJSO), `ioqm_imo`.

---

## Class-wise Quick Map

| Class | Top Level exams | Dusre exams |
|---|---|---|
| **6** | JNVST, AISSEE, RMS CET | Simultala (Bihar), EMRS, AMU/JMI school entrance, School Olympiads (Class 1–10) |
| **8** | NMMS, NSEJS, IOQM, RMS/AISSEE Class 9 route ki taiyari | EMRS, School Olympiads, INSPIRE-MANAK |
| **9** | JNVST (lateral), AISSEE, RMS CET, NSEJS, IOQM | AMU Class 9, EMRS Class 9, School Olympiads |
| **10** | NSEJS, IOQM (agar age/class eligible) | AMU/JMI (jahan applicable), School Olympiads, INSPIRE-MANAK / NCSC project |

---

## Dusre Exams (Foundation / State / Single-Institution)

| Exam | Class / Level | Note |
|---|---|---|
| **Simultala** | 6 (Bihar) | Simultala Awasiya Vidyalaya entrance — sirf Bihar |
| **AMU Entrance** | 6, 9, 11 | Aligarh Muslim University school entrance |
| **JMI Entrance** | School level | Jamia Millia Islamia school entrance |
| **EMRS Selection Test** | 6, 9, 11 | Eklavya Model Residential School — ST students ke liye |
| State residential school entrances | 6, 9 | Jaise Odisha OAVS, Jharkhand Netarhat — har state ka apna exam |

Project tracks: `simultala`, `amu_entrance`, `jmi_entrance`, `emrs_selection`.

---

## School Olympiads (Private, Class 1–10) — Practice & Certificates

Ye school ke through hote hain, fees lagti hai, aur fayda practice/certificate/rank tak
hota hai. Admission ya govt scholarship nahi milta.

- **SOF:** IMO (Maths), NSO/ISO (Science), IEO (English), IGKO (GK, 1–10), ICSO/NCO (Computer), ISSO (Social Studies), IHO (Hindi)
- **SilverZone:** iOM, iOS, iOEL, iIO/icSO, ISSO
- **Unified Council:** NSTSE (Science+Maths), UIMO, UIEO, UICO/UCO
- **International in India:** Math Kangaroo India, Bebras Challenge (computational thinking/coding)

Project track: `private_school_olympiads` (SOF / SilverZone / Unified Council / Kangaroo / Bebras).

> **Note:** SOF ka "NSO" aur IAPT ka "NSEJS" alag-alag hain. NSO school-level private olympiad
> hai; NSEJS govt Olympiad pathway (IJSO) ka pehla step hai — isliye NSEJS Top Level mein hai.

---

## Innovation / Project Competitions (Exam nahi, Project based)

| Competition | Class / Age | Kaise hota hai |
|---|---|---|
| **INSPIRE-MANAK** (DST) | 6–10 (age 10–15) | School 5 ideas nominate karta hai; selected ko ₹10,000 award, district→state→national exhibition |
| **National Children's Science Congress** | Age 10–17 | 2 students ki team + guide teacher, science project presentation |
| **Atal Innovation Mission — ATL** | 6–12 (ATL schools) | Tinkering/innovation challenges school level par |

Ye MCQ exam tracks nahi hain, isliye AbhyasOS ke exam tracks mein nahi rakhe gaye —
sirf is list mein diye gaye hain taaki poori jaankari mile.

---

## ⚠️ Band / Confusing Exams (purani lists mein dikhte hain)

- **NTSE (Class 10):** Pehle NCERT ka bada scholarship exam tha, lekin **2021 ke baad se on-hold hai** — abhi koi naya exam/form announce nahi hua. "NTSE 2026 registration" wali third-party sites se savdhaan rahein; official sirf NCERT website hai.
- **KVPY:** 2022 mein band ho gaya tha. Purani lists mein ab bhi dikhta hai, lekin ab nahi hota.

---

## Summary

- **Top Level (6):** JNVST, AISSEE, RMS CET, NMMS, NSEJS→IJSO, IOQM→INMO — yahi under-10 ke
  asli national-level exams hain.
- **Foundation/State (5+):** Simultala, AMU, JMI, EMRS + har state ke residential school exams.
- **School Olympiads:** SOF, SilverZone, Unified Council, Kangaroo, Bebras — practice ke liye achhe,
  lekin Top Level ke barabar value nahi.
- **Innovation:** INSPIRE-MANAK, NCSC, ATL — project based, exam nahi.

---

## App ke andar Exam Packs (Notes + PYQ + Revision + Test)

Har exam-based track ke andar ab ek **Exam Pack** khulta hai (Dashboard par, track select
karne ke baad) — `src/data/examTrackPacks.ts` + `src/utils/examPackUiShared.ts`:

- **Notes:** exam-pattern ke 3 sections, existing class notes se mapped
- **PYQ Practice:** previous-year *pattern* par bane 8 MCQ interactive (sahi jawab + explanation)
  — official paper ki copy nahi hai
- **Revision:** 6 one-liner flashcards + Quick Revision mode ka button
- **Mock Test:** timed test (10–15 min), timer, submit par score + explanations

Tracks covered (11): JNVST, AISSEE, RMS CET, NMMS, NSEJS→IJSO, IOQM→INMO (Top Level) +
Simultala, AMU, JMI, EMRS, School Olympiads (Foundation).
