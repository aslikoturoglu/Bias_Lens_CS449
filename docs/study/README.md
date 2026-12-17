# Study materials

Everything needed to run the user study that the app itself does not cover.
The app handles registration, consent check, the learning phase (cards or information
sheet) and logging; all tests (pre, post and day 7) and the questionnaires below are
given in person, on paper.

| File | What | Who sees it |
|---|---|---|
| `TEST_SETS.md` | Pre-test, post-test and day-7 sets A, B, C (8 texts each) | participants |
| `QUESTIONNAIRES.md` | Information form, SUS, raw NASA-TLX | participants |
| `ANSWER_KEY.md` | Key, d′ and rubric scoring, counterbalancing | facilitators and raters only |

## Design

2 (method: Bias Lens cards vs. information sheet, between-subjects) × 3 (time: pre, post,
day 7, within-subjects) mixed design, n = 24 (12 per condition); 28 invited so that 24
complete day 7. The app alternates the condition across participant IDs and derives the
test-set order from the ID (odd A→B, even B→A).

## One session (≈ 35 min) + day 7 (≈ 8 min)

| Step | Time | Material |
|---|---|---|
| 1. Information sheet & consent | 3 min | the instructor's Participant Information & Consent Form, signed on paper; then the app's 4-item consent check on registration |
| 2. Information form | 1 min | `QUESTIONNAIRES.md` §1 |
| 3. Pre-test | 8 min | Set A or B (`TEST_SETS.md`) |
| 4. Learning phase | 10 min | app: cards flow **or** information-sheet screen |
| 5. Post-test | 8 min | the other set (B or A) |
| 6. SUS + raw NASA-TLX | 4 min | `QUESTIONNAIRES.md` §2–3 |
| 7. Day 7 (in person, on paper) | 8 min | Set C |

Signed consent forms are kept apart from the answer sheets and submitted with the final
report, as the instructor requires. The internal course consent form is not a formal
Ethics Committee approval.

## Analysis plan

- **d′** (main DV): 2 × 3 mixed-design ANOVA (method × time). Check normality per cell
  (Shapiro–Wilk); if violated use an aligned-rank-transform mixed ANOVA. Apply
  Greenhouse–Geisser if sphericity is violated.
- **Revision quality, diagnosis accuracy:** same model as d′.
- **SUS and raw TLX** (one measurement): independent-samples t-test, or Mann–Whitney U if
  not normal.
- Report effect sizes (partial η², Cohen's d / rank-biserial r), Cohen's κ for the two
  raters and Cronbach's α for SUS and TLX.

## Pilot (before the main study)

Run the full protocol with 2–3 people who are not in the team. Record session length,
unclear test items or instructions, scanning failures and SUS/TLX completion time; fix the
materials, then freeze them for the main study.
