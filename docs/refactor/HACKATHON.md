# LoL frontend port: Val's frontend, LoL's colors

## Summary

The LoL scouting app (`frontend/`) takes the frontend of the VALORANT app: its folder layout, URL model, shell, team pages, shadcn parts, shared blocks, page heads and filters. Every color stays LoL's own: the theme tokens, backgrounds, text, borders and hover, active and disabled states. All of LoL's features keep working on main's v71 API.

The work runs on `refactor/lol-frontend` (design-system with main merged in). Each task has its own branch `refactor/<task>` and a pull request into it, with green CI and a Junie Lite review. Nothing goes into `main` from here.

Docs: [plan](03-plan-final.md), [progress](PROGRESS.md), [Val analysis](01-val-analysis.md), [LoL analysis](02a-lol-analysis.md), [diff](02-diff.md), [Junie review](04-junie-review.md).

## Plan

26 tasks plus D1, in five phases. Teal is the critical path.

```mermaid
flowchart LR
  subgraph prep [Prep]
    P1[P1 compare scripts and before snapshots]
  end
  subgraph contract [Contract]
    T0[T0 every page on the v71 API]
  end
  subgraph spine [Spine]
    S1[S1 tooling] --> S2[S2 format pass] --> S3[S3 folder move] --> S4[S4 styles and parts]
    S4 --> S5a[S5a URL model and routes] --> S5b[S5b shell, team pages, filters]
    S4 --> S6a[S6a shared blocks]
    S5b --> S6b[S6b PageHead and page filters]
    S6a --> S6b
    S5b --> E1[E1 e2e on the new URLs]
  end
  subgraph lanes [Fan-out, at most 4 at once]
    L1[L1 Start]
    L2[L2 Draft board]
    L3[L3 Players] --> L9[L9 Accuracy and About]
    L4[L4 Objectives and Jungle]
    L5[L5 Vision and fights]
    L6[L6 Economy]
    L7[L7 Head to head]
    L8a[L8a Report editor] --> L8b[L8b Report sheet]
  end
  subgraph closing [Closing]
    C1[C1 unit tests]
    C2[C2 final e2e]
    C3[C3 dead code]
    C4[C4 docs]
    V1[V1 final gate and after screenshots]
    C1 --> C3
    C2 --> C3 --> C4 --> V1
  end
  D1[D1 SVG diagrams]
  P1 --> T0 --> S1
  S5b --> L8a
  S6a --> L8a
  S6b --> lanes
  E1 --> lanes
  lanes --> C1
  lanes --> C2
  classDef path fill:#e3f2ef,stroke:#1a7f72,color:#10302b
  class P1,T0,S1,S2,S3,S4,S5a,S5b,S6b,L2,C2,C3,C4,V1 path
```

Diagrams in SVG: [before](../img/2026-12-18-frontend-before.svg), [after](../img/2026-12-18-frontend-after.svg), [URL model](../img/2026-12-18-url-model.svg), [color layers](../img/2026-12-18-color-layers.svg), [plan](../img/2026-12-18-refactor-plan.svg), [request flow](../img/2026-12-18-request-flow-after.svg).

## Screenshots

Before is the design-system build on its own API (v25). During is the production build right after the S5b merge (`5ad3304`, Val's shell and team pages, page bodies still LoL's), on the v71 API. After is the production build after the Phase 8 fixes (`9245e90`), on the v71 API. Cloud9 Kia, dark and light, phone (375) and desktop (1440).

| Page | Before | During | After |
| -- | -- | -- | -- |
| Start | ![](screens/before/start-dark-desktop.png) | ![](screens/during/start-dark-desktop.png) | ![](screens/after/start-dark-desktop.png) |
| Draft board | ![](screens/before/draft-dark-desktop.png) | ![](screens/during/draft-dark-desktop.png) | ![](screens/after/draft-dark-desktop.png) |
| Players | ![](screens/before/players-dark-desktop.png) | ![](screens/during/players-dark-desktop.png) | ![](screens/after/players-dark-desktop.png) |
| Vision and fights | ![](screens/before/maps-dark-desktop.png) | ![](screens/during/maps-dark-desktop.png) | ![](screens/after/maps-dark-desktop.png) |
| Match report | ![](screens/before/report-dark-desktop.png) | ![](screens/during/report-dark-desktop.png) | ![](screens/after/report-dark-desktop.png) |

Phone (375 px), light theme:

| Page | Before | After |
| -- | -- | -- |
| Start | ![](screens/before/start-light-phone.png) | ![](screens/after/start-light-phone.png) |
| Draft board | ![](screens/before/draft-light-phone.png) | ![](screens/after/draft-light-phone.png) |
| Vision and fights | ![](screens/before/maps-light-phone.png) | ![](screens/after/maps-light-phone.png) |

Every page in both themes and both sizes is in `screens/before/`, `screens/during/` and `screens/after/` under the same file names.

## Key decisions

| Decision | Choice |
| -- | -- |
| Base | `refactor/lol-frontend` is `feat/design-system` with `main` merged in, so the port runs on main's v71 API |
| Colors | LoL's tokens everywhere; Val parts take LoL's state colors. A color LoL lacks is asked first |
| Team badges | Val's badges as they are (`--badge-1..10`, `--badge-ink`) |
| Row stripe | Allowed, derived from LoL's `--muted` with `color-mix` |
| Grain | Val's grain overlay on top of LoL's background |
| Card shadow | Val's offset shape drawn with LoL's `--shadow-ink`; none in dark |
| First visit | `/` opens the saved team or Val's `/teams` picker |
| Data main removed | Follow main: remap where main names a replacement, remove the rest, one row each in the plan |
| New Val pages | Not in this port (`/flags`, `/history`, `/protect`, `/replay`) |
| Pull requests | One per task into `refactor/lol-frontend`, squash-merged after green CI and a Junie Lite review |
