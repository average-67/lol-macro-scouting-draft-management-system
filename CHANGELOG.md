# Changelog

Generated from the commit history with [git-cliff](https://git-cliff.org): `uvx git-cliff -o CHANGELOG.md`.

## Unreleased

### Features

- **frontend:** Init vite react app (#1)
- **backend:** Draft-prep API over the GRID data, reviewed and fixed (#5) (with Claude Code) (with Junie)
- **filters:** Meta window as the draft default (#9) (with Claude Code) (with Junie)
- **draft-habits:** Won record per side and first-pick start (#10) (with Claude Code) (with Junie)
- **sheet:** Download the draft sheet as an A4 PDF (#12) (with Claude Code)
- **matchup:** Head-to-head record, sides and picks of past meetings (#14) (with Claude Code)
- **maps:** Map layers on the Data Dragon image frame, counted from the top-left (#16) (with Claude Code)
- **eval:** Series-bootstrap spans and hits per patch (#18) (with Claude Code)
- **evaluate:** Role accuracy of the inferred player roles (#19) (with Claude Code)
- **evaluate:** Repeat tests of the macro claims as code (#24) (with Claude Code) (with Junie)
- **backend:** Side slices for objectives and economy (#26) (with Claude Code)
- **backend:** Exact windows: season or tournament with a patch range (#29) (with Claude Code) (with Junie)
- **backend:** Last 5, 10 and 20 games windows for the team routes (#30) (with Junie) (with Claude Code)
- **backend:** Alias keys, last-N cuts and patch scopes in the filters (#31) (with Junie) (with Claude Code)
- **backend:** One window per team route, echoed; filters per window; map phases (#33) (with Claude Code) (with Junie)
- Winning features, pipeline speed, match history, replay and MCP (#40) (with Claude Code) (with Junie)
- **api:** Team countries, colours and logos from the backend (#47)
- **teams:** Team names, tags and areas (#50) (with Claude Code)
- **openaccess:** Sync command for GRID Open Access states (#58) (with Claude Code) (with AI Assistant)
- **ingest:** Open Access as a second source; checkpoint, kill, objective, ward and level tables (#59) (with AI Assistant) (with Claude Code)
- **frontend:** LoL frontend on Val's layout, with the Val style sync (#92) (with AI Assistant) (with Claude Code) (with Junie) (with bury7)
- **theme:** Texus colours, Val's animated background, waves and snow controls (#93) (with Claude Code)
- **shell:** Scroll arrows and Val's phone filter row (#95) (with Claude Code)
- **golden:** Golden set, visual pages and Cloud9-first start (#97) (with Claude Code) (with Junie) (with AI Assistant)
- **legal:** Say what we store and credit GRID (#105) (with Claude Code)
- **ingest:** Items, ultimates and inhibitors from the feed (#112) (with Claude Code)
- **frontend:** Lookout, with the same shell and shared pieces as the VALORANT app (#109) (with Claude Code)
- **draft:** The Draft page answers the brief first (#110) (with Claude Code)
- **frontend:** Start and Head to head say each thing once (#113) (with Claude Code)
- **history:** Matches grouped by event, with opponent and champion filters (#114) (with Claude Code)
- **report:** One list of resizable sections with undo, the same editor as the VALORANT app (#115) (with Claude Code)
- Champions and Items pages, level times and the first inhibitor (#116) (with Claude Code)
- **frontend:** The same pages and wording as the VALORANT app (#118) (with Claude Code)
- Halftone look, picture report, filters open on Any (#124) (with Claude Code)
- **frontend:** Replay a past series against our draft lists (#125) (with Claude Code)
- **frontend:** The Accuracy page says how, on which games and against what each call was tested (#126) (with Claude Code)
- **display:** A new text size blends in (#131) (with Junie (Junie Lite, read-only review))
- **legal:** A private contact and player rights on Privacy, no logos that need permission (#132) (with Claude Code)
- **deploy:** Safe to put on Railway (#136) (with Claude Code)
- **mcp:** Ready for code mode (#137) (with Claude Code)
- **frontend:** Easier to read and to use without a mouse, and the same code in both apps (#140) (with Claude Code)
- **champions:** A row for flex champions, images no longer drag (#143) (with Junie (Junie Lite, read-only review))
- **frontend:** A little winter, and no more blinking on a page change (#147) (with Claude Code)
- **teams:** Room for every team, and honest pages for teams with results only (#148) (with Claude Code)
- **frontend:** More room, a line on every page, and the match report in the app's look (#149) (with Claude Code)
- **frontend:** One card style, and every number explains itself (#150) (with Claude Code)
- **frontend:** Fewer filters, each in one place (#151) (with Claude Code)
- **frontend:** Ready layouts and a colour for the match report (#152) (with Claude Code)
- **frontend:** Averages before totals, clearer maps, one head on every page (#153) (with Claude Code)
- **frontend:** Pages that slide in, and a snowman who dresses as the pick (#154) (with Claude Code)
- **draft:** A draft room like the pick phase on stage (#155) (with Claude Code)
- **frontend:** The snowman carries the features of the character (#156) (with Claude Code)
- **frontend:** A snowman with one look per visit and finer things in his hand (#158) (with Claude Code)
- **draft:** A draft room that works like the pick phase of the game (#159) (with Claude Code)
- **frontend:** Counts no longer open a list of games (#162) (with Junie (Junie Lite, read-only review))
- **frontend:** Counts read 12/20, right behind the percent (#163) (with Junie (Junie Lite, read-only review))
- **frontend:** Notes wait behind each title, and tests get their own button (#164) (with Junie (Junie Lite, read-only review))
- **frontend:** A calmer page head, and cards that appear on every page (#165) (with Junie (Junie Lite, read-only review))
- **start:** The calls to plan against as picture cards (#166) (with Junie (Junie Lite, read-only review))
- **players:** Bigger player buttons, the name beside the picture (#167) (with Junie (Junie Lite, read-only review))
- **start:** Open on the answer, and a page to beat our forecast (#169)
- **winter:** A small pixel-anime snowman, with penguins (#170)
- **tables:** One look for every table (#171)
- **serve:** Open the site to everyone, the password is optional (#172)
- **ui:** One look for every widget, real links and a match page (#173) (with bury7)
- **ingest:** Hold the teams of the starter data, with their Open Access games
- **open-access:** Download only series of the starter teams on request
- **ingest:** Add the other matches of opponents on request
- **ingest:** A player's and a team's numbers for every minute
- **database:** The app's own PostgreSQL database, with Alembic
- **database:** A night job that loads only what GRID changed
- **database:** One lock for all computers, the night job as an image
- **forecast:** Bans by who bans first, and a score in any order (#175)
- **api:** One game with score, gold, objectives and map, and the numbers no page showed
- **frontend:** Everything the database holds is on a page

### Fixes

- **ingest:** Data checks for draft source, Fearless and rolled-back games (#7) (with Claude Code) (with Junie)
- **evaluation:** Seat players by drafted role, not champion (#8) (with Claude Code)
- **privacy:** One game left by a season or window minus its parts, cell by cell (#11) (with Claude Code)
- **repo:** Stop tracking the frontend/node_modules link (#20) (with Claude Code)
- **sheet:** Name the window in words on the PDF brief (#23) (with Claude Code)
- **backend:** Drop the jungle start verdict (#28) (with Claude Code)
- **quality:** Qodana findings (#39) (with Claude Code)
- **qodana:** Rename shadowing names, bind possibly unset locals (#42) (with Claude Code)
- **rating:** Win estimate is null under 10 rated games (#44) (with Claude Code)
- **backend:** Read and write text files as UTF-8 on every platform (#96) (with Claude Code)
- Post-merge follow-ups and browser-pass fixes (#98) (with Claude Code)
- **web:** A deep link gets the app with status 200 (#101) (with Claude Code)
- **page-head:** Dim the figures while the new window loads (#102) (with Claude Code)
- **players:** Leave games after a move out of the earlier champions (#106) (with Claude Code)
- League gets the corrections VALORANT already has (#108) (with Claude Code)
- The league beside a team, and the exact games behind a number (#111) (with Claude Code)
- **backend:** What an independent recount found wrong (#119) (with Claude Code)
- What a last review of the League app found wrong (#121) (with Claude Code)
- Two chart series that looked alike, and kills of a team split over two IDs (#122) (with Claude Code)
- **frontend:** No source line for player countries on Terms and About (#123) (with Claude Code)
- **backdrop:** No lag or relayout on page zoom (#127)
- **shell:** Bring back the reveal, keep the footer below the first screen (#129) (with Junie (Junie Lite, read-only review))
- **export:** A GRID-only export passes its own evidence check (#128) (with Junie (Junie Lite, read-only review))
- **frontend:** The same logic as the VALORANT app for shared elements (#130) (with Junie (Junie Lite, read-only review))
- **api:** The small differences from the VALORANT app (#138) (with Claude Code)
- **draft:** The last game of a series no longer fails (#142) (with Junie (Junie Lite, read-only review))
- **filters:** Cards stay in place, only their figures change (#144) (with Junie (Junie Lite, read-only review))
- A Windows checkout passes the format check and the web tests (#145) (with Junie (Junie Lite, read-only review))
- **export:** The full export passes the leak scan and takes 50 minutes (#146) (with Claude Code)
- What the last review of security, speed and design found (#157) (with Claude Code)
- **deploy:** The server stays inside the memory Railway gives it (#160) (with Claude Code)
- **tips:** A bubble stays open after a tap (#168) (with Junie (Junie Lite, read-only review))
- **ingest:** Count the tower plates that name a player
- **ingest:** Right teams and players in both sources
- **ingest:** Count Atakhan under each of its three names
- **ingest:** Count the tower plates that name a player (#174)

### Docs

- **project:** Add project guidance and phased roadmap (#2) (with Junie)
- **plan:** Research record, new plan and task list (#3) (with Junie)
- **agents:** Allow Riot's game content, never its client (#15)
- **showcase:** Read-only reviews before every export (#22) (with Claude Code)
- **api:** The jungle verdict is a history, not a tested habit (#27) (with Claude Code)
- JetBrains log for 2026-12-12 and architecture diagrams (#34) (with Claude Code)
- **decisions:** Measured pipeline times and peaks (#45) (with Claude Code)
- **api:** Text matches the code (#46) (with Claude Code)
- **repo:** Drop the change log; frontend notes match the API (#48) (with Claude Code)
- **agents:** Working rules for check-ins, slow commands and full reviews (#103) (with Claude Code)
- Shorter docs, one home per fact, and a new AI showcase (#104) (with Claude Code)
- **showcase:** Publish the planted-bug test (#107) (with Claude Code)
- The product under its own name (#141) (with Claude Code)
- Our private database server may hold GRID data

### Code quality

- **filters:** Game_number and side on every route that takes the team filters (#17) (with Claude Code)
- **export:** Halve export time with identical output (#25) (with Claude Code)
- **backend:** Drop the PDF sheet endpoint; the report prints from the browser (#32) (with Claude Code)
- **backend:** Group the backend by command, SQL in the DAO layer (#35) (with Claude Code)
- **export:** Faster export with identical answers (#36) (with Claude Code)
- **export:** Drop the privacy-only data rules (#38) (with Claude Code)
- **api:** Same shapes as the VALORANT app (#41) (with Claude Code)
- **pipeline:** Parallel ingest, evaluate and export; MCP error bodies; StepKind (#43) (with Claude Code)
- **theme:** Phone menu stays dark in the light theme (#94) (with Claude Code)
- **e2e:** Smoke specs for the current screens (#100) (with Claude Code) (with Junie)
- **backend:** The same layout as the VALORANT backend (#117) (with Claude Code)
- **api:** The same names as the VALORANT app (#120) (with Claude Code)
- **backend:** No problems left in Qodana (#135) (with Claude Code) (with Junie)
- **backend:** Smaller modules in ingest and export (#139) (with Claude Code) (with Junie)
- **database:** Tables hold what GRID sends, everything we count is a view
- **database:** Grid_open_access_data_loading, a small image of its own for Railway
- **database:** The nightly loading is called grid_loader
- **ui:** Show shares as percents and draw the older widgets as cards (#176)
- The app reads PostgreSQL, one folder per service
- **backend:** The windows of the league agree with the games they hold (with Junie)

### Tooling

- Initial repo structure
- **repo:** Vercel entrypoint and CI follow-up to #5 (#6) (with Claude Code)
- **skills:** Python, JavaScript and React code-style skills for agent reviews (#13) (with Claude Code)
- **api:** Code-quality pass over backend, drop unused get_settings (#21) (with Claude Code)
- **deploy:** Railway config, Vercel removed, no deploy automation (#37) (with Claude Code)
- **demo:** Drop the old demo page (#49) (with Claude Code)
- Final polish, Junie review fix and regenerated client (#99) (with Claude Code) (with Junie)
- **deps:** Bump cross-spawn from 7.0.6 to 7.1.2 in /frontend (#133) (with dependabot[bot])
- **deps:** Bump minimatch from 11.0.9 to 11.0.27 in /frontend (#134) (with dependabot[bot])
- **changelog:** One line per pull request, each tool named once (#161) (with Junie (Junie Lite, read-only review))
- Merge main into railway
