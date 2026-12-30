---
name: 3doptix-analysis
description: "Run and interpret ray-trace simulations and optical analyses on a 3DOptix setup: spot diagrams, incoherent or coherent irradiance maps, PSF, MTF, wavefront, distortion, field curvature, encircled energy, coherent phase, polarised spot, spectral collection, spot size, focus position, collection efficiency, beam footprints, ray tables and CSV export, rendering analysis images, and comparing results between runs. Use when the user asks to simulate, ray-trace, analyse, measure, plot or report on a setup's optical performance. Not for building a setup (3doptix-design) or fixing a broken one (3doptix-edit-and-troubleshoot)."
---

# 3DOptix — Simulation & Analysis

Simulations and analyses consume the user's quota. **Never call `3doptix_simulation_run` or
`3doptix_analysis_run` without explicit confirmation** (conventions §C1), and never run an analysis the user did not
choose or approve in a plan.

Paths count from this skill's folder, also in reference files. The `3doptix-workflow` skill of this plugin holds the texts that
all skills share: the conventions (part 2 of its SKILL.md, §C1 to §C12), the placement checks (part 3, §K1 to §K8) and the
reference files. If one of its files doesn't exist, stop before you build, change or run anything. Tell the user
that the plugin is incomplete, and to install the whole plugin.

**Read first:** part 2 of `../3doptix-workflow/SKILL.md`. Before offering or running any analysis, read
`../3doptix-workflow/references/analysis-workflow.md`. For ray data, beam sizes, RMS radius or CSV export, read
`../3doptix-workflow/references/ray-table.md`. For PSF, MTF, wavefront, distortion or field curvature of an imaging lens, read
`../3doptix-workflow/references/optimization-workflow.md` and use its flow instead of the source and detector checks in §1 and all of §2–§5.
Those analyses need no light source, no detector, no ray trace and no GPU time, and the user's request for one is
the go-ahead.

---

## 1. Check the setup is ready

1. Resolve the setup (`3doptix_setup_get` with the exact name; `3doptix_setup_list` with `limit: 200` if that fails); share the widget URL if not yet shared.
2. Run the pre-simulation audit (`../3doptix-workflow/SKILL.md` §K8): at least one **active** source,
   the expected detectors, no duplicates.
3. If an existing, still-current simulation already answers the question (which surface loses rays, where the
   beam goes, a rough beam size), answer from the ray table — do not re-simulate.

## 2. Run the ray trace

1. Summarise what will run (sources, wavelengths, detectors) and ask: *"Ready to run the simulation?"* Skip the
   question when an approved plan lists this run.
2. `3doptix_simulation_run`.
3. `3doptix_simulation_analyze` with `raysUrl` = `results/data/ray_table` and `mapsUrl` = `maps_url` from that answer,
   copied exactly (conventions §C12). Always add `setupIdentifier`, or no detector metrics come back:
   - `format: "summary"` for the first look — compact, still structured.
   - `format: "json"` when you need `surfaceHits` (ray table, CSV, per-surface
     footprints, refractive-index check).
   - `format: "console"` only when a full human-readable report is more useful.
   Say which format you are using when you go beyond `summary`.
4. Store `surfaceHits` and `detectorPerformance` as the session ray table; **replace** it after every
   new simulation, never merge.

## 3. Present the baseline

Ray-hit statistics, detector collection efficiency, the main losses (which surface), and the beam
footprint at the detector. These come from a sample of at most 1000 rays per source: give them as estimates.

**If the beam misses the detector, or collection is far below what the design predicts, stop here.** Analyses
on a broken geometry mislead. Low collection is normal for screen and omnidirectional sources, beam splitters
and spectrometers. Diagnose it first (the `3doptix-edit-and-troubleshoot` skill has the troubleshooting tree).

**Compare with a prediction.** Before the run, write down the number you expect and the formula behind it
(magnification, focus position, beam diameter, fringe spacing, line position). Afterwards show expected, simulated
and the difference, and explain a difference that matters. Say which numbers were simulated and which were
calculated.

## 4. Offer analyses

Apply the applicability rules in `../3doptix-workflow/references/analysis-workflow.md` (design type, maturity, source
coherence, ray count, collection) and present **only** the analyses that pass, in the numbered offer
format from that reference. Wait for the user to choose.

Prefer answers that need no analysis run: focus position, footprints and lost rays come from
`3doptix_simulation_analyze` data. So do RMS radius and centroid, as estimates. Power, peak irradiance and the
shape of the spot need `3doptix_analysis_run`.

## 5. Run the chosen analysis

1. `3doptix_parts_list` → light-source part IDs (type 8). `meta/numRays` needs the part `id` of
   **every** one, switched-off sources too (0 rays is allowed).
2. Surface IDs come from `3doptix_parts_get_detailed` (the detector's surface, usually).
3. `3doptix_analysis_run` — it configures the analysis **and** runs the simulation in one call.
   Use the exact `meta/name` strings and presets in the reference; call
   `3doptix_get_tool_guide("analysis_run")` when unsure.
4. Pick the right result file: one run returns several (`../3doptix-workflow/references/analysis-workflow.md`, "Reading the Numbers").
   Render: `3doptix_analysis_render(analysisUrl, mapsUrl, mode: "image", displayType: "FALSE_COLOR")`
   and present the image. `mode: "zip"` when the user wants plain image + overlay + metadata.
5. Annotate as the reference's presentation table says. Read "Reading the Numbers" there first: it says which number
   comes from which tool and how to read the picture. Do that before you quote a power or compare two results.

Then ask: *"Would you like to iterate, run additional analyses, or move to a different step?"*

## 6. Change or remove a configured analysis

- `3doptix_analysis_update` changes an existing analysis configuration (type, rays, resolution).
  It cannot move it to another surface — delete and recreate instead. Same allowed-type list as `analysis_run`.
- `3doptix_analysis_delete` removes one — confirm first; the analysis IDs come from `3doptix_surface_get`.
  Removing unused analyses speeds up later simulations.

## 7. Compare runs

When the user changes something and re-runs, keep a small run log and present deltas:

| Run | Change | Collection | RMS radius | Centroid (x, y) | Notes |
|---|---|---|---|---|---|
| 1 | baseline | 97.8 % | 41 µm | (0.00, 0.00) | |
| 2 | Lens 2 z: 50 → 52 mm | 97.6 % | 18 µm | (0.00, 0.01) | near focus |

Only compare runs with the same source settings and ray count; say so when they differ. When comparing two
variants, change only the thing under test and report ratios. Running an analysis
again with the same settings overwrites its earlier files, so render or download each result before the next run.
For a structured multi-iteration optimisation, switch to `3doptix-optimize`.
