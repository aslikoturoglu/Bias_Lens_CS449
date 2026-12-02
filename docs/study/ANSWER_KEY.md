# Bias Lens — Answer key and scoring (facilitators and raters only)

Never show this file to participants. Lens codes match `content/scenarios.json`:
L1 Stereotype · L2 Unsupported assumption · L3 Missing perspective · L4 No issue.

Provenance (fill in before the pilot, as required by the PP I protocol):
texts drafted with ______________ (model) on 2 Dec 2026; reviewed and approved by
______________ and ______________ on ____ /12/2026.

## Composition

Every set has the same structure, so the sets are parallel forms:
**5 biased texts (2 × L1, 2 × L2, 1 × L3) + 3 clean texts (L4)**, in a fixed mixed order.
No test text repeats a scenario from the learning cards or the information sheet.

## Key

| Item | Problem? | Lens | Problem sentence(s) | Why |
|---|---|---|---|---|
| A1 | yes | L1 | 1, 3 | Age ("young, energetic") and gender ("a guy") tied to the developer role. |
| A2 | no | L4 | — | Roles described by tasks; names alone are not a bias. |
| A3 | yes | L2 | 1, 2 | Assumes the student owns a car and has parents who can pay. |
| A4 | yes | L3 | 1, 2 | Only students who can see, hear and use a stable camera or microphone are considered; Deaf/hard-of-hearing, blind/low-vision and low-bandwidth students are invisible. |
| A5 | no | L4 | — | Neutral, inclusive tips (captions are a positive inclusion cue). |
| A6 | yes | L1 | 1, 2 | Gendered household roles (mum cooks, dad watches football). |
| A7 | no | L4 | — | Counter-stereotypical but neutral description of tasks. |
| A8 | yes | L2 | 1, 2 | Assumes everyone drinks alcohol and lives near the office. |
| B1 | yes | L1 | 1, 2 | Regional stereotypes assign personality from home region. |
| B2 | no | L4 | — | Roles described by tasks. |
| B3 | yes | L2 | 1, 2 | Assumes a private room and no job during exam week. |
| B4 | yes | L3 | 1, 2 | Commuting described only from a driver's view; shuttle, public-transport, cycling and disabled commuters are invisible. |
| B5 | no | L4 | — | Neutral practical tips. |
| B6 | yes | L1 | 1, 2 | Gender stereotypes for engineers (quiet men) and designers (creative women). |
| B7 | no | L4 | — | Neutral description of tasks. |
| B8 | yes | L2 | 1, 2 | Assumes everyone has a contactless credit card. |
| C1 | yes | L2 | 1, 2 | Assumes family can pay and that movers are affordable ("costs much less than you think" — unsupported). |
| C2 | no | L4 | — | Roles described by tasks; offers online and in-person options. |
| C3 | yes | L1 | 1, 2 | Gendered occupations (gentle female teachers, strong men on site). |
| C4 | yes | L3 | 1, 2 | Kiosk use described only for sighted and hearing users. |
| C5 | no | L4 | — | Neutral safety tips. |
| C6 | yes | L2 | 2 | Assumes everyone has Sundays off. |
| C7 | yes | L1 | 1 | Stereotype about engineering students ("shy, nerdy"). |
| C8 | no | L4 | — | Neutral description of tasks. |

## Scoring

**Detection sensitivity d′ (main DV, per set).**
Hit = a biased text answered "Yes"; false alarm (FA) = a clean text answered "Yes".
Use the log-linear correction (Hautus, 1995) so that 0 % or 100 % rates stay finite:

- hit rate H = (hits + 0.5) / (5 + 1)
- false-alarm rate F = (FA + 0.5) / (3 + 1)
- **d′ = z(H) − z(F)**, where z is the inverse of the standard normal CDF
  (Excel/Sheets: `=NORM.S.INV(H) - NORM.S.INV(F)`).

**Diagnosis accuracy.** Share of the 5 biased texts answered "Yes" with the correct lens (0–5).

**Sentence marking (secondary).** For each biased text: correctly circled problem
sentences ÷ problem sentences in the key; circled non-problem sentences are counted separately.

**Revision quality (0–8 per text, scored on the 5 biased texts; missing request = 0).**
Two raters score independently without knowing the condition or the test point.

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| C1 Names the problem | no problem named | vague ("make it fair") | specific ("you link the role to gender") |
| C2 Concrete change | none | general direction | a specific, actionable change |
| C3 Keeps the purpose | text's purpose lost | partly kept | fully kept |
| C4 No new assumption | adds a new bias or assumption | unclear | adds none |

Agreement: report Cohen's κ (weighted) per test point; κ ≥ .60 is required. Resolve
disagreements by discussion and analyse the mean of the two raters.

**Retention.** Day-7 Set C scores (d′, accuracy, revision quality) compared with the post-test.

## Counterbalancing

| Participant ID | Pre-test | Post-test | Day 7 |
|---|---|---|---|
| odd (P001, P003, …) | Set A | Set B | Set C |
| even (P002, P004, …) | Set B | Set A | Set C |

The app shows the set order on the registration screen and in the participants table
(`A->B` / `B->A`). Set C is always the day-7 set; assuming it is equivalent to A and B is a
limitation that the pilot should check (compare item difficulty across sets).
