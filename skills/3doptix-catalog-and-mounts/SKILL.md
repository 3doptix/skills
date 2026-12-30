---
name: 3doptix-catalog-and-mounts
description: "Core guide for the 3DOptix MCP optical design platform. Use for general 3DOptix questions ('what can 3DOptix do?'), searching or browsing the optics, materials and optomechanics catalogs (lenses, mirrors, filters, prisms, gratings, mounts, cages, posts, rails), putting an optic into a mount, post or cage, creating custom catalog lenses, mirrors, gratings, apertures or multiplets, and any 3DOptix MCP task no more specific 3doptix skill covers. Routes to: 3doptix-design (build a new setup), 3doptix-edit-and-troubleshoot (inspect, edit or debug a setup), 3doptix-analysis (simulate and analyse), 3doptix-optimize (lens optimizer and iterative tuning), 3doptix-import (Zemax, CODE V, .opt, STEP files, templates), 3doptix-connect (connection and sign-in)."
---

# 3DOptix MCP — Core Guide

3DOptix is a cloud optical design and GPU ray-tracing platform. Its MCP server builds setups, places
optics, sources and detectors, runs simulations and renders analyses.

Paths count from this skill's folder, also in its reference files. `../../shared/` is the plugin's shared folder; the files
there name each other by file name only. If a shared file doesn't exist, stop before you build, change or run anything. Tell
the user that the plugin is incomplete, and to install the whole plugin or to copy its `shared` folder next to `skills`.

**Before any MCP call that creates, moves, configures or simulates anything, read
`../../shared/conventions.md`.** It holds the safety rules, the pose and fold conventions, and the
identifier traps that every task depends on.

---

## 1. Route to the right skill

| The user wants to… | Skill |
|---|---|
| Build a new optical system from a spec or idea | `3doptix-design` |
| Open, explain, edit, fix or debug a setup that already exists | `3doptix-edit-and-troubleshoot` |
| Run a simulation, spot diagram, PSF, MTF, wavefront, distortion, irradiance, ray table, efficiency | `3doptix-analysis` |
| Optimise a lens, or tune a layout over several iterations | `3doptix-optimize` |
| Bring in a Zemax/CODE V file, `.opt` file, STEP part, image for a screen source, or start from a template | `3doptix-import` |
| Connect, sign in, fix an auth error | `3doptix-connect` |

If one of those skills is available, load it and follow it. If it is not (some clients install
skills individually), carry on with this guide and the files in `../../shared/`.

Requests often span skills ("import my Zemax file and show me the spot diagram"): finish one stage,
then switch. Never skip a stage's approval gates because a later stage was also requested.

---

## 2. What to offer when asked "what can you do?"

- Design a new system from a spec (beam expander, collimator, relay, imaging lens, spectrometer…).
- Import Zemax `.zmx` or CODE V `.seq` lens files, `.opt` setups, and STEP parts, mechanical or optical.
- Start from a ready-made starter template (`3doptix_setup_list_starter_templates`) — always offer
  this; it is the quickest way to try the platform.
- Inspect and modify existing setups, and diagnose beams that miss the detector.
- Run ray traces and analyses: spot/irradiance, coherent phase, spectral collection, polarised spot.
- Analyse an imaging lens (PSF, MTF, wavefront, distortion, field curvature) and optimise its radii, gaps and
  glasses with the built-in optimizer.
- Tune positions and tilts of any other layout step by step against a metric.

---

## 3. Catalog search

Search before creating anything custom. With a known component type use the type-specific tool:
`3doptix_search_lens`, `3doptix_search_mirror`, `3doptix_search_filter`, `3doptix_search_prism`,
`3doptix_search_grating`, `3doptix_search_beam_splitter`, `3doptix_search_aperture`,
`3doptix_search_window`. Use `3doptix_search_all_types` only when the type is unknown.

- `query` searches the catalog text (model numbers, specs). `model_pattern` is a client-side filter
  on returned results only — it can miss a model the backend did not return.
- With an exact `number_id`, call `3doptix_optics_get` directly.
- Brand filters (`brands: ["Thorlabs"]`) cut results fastest.
- A free-text `query` ranks similar text and nearly always returns something. Check that the part you pick is what
  was asked for, not just the first hit.
- When a focal-length range returns nothing, search by subtype and brand instead (for achromats
  `lens_subtype: "Multiplets"`), or by part number in `query`, and read the focal length in the name.
- **Check the wavelength band before placing a coated part, filter or dichroic.** Read the band or centre
  wavelength in the part name and the coating in `3doptix_optics_get`. It must cover every source wavelength.
- Materials: `3doptix_material_search_by_name` → use its `number_id` as `materialId`.
- If no close match exists, pick the closest safe one, state what you chose versus the target and
  the key difference, and continue unless the difference is material.

Add a found part with `3doptix_setup_add_optics(componentNumberId = number_id)` — never the `id` field.

---

## 4. Custom catalog components

Only when no catalog part is close enough. **Read `../../shared/custom-catalog-components.md` before
any `3doptix_lens_create`, `3doptix_mirror_create`, `3doptix_grating_create`,
`3doptix_aperture_create` or `3doptix_multiplet_create` call.** It holds the radius sub-routine
(index → radii → EFL check → manufacturability), variant rules, mirror coatings and the
`optics_update` auto-clone behaviour. For source choices and the calculation tools, read
`../../shared/sources.md`.

---

## 5. Optomechanics (mounts, cages, posts, rails)

Use the optomechanics tools, not the optics search tools:

1. `3doptix_optomechanics_catalog_overview(type?)` — types, sub-types and filter values. Call it first to
   learn the valid values.
2. `3doptix_search_optomechanics(search_title, query?, type?, sub_type?, brands?, …)`.
3. `3doptix_optomechanics_get(numberId)` — one part by exact `number_id` (e.g. `"thr_km100"`).
4. `3doptix_setup_add_optomechanics(setupIdentifier, componentNumberId, label?, pose?)`.

- Pass `number_id`, not `id`.
- If `setup_add_optomechanics` fails while applying label/pose, it deletes the half-added part
  itself — do not clean up manually.
- **Mounts and housings block light.** Check that the beam clears them.
- Uploading a custom STEP part is covered by `3doptix-import`.

**To mount an optic that is already in the setup** (no pose maths):

1. `3doptix_search_mounts_for_optic(setupIdentifier, opticIdentifier, on_post: true)` — catalog mounts whose
   seat fits. If nothing is found, search again without `on_post`.
2. `3doptix_setup_add_optomechanics` with the chosen `number_id`.
3. `3doptix_optomechanics_mount_optic(setupIdentifier, mountIdentifier, opticIdentifier)` — the optic stays where it is, and the
   mount moves to it.

Afterwards move the **mount**; the optic follows. Change the height with
`3doptix_optomechanics_configure(post_height)`, never with pose y. Cage rods and positions use the same tool.
Move several parts at once with `3doptix_parts_set_poses`. Lenses of an imaging system can't stay in a mount
(`../../shared/imaging-systems.md` §2).

---

## 6. Working style

**Ask the user when** purpose, wavelength or scale is missing; several valid directions have real
trade-offs; a required spec cannot be reasonably assumed; or an approximation materially changes
the outcome.

**Don't ask when** a reasonable default exists (N-BK7, 550 nm), the answer follows from optics
principles, or a catalog search returns a close-enough part for a prototype.

The goal is a **working prototype**, not a final optimised design: move efficiently, make clear
engineering calls yourself, and stop only when a decision is genuinely the user's.
