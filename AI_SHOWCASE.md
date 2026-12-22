# One agent builds, another one looks for the problem

Two people built this draft-prep tool for League of Legends coaches in under a month. Claude Code wrote most of the backend. JetBrains tools had the other job: finding what was wrong with it. Junie and Air reviewed, DataGrip and PyCharm checked the running app, Qodana checked every pull request.

![The loop: build, review, check, fix, merge](docs/img/2026-12-22-review-loop.svg)

The reviewer never edits. We check each finding against the code before anyone fixes it, and a fix starts with a test that fails.

![42 of 72 reviews led to a change, 21 found nothing, 9 were turned down](docs/img/2026-12-22-review-results.svg)

## Four cases

### The formatter that broke the agent

Junie could not read its own project skill and command. The cause was our Markdown formatter: it had turned the header of both files into ordinary text. Junie found this, excluded the folder, restored the files and ran the formatter twice to prove they stayed the same. It took 1 minute 18 seconds ([PR #5](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/5)).

**Learned:** agent settings are code. When they break, nothing fails; the agent just gets worse.

![Junie explains the broken headers and its fix](docs/img/2026-12-09-junie-frontmatter-fix.png)

### 45 teams or 44?

Our tests saw nothing wrong. A DataGrip query over the finished database showed the health check reporting 45 teams while the team list had 44. Junie reproduced it in a test and fixed it ([41e21d2](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/5/commits/41e21d27f0637b7935fe51aa41d1c14aeb1b3986)).

**Learned:** test data agrees with the code that was written for it. Query the real output too.

![DataGrip: 45 and 44 before the fix](docs/img/2026-12-09-datagrip-teams-before.png)

### Tests that could not fail

We asked Junie to review tests, not only code. One test for the Accuracy page checked that a number looked like "x/n", so the wrong number would have passed ([PR #75](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/75)). Another changed a setting that the code under test never reads ([PR #69](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/69)). Both now check the real values.

**Learned:** ask the reviewer "what bug would this test miss?"

### A forecast that saw the future

Our win chance is tested only on games the model has not seen. Junie read that test and found a leak: games starting at the same time could see each other's results. That was one of six findings in the review; Junie fixed five of them, each starting with a failing test ([PR #97](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/97)).

**Learned:** the code that measures quality needs a reviewer more than any other, because its mistakes look like good news.

## We planted ten bugs

We wanted to know how far to trust a clean review. So Claude Code hid five bugs in a copy of each app's backend, picked so that every one of our tests still passed. Junie Lite then reviewed each copy once, without being told.

![Junie Lite found 1 of the 10 planted bugs: 1 of 5 in the VALORANT app, 0 of 5 in the League app](docs/img/2026-12-22-planted-bugs.svg)

It found one: team ratings no longer faded between seasons. It missed nine, such as a survival rate that counted deaths instead of rounds. It also reported five problems we had not planted. Two were real, and both are fixed. In this app it noticed that a player's earlier champions included games played after leaving the team.

The same model did much better with a narrow task. Given five described bugs in one small module, it wrote a failing test for each and fixed all five in under three minutes. Our second look found one mistake in that fix.

**Learned:** "no findings" from one wide review proves little. Ask about one file and one question at a time, and use a second reviewer. This was one run per app with the light model, so it says nothing about larger models.

## Where agents were wrong

- We reread 15 of Junie's fixes. Three were wrong, and each had passed the tests Junie wrote for it.
- An agent committed a link to its own `node_modules` folder, which broke the pre-push check in every working copy until [PR #20](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/20).
- Nine reviews raised something we checked and turned down.

This is why a finding is checked before it is fixed, and a fix is read before it is merged.

## Limits we hit, and what we did

- **Tokens.** Real work uses a lot of them: one day of planning with Junie took [7.8 million](docs/img/2026-12-01-junie-docs-stats.png). On our heaviest backend day we used up our credits. Junie Lite, the lighter model, kept us going and proved good enough for focused reviews and small fixes. For full-time production work we would want a larger allowance.
- **Long sessions.** Two of Air's big reviews stalled before the end. The problems they had already found were still useful, and a second run with Junie Lite found 14 more. Short, narrow tasks finished far more reliably.

None of this stopped us. It changed how we work: small tasks, a clear question, and the big model only where it pays off.

## Check it yourself

Every session is a row in the [log](docs/jetbrains.md#log): the task, what the tool did, and what we kept. No GRID files, raw events or IDs appear here.
