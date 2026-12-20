# Orbit map: replace the brain (design)

## Why
The 3D brain is too close to a friend's site. Daewon wants a project map that is clearly his own, feels a little fascinating (not flat 2D), stays professional, and grows as he ships 4–5 side projects in 2026 and 3–4 more in 2027. He picked "orbit rings" over "towers" after a side-by-side mockup (`.superpowers/mockups/orbits-vs-towers.html`).

## Goals
- A glowing core with tilted orbit rings; **each ring is a year** (2026 inner, 2027 next, and so on), and each project is a node on its year's ring.
- Looks intentional with 1 project, readable with about 10.
- Keep everything the brain page already does: the side panel, the project list, the detail view, stack chips, idea tags, drag with inertia, pinch and wheel zoom, keyboard rotation, Escape, reduced motion, and the mobile bottom sheet.

## Non-goals / anti-goals
- No Three.js or new dependencies; it stays a 2D-canvas fake-3D like today.
- No look borrowed from the friend's site: no brain, neurons or synapses anywhere in the copy.
- Not a generic space screensaver: restrained motion, the site's palette only.

## Approaches considered
- **Orbit rings (picked):** shows time, works with 1 project, reuses the existing engine.
- Towers / city: striking, but lonely with 1 project, crowded with 9, and needs Three.js to look right.
- Initials point cloud: personal, but crowds and reads as a gimmick.

## Design
- **Data:** `Project` gains `year: number`. A ring exists for every year from the earliest project's year to the latest, plus one dashed "next" ring.
- **Scene:** core at the origin (amber glow with "DK"); one ring per year, radius growing outward; a year label on each ring. Nodes are spread evenly on their ring and drift slowly (outer rings slower). Live nodes are amber, drafts cyan. Node size stays as today.
- **Shared ideas:** faint arcs between projects that share a tag, with small pulses travelling along them. The hovered or selected project's arcs brighten; selecting a tag in the panel highlights that tag's arcs (replaces today's dashed arcs).
- **Selecting:** clicking a node or list row opens the panel as now and rotates the scene so the node turns toward the viewer; the orbit drift pauses while something is selected. The orbiting keywords around the selected node stay.
- **Ambient:** a sparse faint star field; a tap on empty space still sends a ripple (it lights the rings instead of neurons).
- **Copy:** "brain" and "neurons / synapses" are removed. The meta line becomes e.g. "2 orbits · 1 project"; aria-label and hint text say "orbit map".

## Left to the builder
Exact radii, speeds, glow sizes, and label collision handling, tuned against screenshots at 1, 5 and 9 projects on desktop and phone widths.
