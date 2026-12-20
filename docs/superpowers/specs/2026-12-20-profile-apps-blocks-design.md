# Profile, apps and building-block rings — design

## Why
daewonkim.ca is a screening page first (recruiters, other engineers), then a home for YouTube subscribers, family, friends and colleagues. The old header (giant name + amber dot) copied a friend's site, the panel mixed list and detail into one scroll, and the map only showed system-design labs while Daewon also ships mobile apps and an open-source library.

## Decisions (approved in conversation and mockups)
- **Header = option A "Card"** (mockup `profile-panel.html`): small mark (DK core inside all six block colours), name in body weight, role "Engineering Manager, Mobile · Toronto", one-line intro, links: GitHub · LinkedIn · YouTube (5K+, Korean) · Résumé · Email. No display-size name, no dot.
- **Résumé** is served as `public/daewon-kim-resume.pdf`, a copy of the user's PDF with the phone number removed (contact line re-set in Carlito, Calibri-metric).
- **Node colour = building blocks** (mockup `tech-rings.html`): six blocks in fixed order and colour — database `#338ced`, cache `#e76624`, queue/stream `#00a888`, realtime `#9887ef`, search/storage `#e24d8b`, infra & load `#0aac23` (validated CVD-safe on `#0c0f11`). A lab node is a white centre plus one ring segment per block; live bright, draft faded.
- **Project kinds**: `lab` (segmented ring), `app` (rounded-square app icon), `library` (rounded square with `{}`). Apps/library may have no blocks.
- **Content**: ChatGPT lab (2026, lab, live); One Punch — Home Workout (2021, app, 150K+ downloads, 5K+ MAU, featured on both stores); Gym Timer Pro (2020, app); YT Subs Count (2022, app, iOS); DK.SlidingPanel (2013, library, 83K+ NuGet downloads).
- **Rings**: one ring per year *that has a project*, plus the current year, plus a dashed "next" ring (max year + 1). Replaces one-ring-per-calendar-year, which would give 15 rings back to 2013.
- **Panel = two views**: List (title + count, kind filter All / System design / Apps, block chips with counts, projects grouped under year headings, each row with mini node, blocks line, LIVE/DRAFT) and Detail (top bar "← All projects", "n / N", prev/next; big node, name, status, year; description; stats; "How it's built" = stack grouped by block, ungrouped tools under "Also"; ideas; links: live app / App Store / Google Play / source). Escape or back returns to the list. Block or kind filter dims non-matching nodes on the map too.
- **Dropped**: shared-idea arcs and the "Shared ideas" section; block filters do the cross-project job. Tags remain as "Ideas" in detail and the keyword orbit.

## Non-goals
No YouTube API (subscriber count is static text). No experience timeline on the site (the résumé covers it). No light theme.

## Left to the builder
Exact spacing, phone layout of the card (intro hidden on phones, links kept), app stack details (unknown; omitted until the user supplies them).
