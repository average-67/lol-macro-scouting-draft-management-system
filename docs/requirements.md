# Category 2 (LoL): Macro Scouting & Draft Management System

Requirements for this project, taken from the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026 pages (Overview, Official Rules, Submission Specifics, Updates) on 2026-11-28. If anything here disagrees with the [Official Rules](https://cloud9.devpost.com/rules), the rules win.

## Key dates

Submissions close on **January 12, 2027 at 11:00 PT**. Judging runs from January 27 to February 3, 2027 (15:00 PT), and the project must stay free and available for testing until judging ends. Winners are announced around February 8, 2027.

## What to Build

Build a competitive League of Legends coaching platform using a JetBrains tool that helps Cloud9's coaches eliminate spreadsheet chaos and elevate draft preparation.

Before every match, coaches deal with tracking opponent macro strategies, warding tendencies, and massive amounts of pick/ban data. The tool should accelerate this pre-match preparation.

Entrants can follow one of two featured blueprints: an **Automated Macro Scouting Tool** or a **Modular Draft Organizer supporting Fearless Draft rules**. Building our own pro-tier coaching or analytics idea is also allowed.

## Data & Resources

Official esports data from GRID is available as a resource for this category.

## Riot IP, data and assets

Riot's [General Policies](https://developer.riotgames.com/policies/general) (last updated May 29, 2025; reviewed November 29, 2026) prohibit creating or developing games using Riot IP and products that closely resemble Riot games or products in style or function. The policy lists Data Dragon, Press Kit, TFT and LoR assets for developing and marketing products, but those sources have scoped terms and are not blanket permission to use Riot IP; Press Kit logos and trademarks are limited to cases where their use is inevitable to serve the product's core value.

This is a coach-facing draft and analytics tool, not a game. It may need accurate names for League of Legends champions, items, runes, maps, teams and draft actions to identify what the data describes. Use such references only as necessary, factual identifiers—not as project branding or to imply Riot or Cloud9 endorsement. That distinction is not blanket authorization: check the current Riot policies, applicable data/API terms and hackathon rules, and obtain permission where required.

Use original product UI, charts, icons and other visual/audio assets. Do not copy Riot artwork, maps, logos, champion icons, screenshots, sounds, music or game UI without permission, or closely imitate Riot products' visual identity. Products using Riot developer tools or APIs may also have product-registration, audit, legal-notice and monetization requirements; verify which apply before using them. Any GRID use must independently follow its license. The demo video must also avoid third-party trademarks or copyrighted material/music without permission. This summary is for project planning, not legal advice.

## Core Capabilities

**Draft Tendency Analysis & Recommendations.** Analyze historical data (champion pools, patch data, recent game history) to identify the opponent's pick/ban patterns and recommend optimal Cloud9-specific draft strategies.

**Modular Draft Organizer (Fearless Draft ready).** An application that simulates and tracks pick/ban phases and supports current Fearless Draft rules, accounting for shrinking champion pools in Game 3 or Game 5 scenarios.

**Supporting Macro Context.** Analyze recent opponent matches to find macro-level patterns, such as jungle pathing tendencies and early-game objective setups, specifically to support the draft insights.

## Taking it to the next level

**Data-backed "How to Win" insights.** Instead of just listing data, generate counter-strategies, for example: "Opponent X picks Sejuani 70% of the time in Game 1. If we ban Sejuani, their Fearless Draft win-rate in Game 2 drops by 15%. Recommend banning Sejuani early."

**Live draft win-rate impact.** Display a real-time predicted win-rate percentage based on the current draft state, showing how different predicted picks and bans might change the odds as the draft progresses.

## What Judges Look For

The submission must demonstrate how the tool supports Cloud9's draft preparation through draft-tendency analysis, draft organization, or another clearly useful draft capability. Its methodology should answer real coaching questions such as:

> "What pick/ban tendencies repeat most often for this opponent?"
>
> "How does the opponent's draft strategy shift in a Fearless Draft Game 3, 4, or 5 scenario?"

## What to Submit

The project must be built with at least one JetBrains tool: a JetBrains IDE (IntelliJ IDEA, PyCharm, WebStorm, Rider, DataGrip), JetBrains Air, or Junie. Other editors may be used alongside them. YouTrack and TeamCity do not count.

The submission needs a **public code repository** (GitHub, GitLab or Bitbucket) with all source code, assets and instructions needed to run the project, and an **open-source license file** at the root that is visible in the repository's About section. Committing the `.idea`, `.junie` or `.air` folder is encouraged as evidence of JetBrains tool use.

It also needs a **working project**: a link to a working demo if it is a website, otherwise a judge-accessible build such as a repository with install instructions. Then a **text description** of the features and of which JetBrains tools were used and what each did, a short **methodology write-up** explaining the approach and how the tool solves the category's problem, and a **demo video** under three minutes, public on YouTube, showing the project working. The video must not contain third-party trademarks or copyrighted music or material without permission.

All materials must be in English. Projects that use or draw inspiration from Riot Games titles must follow the [Riot Games developer policies](https://developer.riotgames.com/policies/general).

**Bonus prize (optional): Best AI-Powered Workflow Story.** A short case study or short video showing how JetBrains IDEs, Junie or JetBrains Air helped build the project, submitted as a direct link (a file in the repository such as `AI_SHOWCASE.md` works).

## Organizer clarifications

Answers from the organizers on the hackathon's Discussions page:

A **hosted public demo** that shows statistics, charts and other results derived from the GRID data is allowed under section 4(b) of the data license, and so are screenshots and a demo video of those visualizations. Include only small excerpts of the raw data where needed to demonstrate the project; otherwise load the data from the GRID repository instead of bundling it. **Draft picks and bans are public information**, so a demo may show per-game picks and bans for any number of series. A public demo should stay online through the end of judging and does not need to be taken down afterwards, as long as the project keeps to the data license and Cloud9 does not ask for its removal.

**Other data sources**, such as GRID's Riot Games Open Access program, may be used alongside the starter data. Any external dataset must be disclosed in the app or on the submission form, and its own terms must be followed.

## Judging Criteria

First, a pass/fail check that the project fits the theme and genuinely uses JetBrains tools. Then five equally weighted criteria; ties are broken in this order:

**Technological Implementation:** how thoroughly and skillfully the project uses JetBrains tools, and whether it reflects genuine effort and a working, non-trivial implementation.

**Design:** whether it delivers a complete, coherent product experience, not just a technical proof of concept.

**Potential Impact:** whether it makes a credible, specific case for solving a real problem for a real audience, and whether what is demonstrated actually addresses it.

**Quality of the Idea:** how creative and novel the concept is, and how it differs from existing concepts.

**Presentation:** whether the video clearly shows the project working end to end, and whether the pitch explains what problem is solved, who it is for and why it matters.

Judges may score from the description and video without running the project, and judging may include automated AI analysis. The organizers note that the strongest projects add their own ideas on top of the blueprints and clearly explain why the solution matters to coaches. The 2025 edition had a similar "Drafting Assistant/Predictor" category, so this project should clearly differ from those entries.

## Links

Hackathon: [overview](https://cloud9.devpost.com/) · [rules](https://cloud9.devpost.com/rules) · [submission specifics](https://cloud9.devpost.com/details/submission-specifics) · [resources](https://cloud9.devpost.com/resources) · [updates](https://cloud9.devpost.com/updates) · [discussions](https://cloud9.devpost.com/forum_topics).

Data: [GRID starter repo](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) · [GRID docs](https://docs.grid.gg/public/documentation/api-documentation/getting-started/overview).

JetBrains: [Air](https://www.jetbrains.com/air/) · [agents in the IDE](https://www.jetbrains.com/help/idea/agents-in-ide.html) · [Junie](https://junie.jetbrains.com/docs/get-started-with-junie.html) · [IDEs](https://www.jetbrains.com/ides/).

2025 edition, for inspiration only: [overview](https://cloud9-25.devpost.com/) · [project gallery](https://cloud9-25.devpost.com/project-gallery) · [submission specifics](https://cloud9-25.devpost.com/details/submissionspecifics).
