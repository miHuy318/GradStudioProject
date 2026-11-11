# Self-assessment: PA#2 responsive prototype

Submitted by: 24120321 (student ID) — Bùi Ngọc Minh Huy (full name)
Total I claim: 83 / 100

| Criterion | Max | I claim | Evidence |
|---|---|---|---|
| 1. Three linked screens | 20 | 17 | `index.html` -> `admin.html` -> `bookings.html` through real relative links (`PROTOTYPE.md` section 3 lists each one); no `#` links; the Fix these list is covered point by point in `PROTOTYPE.md` section 4; screenshots in `screenshots/` |
| 2. Responsive at 360, 768, 1280 | 25 | 21 | nine screenshots in `screenshots/`; Console results at three widths: TODO (write what each page printed); two bugs found by the screenshots and fixed in the responsive pass (price list at 360px, brand name wrapping at 768px), see commit TODO and `AI-LOG.md` |
| 3. Semantic, valid HTML | 20 | 18 | W3C checker results in `checks/` (0 errors on all three pages); landmarks, one `h1` per page, labels on every input, no images; Accessibility pane check: TODO |
| 4. Design you can check | 10 | 8 | spacing tokens `--space-1` to `--space-6` and colour tokens in `style.css`; no `!important`; one stylesheet, no framework; body text 1rem; contrast check in the DevTools colour picker: TODO; a few values outside the scale (`rem` widths such as 36rem, 7rem, font sizes on the date row) |
| 5. The brief and the rules file | 10 | 8 | `brief.md` (ten prompts, in the order sent, with constraints and how done is checked); `CLAUDE.md` (stack, never list, one story, definition of done); the rules file lists fewer colour tokens than `style.css` has |
| 6. AI-LOG.md | 10 | 8 | one entry per page or task with `Changed` and `Rejected`; real mistakes recorded with the check that caught them (layout jump at 1280px, grid-stretched fields, price list letters at 360px, brand wrapping at 768px); remaining TODO lines to finish before submitting |
| 7. Commit history | 5 | 3 | first commit with the rules file, then one commit per page and a responsive pass: commit list TODO (`git log --oneline`); some commits mixed several files |

## What we did not manage

- The previous/next day buttons on `bookings.html` are greyed out: the date does not change.
- **Tạo booking** only opens `bookings.html`; it stores nothing.
- Chat labels on `index.html` and `admin.html` still say "Bạn" although the nav now shows the account name.
- The greyed-out footer and nav items have no wording saying they are not available yet; the brief says "plainly as not available yet", so a reader could want a word.
- On `index.html` at 360px the placeholder in the disabled chat input may be clipped at the end.
- The resource timetable scrolls sideways inside its box at narrow widths (allowed), and may also do so at 1280px.
- Only one team member so far; names and IDs are still to be filled in.

## What I would do differently

Run the three-width Console checks and take the screenshots after every page instead of at the end: the price-list bug at 360px and the brand wrapping at 768px were only found after all three pages existed. I would also write each `AI-LOG.md` entry right after the change, not from the conversation afterwards.