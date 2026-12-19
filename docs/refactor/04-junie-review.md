# 04. Junie review of the final plan

Junie CLI 26.12.1 (build 4289.3), model Junie Lite, run read-only on 2026-12-18 in the `refactor/lol-frontend` worktree against `03-plan-final.md` at `4ba44e2`. Command: the instructions below piped into `junie.exe --model=junie-lite`. Junie opened the plan, `contract/openapi.json` and the route and component files it cites; it changed no file.

## Instructions given

```text
Read-only review. Do not edit, create or delete any file. Do not run npm, tests, e2e, servers or any git command that changes state.

Review the migration plan docs/refactor/03-plan-final.md in this repository. It ports the Val frontend (structure, components, styling, patterns) into this LoL frontend. Rules: every LoL feature keeps working; every LoL color stays (only the approved additions in the plan); main is never touched; each task lands as one PR into refactor/lol-frontend.

Context files you may read: docs/refactor/02-diff.md, docs/refactor/PROGRESS.md, frontend/src, contract/openapi.json, AGENTS.md, frontend/AGENTS.md.

Report, in at most 30 lines, only concrete problems you can point to in the plan or the code:
1. Tasks whose order or dependencies would break the build or CI at a merge.
2. LoL features the plan could lose or break, and acceptance criteria that would not catch it.
3. Any place the plan changes or adds a color instead of using LoL's existing tokens.
4. Missing, contradictory or untestable acceptance criteria.
5. Anything else that is wrong or risky.
For each: plan section or task ID, the problem, the evidence (file:line), and the fix. Plain English. No praise, no summary of the plan.
```

## Junie's answer (verbatim)

- **T0 / LoL feature checklist:** The plan deliberately removes still-present features: Start specials, blind picks, pick order and early-ban hints; Head-to-head mirror bans and by-game-number rows; and Accuracy league facts and Report Fearless/staples rows. Evidence: `docs/refactor/03-plan-final.md:612-617,621-635`; current examples: `frontend/src/components/scout/habits-extra.tsx:74-170`, `frontend/src/routes/matchup.tsx:111-145`, `frontend/src/routes/accuracy.tsx:176-190`, `frontend/src/routes/report.tsx:82-93,123-127`. The corresponding acceptance checks do not require these widgets to remain (`03-plan-final.md:1542-1545`). Preserve equivalents through compatible data or obtain explicit exceptions; these removals do not satisfy the keep-every-feature rule.

### Changes

- **S6b:** It explicitly says Jungle’s TeamKpis use the default `/habits` window, not the season shown by the page (`docs/refactor/03-plan-final.md:1101-1104`); acceptance only checks a sample label (`:1133`). Send the page’s season to `/habits` or hide those KPIs, and test that the displayed scope matches.
- **P1 / G3:** The color scanner’s listed formats omit CSS named colors, so a new declaration such as `color: red` can pass despite the no-new-colors rule (`docs/refactor/03-plan-final.md:387-390`). Scan named-color declarations too and add a failing fixture.
- **Plan date:** It claims completed findings and decisions dated 2026-12-19 (`docs/refactor/03-plan-final.md:3-5,13`), but the supplied current date is 2026-12-18. Verify those decisions/reviews are real before treating them as settled; correct the date or mark them pending.

### Verification

- Read-only review; no tests or git commands run.

## What was done

| Junie finding | Verdict | Change |
| -- | -- | -- |
| T0 removes still-present features (Start specials, blind picks, pick order, early-ban hints; Head to head mirror bans and by-game rows; Accuracy league facts; Report Fearless and staples rows) | Correct as a reading, not a defect. The user decided on 2026-12-18 to follow main's removals (`docs/features.md`, Removed, 2026-12-14). | The "Removed with main's API" table now opens with a line that names the user exception. |
| S6b: Jungle's TeamKpis use the default `/habits` window, not the season the page shows | Valid. The KPIs would show a different scope from the scope line. | TeamKpis send `answer.scope.window`; a unit test checks the request window equals the scope line window on Jungle and on a fallback page. |
| P1 / G3: the color scanner misses CSS named colors | Valid. `color: red` would pass the no-new-colors gate. | G3 also counts CSS named colors in declarations and inline styles, with a failing fixture in P1's self-check. |
| Plan dated 2026-12-19 while the date is 2026-12-18 | Valid. The decisions are real but were mis-dated. | Every `2026-12-19` in `docs/refactor/` is now `2026-12-18`. |
