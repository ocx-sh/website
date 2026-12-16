# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.0] - 2026-12-17

### Added

- Claim /integrations/rust/ for ocx-sh/ocx-sdk-rust *(nav)*

### Fixed

- Plan edge-rule OrderIndex from 1, Bunny reads 0 as unset *(infra)*

## [0.7.0] - 2026-11-17

### Added

- Claim /integrations/devcontainer/ for ocx-sh/devcontainer-features *(nav)*

### Fixed

- The section filter in search stays open with more than six sections *(theme)*

## [0.6.0] - 2026-11-16

### Added

- Skip files the zone already holds unchanged *(deploy)*
- ShellSession folds output and badges lines, glossary terms link themselves with a popup, the outline folds, and pages weigh less *(theme)*

## [0.5.0] - 2026-11-13

### Added

- Learn link in the landing hero *(site)*
- Sidebar groups, pages and the current page read apart *(theme)*
- A menu on every page at phone width, sections first in the drawer *(theme)*

## [0.4.1] - 2026-11-10

### Fixed

- The components skill description fits grim's 1024-character limit, and the verify gate validates every skill *(skills)*

## [0.4.0] - 2026-11-10

### Added

- Deferred page parts and the landing built from theme components

### Changed

- Preload four core Plex files, load the rest of latin on demand *(theme)*

### Fixed

- Build fonts from the pinned @fontsource files; pin the pack-smoke consumer's Pagefind *(theme)*

## [0.3.0] - 2026-10-26

### Added

- Ocx-sh/marketing claims /learn/, its embeds are frameable, onboard gains --local *(infra)*
- The Solutions menu pins a "More" group (Learn: Shorts, Podcasts) to its bottom instead of a top-nav entry *(theme)*
- "more" is a pinned rail hub of the Solutions menu, with a Learn category, instead of a special group *(theme)*
- Cache the /_shell/ header fragment at the Bunny edge *(infra)*
- Daily drift alarm for the shared header baked into each site *(ci)*
- Live header fragment and loader (/_shell/v1/, theme 0.3.0) *(theme)*

### Changed

- The pinned hub fits the page-weight and DOM budgets: preview and blurb lose their wrapper spans, Icon drops default attributes, desc ids shorten *(theme)*
- Keep Icon attributes as they were; the menu trims alone *(theme)*
- Live-header trigger sheds bytes; data-nav-rev sits on the nav root to fit the HTML budget *(theme)*
- Keep the live header's fetch out of the every-page chunk *(theme)*

### Documentation

- Nav data reaches adopted sites at runtime through /_shell/ *(skills)*

### Fixed

- Every page sheds the bytes that pushed the largest pages past the first round trip *(theme)*
- Story pages preload three fonts, not four, so install-command/short keeps its first-paint round trip *(examples)*
- The mobile menu's "more" link reads "more to learn" to assistive tech so Lighthouse's link-text audit passes *(theme)*
- Regenerate nav.d.mts for the mobile hint *(theme)*
- The Shell mobile menu's pinned hub reads "more to learn" to assistive tech *(theme)*
- Keep old _shell fragments and write current.json after the HTML phase *(deploy)*

## [0.2.3] - 2026-10-24

### Added

- Ocx.sh/catalog/ is served from ocx-sh/index's own storage zone, not a 302 to index.ocx.sh *(infra)*
- Index.ocx.sh as a replicated SSD Bunny zone *(infra)*
- The ecosystem menu is "solutions"; catalog is a publish tool, the public index docs get an entry *(nav)*
- The team page shows member cards and a get-in-touch row *(site)*
- Ocx.sh/apps/catalog/ is served from ocx-sh/catalog's own storage zone, not a 302 to GitHub Pages *(infra)*
- Ocx-sh/index's catalog zone is sh-ocx-index-catalog *(infra)*

### Fixed

- The command bar's copied check sits level with the copy icon *(theme)*

## [0.2.2] - 2026-10-23

### Added

- Markdown widgets on Sätteri; drop ./remark *(theme)* **BREAKING**
- ./markdown renders the widgets outside Starlight *(theme)*
- InstallCommand, shell logo colours, well-known links *(theme)*

### Fixed

- Footer is a line and closes the page *(theme)*
- A click on a hover-opened ecosystem menu keeps it open *(theme)*
- The components gallery drops prev/next links *(docs)*
- An escaped \{#id\} sets the heading id in MDX *(theme)*
- Ocx-theme-components description fits grim's 1024 chars *(skills)*

## [0.2.1] - 2026-10-23

### Fixed

- Shell box-sizing reaches ::before and ::after *(theme)*

## [0.2.0] - 2026-10-23

### Added

- Serve rules_ocx, ocx-sdk-python and find_ocx from ocx.sh *(infra)*
- Remark plugins for migrated docs as @ocx-sh/theme/remark *(theme)*
- Terminal fetches its cast when seen or opened, not on page load *(theme)*
- /team/ is a root-site claim, no longer a legacy proxy path *(nav)*
- Team page and the content-addressed landing section *(site)*
- Audit only the pages a branch touches, locally *(lighthouse)*
- Terminal reserves its height from the cast header *(theme)*
- Ocx.sh/docs/ and /schemas/ are served from the ocx repo's own storage zone, not the pages.dev proxy *(infra)*
- Skeleton sizes a code block from its source *(theme)*
- Smooth skeleton swap and size lock *(theme)*
- ShellSession fuses command and output fences *(theme)*
- Starlark fences highlight through Python *(theme)*
- Skeleton sizes a terminal from its cast; terminals cap at 24 rows *(theme)*
- HubGrid category filter *(theme)*
- Hand /install/ to ocx-sh/www-setup *(site)* **BREAKING**
- Turn /install/ on in merged search *(site)*
- Plain-Astro Sidebar and fetch-on-open Popover/Hint *(theme)*
- Lighthouse best of 3, metrics summary and sticky PR comment *(ci)*
- CommandPalette, CopyMenu, ProseCodeCopy, LogoTile, set-from-code and Shell layout options *(theme)* **BREAKING**

### Documentation

- Pr-11 loop retro — ledger rows and report 2026-10-08 *(retro)*
- Cutover nginx snippet as rehearsed on edge.ocx.sh *(infra)*
- Cutover run log, ocx.sh served by Bunny *(infra)*
- Consumer feedback goes to the sibling checkout *(agents)*
- Working nu and elvish commands in Tabs stories *(examples)*
- Theme 0.2.0 plan; Zag manual-trigger and value-set spec deltas *(plans)*

### Fixed

- Park colliding edge-rule indexes before apply writes *(infra)*
- Cutover pagefind check accepts Bunny's max-age=0 *(infra)*
- Registry challenge check expects the probed host *(infra)*
- Includes stay inside srcDir and refuse cycles *(theme)*
- Dedupe astro and Starlight for a locally linked theme *(theme)*
- ./remark is an expected theme export *(pack)*
- Keep Skeleton's stylesheet inlined *(theme)*
- Cutover:verify checks a Starlight docs page instead of the VitePress nav bar *(cutover)*
- Expressive Code sizes travel with its own sheet *(theme)*
- ShellSession reads like a shell *(theme)*
- ShellSession copy button and seam *(theme)*
- ShellSession copy button fits one line *(theme)*
- Expressive Code config keys Astro's content cache *(theme)*
- Lighter gallery cards *(showcase)*
- Story heights fit theme-size code *(showcase)*
- Working nu and elvish install commands *(site)*
- Keep /install/ out of merged search until www-setup deploys *(site)*
- ShellSession copied pill and toast on multi-command stories *(theme)*
- Tab after a tab switch lands on the entering panel *(theme)*
- Drop the Plex Sans italic faces, &lt;em&gt; uses synthesized oblique *(theme)*
- Team avatar as a sized AVIF, not a 400 px JPEG *(site)*
- Sanitise the Lighthouse comment and state the best-of-3 bar *(ci)*
- Post the Lighthouse summary only when every line is an allowed shape *(ci)*
- Assert dom-size-insight, Lighthouse 13 replaced the dom-size audit *(ci)*

## [0.1.1] - 2026-10-08

### Added

- HubGrid, six feature icons and a lighter Input *(theme)*
- Reusable Bunny deploy action *(deploy)*
- Bunny zones, edge rules and legacy routes as code *(infra)*
- Cutover verification, old-URL seed and runbook *(infra)*
- Root site with hub and install pages and its gates *(site)*
- Fold M0 results into rules, apply and the fake API *(infra)*
- Sandbox mirrored catalog package files at the edge *(infra)*
- Claim /integrations/cmake/ for ocx-sh/find_ocx *(nav)*
- Shell layout and entry points for plain Astro sites *(theme)*

### Documentation

- Plan, ADR 0002 and research for phase 2 *(agents)*
- Design rules from the handover *(skills)*
- HANDOVER, AGENTS, README and RELEASING for phase 2
- Pre-release action pin and the consumer Lighthouse recipe *(skills)*
- Phase-3 consumers plan and its loop goal *(plan)*

### Fixed

- Storage zones are named sh-ocx-&lt;repo&gt; *(theme)*
- Terminal start overlay transitions only on exit *(theme)*
- Environment branch policies use the deployment-branch-policies endpoint *(infra)*
- Tabs crossfade panels in one grid cell *(theme)*
- Lone code frames keep the frame opaque through a tab switch *(theme)*
- Lone code frames switch tabs instantly *(theme)*
- Declare typescript so a git-subdirectory install can run prepack *(theme)*
- WithBase always prefixes a base-relative path *(theme)*
- Dialog and Drawer eager start counts only their own content *(theme)*
- Pack-smoke's publish dry run tolerates an already-published version *(gates)*

## [0.1.0] - 2026-10-04

### Added

- Theme workspace with live example and quality gate
- @ocx-sh/theme library, storybook showcase and release pipeline
- Logo, skeleton variants and motion on every state change *(theme)*

### Fixed

- Theme code fences on story pages *(showcase)*
[0.8.0]: https://github.com/ocx-sh/website/compare/v0.7.0..v0.8.0
[0.7.0]: https://github.com/ocx-sh/website/compare/v0.6.0..v0.7.0
[0.6.0]: https://github.com/ocx-sh/website/compare/v0.5.0..v0.6.0
[0.5.0]: https://github.com/ocx-sh/website/compare/v0.4.1..v0.5.0
[0.4.1]: https://github.com/ocx-sh/website/compare/v0.4.0..v0.4.1
[0.4.0]: https://github.com/ocx-sh/website/compare/v0.3.0..v0.4.0
[0.3.0]: https://github.com/ocx-sh/website/compare/v0.2.3..v0.3.0
[0.2.3]: https://github.com/ocx-sh/website/compare/v0.2.2..v0.2.3
[0.2.2]: https://github.com/ocx-sh/website/compare/v0.2.1..v0.2.2
[0.2.1]: https://github.com/ocx-sh/website/compare/v0.2.0..v0.2.1
[0.2.0]: https://github.com/ocx-sh/website/compare/v0.1.1..v0.2.0
[0.1.1]: https://github.com/ocx-sh/website/compare/v0.1.0..v0.1.1
[0.1.0]: https://github.com/ocx-sh/website/tree/v0.1.0

