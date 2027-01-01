# components

What is drawn. A folder per page or per part of the app; what only one page uses stays in the folder of that page.

| Folder | What is in it |
| -- | -- |
| `shared/` | parts that several pages use: `cards/`, `charts/`, `layout/`, `pictures/` and `tips/` (tooltips) |
| `app/` | the frame around every page: `sidebar/`, `footer/`, `backdrop/`, `winter/`, the intro and the theme |
| `page-head/`, `filters/` | the top of every page, and its filters |
| `teams/` | the list of teams, badges and logos |
| `map/` | the map, its marks, `heat/` and the playback, and `vision/` for wards and fights |
| `history/`, `match/` | past matches as rows and cards, and the page of one match |
| `dash/`, `start/` | the tiles and the answer of the Start page |
| `draft/` | the Draft page: `room/` is the draft itself, `plan/` what stands under it |
| `champions/`, `items/`, `players/`, `economy/` | the pages of the same name |
| `objectives/` | Objectives and Jungle; `early/` is the time before 14:00 |
| `matchup/`, `forecast/` | Head to head, and Beat the forecast |
| `report/` | the match report: `sheet/` is the paper, `editor/` changes it |
| `accuracy/`, `about/`, `legal/` | pages without a team |
| `errors/` | what stands there when something failed, with one message for each error code |
| `design/` | the page `/design`: every shared part, with sample numbers in `samples/` |
| `ui/` | basic controls from shadcn/ui |

A component may import `hooks` and `lib`; they never import a component. The look is in [docs/design.md](../../../docs/design.md).
