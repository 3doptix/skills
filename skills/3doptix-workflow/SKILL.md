---
name: 3doptix-workflow
description: "Core guide for the 3DOptix MCP optical design platform. Use for general 3DOptix questions ('what can 3DOptix do?'), searching or browsing the optics, materials and optomechanics catalogs (lenses, mirrors, filters, prisms, gratings, mounts, cages, posts, rails), putting an optic into a mount, post or cage, creating custom catalog lenses, mirrors, gratings, apertures or multiplets, and any 3DOptix MCP task no more specific 3doptix skill covers. Routes to: 3doptix-design (build a new setup), 3doptix-edit-and-troubleshoot (inspect, edit or debug a setup), 3doptix-analysis (simulate and analyse), 3doptix-optimize (lens optimizer and iterative tuning), 3doptix-import (Zemax, CODE V, .opt, STEP files, templates), 3doptix-setup (connection and sign-in)."
---

# 3DOptix MCP — Core Guide

3DOptix is a cloud optical design and GPU ray-tracing platform. Its MCP server builds setups, places
optics, sources and detectors, runs simulations and renders analyses.

This skill has three parts: this guide (§1 to §6), the conventions (§C1 to §C12) and the placement checks (§K1 to §K8). If
another 3DOptix skill sent you here, read only the part it names, and keep to the steps and approvals of that skill.

Paths count from this skill's folder, also in reference files. If a reference file doesn't exist, stop before you build, change or run anything. Tell the user
that the plugin is incomplete, and to install the whole plugin.

**Before any MCP call that creates, moves, configures or simulates anything, read
part 2 of this skill.** It holds the safety rules, the pose and fold conventions, and the
identifier traps that every task depends on.

---

## 1. Route to the right skill

| The user wants to… | Skill |
|---|---|
| Build a new optical system from a spec or idea | `3doptix-design` |
| Open, explain, edit, fix or debug a setup that already exists | `3doptix-edit-and-troubleshoot` |
| Run a simulation, spot diagram, PSF, MTF, wavefront, distortion, irradiance, ray table, efficiency | `3doptix-analysis` |
| Optimise a lens, or tune a layout over several iterations | `3doptix-optimize` |
| Bring in a Zemax or CODE V file, `.opt` file, STEP part, image for a screen source, or start from a template | `3doptix-import` |
| Connect, sign in, fix an auth error | `3doptix-setup` |

If one of those skills is available, load it and follow it. If it is not (some clients install
skills individually), carry on with this guide and its reference files.

Reference files of this skill:

| File | Content |
|---|---|
| `references/optimization-workflow.md` | Imaging systems: PSF, MTF, wavefront, distortion, and the built-in lens optimizer |
| `references/analysis-workflow.md` | Analyses of a ray trace: choosing, running and reading them |
| `references/ray-table.md` | Ray data, beam sizes, RMS radius, CSV export |
| `references/source-and-optical-calculations.md` | Light sources and calculation tools |
| `references/custom-catalog-components.md` | Custom lenses, mirrors, gratings and apertures |

Requests often span skills ("import my Zemax file and show me the spot diagram"): finish one stage,
then switch. Never skip a stage's approval gates because a later stage was also requested.

---

## 2. What to offer when asked "what can you do?"

- Design a new system from a spec (beam expander, collimator, relay, imaging lens, spectrometer…).
- Import Zemax `.zmx` or CODE V `.seq` lens files, `.opt` setups, and STEP parts, mechanical or optical.
- Start from a ready-made starter template (`3doptix_setup_list_starter_templates`) — always offer
  this; it is the quickest way to try the platform.
- Inspect and modify existing setups, and diagnose beams that miss the detector.
- Run ray traces and analyses: spot and irradiance, coherent phase, spectral collection, polarised spot.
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

Only when no catalog part is close enough. **Read `references/custom-catalog-components.md` before
any `3doptix_lens_create`, `3doptix_mirror_create`, `3doptix_grating_create`,
`3doptix_aperture_create` or `3doptix_multiplet_create` call.** It holds the radius sub-routine
(index → radii → EFL check → manufacturability), variant rules, mirror coatings and the
`optics_update` auto-clone behaviour. For source choices and the calculation tools, read
`references/source-and-optical-calculations.md`.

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
(`references/optimization-workflow.md` §2).

---

## 6. Working style

**Ask the user when** purpose, wavelength or scale is missing; several valid directions have real
trade-offs; a required spec cannot be reasonably assumed; or an approximation materially changes
the outcome.

**Don't ask when** a reasonable default exists (N-BK7, 550 nm), the answer follows from optics
principles, or a catalog search returns a close-enough part for a prototype.

The goal is a **working prototype**, not a final optimised design: move efficiently, make clear
engineering calls yourself, and stop only when a decision is genuinely the user's.

---

# Part 2 — Conventions

Rules that apply to every 3DOptix task, whichever skill is driving it. Read this before the first
MCP call that creates, moves, configures or simulates anything.

---

## C1. Safety rules

- Never call `3doptix_simulation_run` or `3doptix_analysis_run` without explicit user confirmation.
  Both consume the user's simulation quota. When the user approves a plan that lists the runs, that approval is
  the confirmation for those runs. Ask again for any run that was not in the plan.
- Never call `3doptix_part_delete`, `3doptix_analysis_delete` or `3doptix_imaging_system_delete` without explicit
  user confirmation. Deletion is permanent.
- **The user's own parts are shared between setups.** Changing an aperture (`3doptix_aperture_configure`), an uploaded
  CAD part (`3doptix_cad_configure`) or a private optic (`3doptix_optics_update`) changes every setup that uses it.
  Say so and get a yes first, unless the part was made in this session for this setup.
- Never silently skip a failed step or constraint violation.
- Never silently resolve a spec contradiction — surface it and ask the user.
- Check for physical collisions analytically before every positional move (§K6).
- **Iteration limit:** after **2 failed attempts** at the same problem, stop. Present what was tried,
  what failed and a root-cause hypothesis, and ask the user for direction.

---

## C2. Work from live state

Conversation history goes stale the moment a part is moved. Whenever the current setup state matters,
refresh it with `3doptix_setup_get`, `3doptix_parts_list` and `3doptix_parts_get_detailed` before
deciding anything. Re-summarise earlier steps only when the user asks or a decision needs explaining.

**One editor at a time.** Before the first change to an existing setup, ask the user to close it in the 3DOptix
app and to watch the widget instead. If parts move back, vanish or appear twice, ask whether the setup is open in
the app before trying to fix anything.

---

## C3. Pose convention

Every part is placed with `pose: [x, y, z, alpha, beta, gamma]`:

- `[0–2]` — position in **mm**, also in inch setups (1 in = 25.4)
- `[3–5]` — tilt in degrees (Euler: alpha = Rx, beta = Ry, gamma = Rz)

> ⚠️ **The pose position is the part's front surface vertex, not its centre.** For a lens placed at
> `z = 10` with centre thickness 3 mm, the front CS is at `z = 10` and the back CS at `z = 13`.
> Assuming pose = centre puts every air gap off by t / 2 — in an afocal system that shows up only as
> residual divergence, never as an error. Flat mirrors put their reflective face at the pose point.
> An imported STEP part is the exception: its pose is the origin of the STEP file, often the body centre.

`3doptix_parts_get_detailed` returns the `lcs` data with front/back surface positions. Read it
before computing any separation. Do not hard-code a coordinate-system key such as `"front CS"`
unless it appears in the returned data for that part.

---

## C4. Layout convention

### C4.1 Optical axis and origin
- Put every free part on the optical axis at **y = 100 mm (101.6 mm in an inch setup)** and lay the system
  out in the **Z-X plane**. Parts added without a pose land there, and a post-mounted mount then stands with
  its post base on the table (y = 0). Never build a new layout at y = 0.
- In an existing or imported setup, keep the axis height it already uses. Read it from the optics'
  `global_pose` in `3doptix_parts_get_detailed`; don't assume 100 mm.
- A part held by a mount, a cage or an imaging system is posed relative to its holder, not to the world. Any part can
  also be referenced to another one (`ref` in `cs_data`): moving or turning that part moves everything referenced to it.
  Never give it y = 100. Move the holder, and use `global_pose` for world positions.
- Keep the layout centred near x = 0, z = 0; state any placement off the axis height explicitly.

### C4.2 Input beam
- Light source on the **−Z** side, propagating **+Z**: pose `[0, 100, −d, 0, 0, 0]` (default d = 50 mm).
- First optical element at or near z = 0. After the first fold the beam normally continues along **+X**.

### C4.3 Facing: one rule for every part

The front face sits at the pose point and the body extends along the part's local +Z. **Point local +Z
along the direction the light travels.** The rule is the same for lenses, windows, filters, detectors and
sources (a source emits along its local +Z).

| Light travels | Rotation [alpha, beta, gamma] |
|---|---|
| +Z | [0, 0, 0] |
| −Z | [0, 180, 0] |
| +X | [0, 90, 0] |
| −X | [0, −90, 0] |
| −Y (down) | [90, 0, 0] |
| +Y (up) | [−90, 0, 0] |

- **To check any part,** take α and β from its `global_pose` rotation. Its local +Z points along
  `(sin β, −sin α·cos β, cos α·cos β)`. The part faces the beam when this vector points along the light.
- **Empty analysis? Check the detector's facing first.** A detector measures on its front face. Hits in the ray
  table don't prove the facing, because hits on the back are listed too.
- **A lens may be turned on purpose**, because its best side depends on the design. A plano-convex lens, for
  example, has its curved side toward the collimated beam and its flat side toward the focus or the point
  source. A cemented achromat usually has its strongly curved outer face toward the longer distance. Behind a front
  diaphragm it is the other way round, and near 1:1 imaging both directions are worth comparing. To turn a lens, add
  180° to beta. The pose vertex is then on the exit side and the body extends toward the incoming light, so move the
  pose by the thickness to keep the lens in place. State the choice in the layout.
- Oblique arm: a beam at an angle θ from +Z toward +X needs beta = θ.
- Angles read back from the API can be an equivalent triple: [0, 180, 0] may come back as [−180, 0, −180].

### C4.4 Fold mirrors

A 90° fold mirror stands halfway between the two directions. These angles put its front (reflective)
face toward the beam:

| Incoming | Outgoing | Rotation |
|---|---|---|
| +Z | +X | beta −45° |
| +Z | −X | beta +45° |
| +X | +Z | beta +135° |
| +X | −Z | beta +45° |
| −X | +Z | beta −135° |
| −X | −Z | beta −45° |
| −Z | +X | beta −135° |
| −Z | −X | beta +135° |
| +Z | +Y (raise the beam) | alpha +45° |
| +Y | +Z | alpha −135° |
| +Z | −Y (lower the beam) | alpha −45° |
| −Y | +Z | alpha +135° |

This table is for **flat** mirrors. An off-axis parabolic mirror has its own axis: place it from its catalog data and
check the path with a trace.

For any other fold, point the mirror's local +Z along `d_in − d_out` (unit vectors of the two beam directions).

The angle 180° away reflects in the same direction but presents the **back** of the mirror: the beam then
passes through the glass and leaves displaced. Run the front-face check (§K3)
on every mirror, including the first, and on every part in a rotated arm.

---

## C5. Identifier traps

| Field | Use | Never use |
|---|---|---|
| `componentNumberId` in `setup_add_optics` / `setup_add_optomechanics` | `number_id` from search, create or get | `id` (internal search-document ID) |
| `materialId` in creation tools | `number_id` from `3doptix_material_search_by_name`, e.g. `"n-bk7_schott"` | Display name `"N-BK7"` |
| `surfaceIdentifier` in `surface_get`, `analysis_*`, `surface_scattering_update` | The surface's `id` from `parts_get_detailed`, fetched just before the call | A label, or a guessed ID |
| `aimingSurfaceId` for aimed sources | The target face's `id` in the `surfaces` list of `parts_get_detailed` | The face display name |
| Keys of `numRays` in `meta`, for `analysis_run` and `analysis_update` | Part `id` of **every** `type === 8` source in `parts_list`, switched-off ones too (0 rays is allowed) | Labels or wavelengths |

> ⚠️ **`3doptix_optics_update` on a public catalog optic** auto-clones it as a private entry with a new
> `number_id` (`cloned: true` in the response). A setup that already holds the part still references the
> old public ID — add the new `number_id` at the same pose, then delete the old part (with confirmation). Pass the **whole** object from
> `3doptix_optics_get` with your edits in it, not only the changed fields.

"`type` in `meta`" means the field `type` inside the object `meta`. Send nested objects.

`parts_list` types: 1 paraxial lens, 2 optic, 3 optomechanics or CAD part, 5 imaging system, 8 light source,
9 detector. A type 3 part with a tag like LS10 is a housing with a light source in it: it emits light in a
simulation, but `numRays` in `meta` refuses its ID. The label and the short tag the app shows (OP1, LS1, D1) both work as
identifiers.

---

## C6. Detectors

- Point the detector's local +Z along the beam (§C4.3); an unrotated detector faces a +Z beam.
- Size: at least 2× the expected spot or footprint, and within **0.0001–200 mm** per side (the API rejects larger).
- **Detectors never block light.** Rays pass through them at any `opacity`, which is a display setting only. So
  a monitor detector can stand anywhere in the path. When a downstream detector is empty, look for the cause in
  its orientation or in the optics, not in an upstream detector.

---

## C7. Widget URL

`3doptix_setup_get_widget_url` gives a live 3D view that auto-updates as parts change.

- Share it once, in the first reply after a setup is created or identified:
  *"Here is your live 3D widget — keep it open on the side. It updates as I build and modify the setup."*
- Do not regenerate it after each placement, move or simulation; re-share the existing URL when asked.
- **Anyone who has the link can view the setup.** Setups made through these tools, imported ones included, are not
  listed publicly, but link sharing is on. Say so once when you share the link. If the user doesn't want that, call
  `3doptix_setup_change_shareability(setupId, isShareable: false)`; the live view then stops working.
- Regenerate only if the user asks, the URL fails, or the session switches to another setup.
- For setups not created in this session, call `3doptix_setup_get` first and check `isShareable`.
  If false, ask before calling `3doptix_setup_change_shareability(setupId, isShareable: true)`.

---

## C8. Tool guides

Most tool descriptions end with `Call get_tool_guide('name') for ...`. The inline description is
trimmed; the full parameter list, valid values and error notes live in the guide. In lists and searches the
`markdown` format shows only 20 rows; use JSON when you need all of them. Call
`3doptix_get_tool_guide(tool_name)` whenever the description says so, when a tool has variants
(`lens_create`, `mirror_create`, `grating_create`, `aperture_create`, `analysis_run`,
`light_source_create`), or when a validation error's cause is not obvious.

Some clients show the tools with a prefix, such as the server name. Match a tool by its `3doptix_…` part.

---

## C9. Errors and service problems

- Explain what happened in plain language and propose a specific fix.
- Never substitute a component or skip a step without telling the user.
- If no MCP tool can do the job, say so, suggest an alternative (manual calculation, script, or a
  step in the 3DOptix web app) and ask how to proceed.
- **Read the error code after every run:** in `results`, the field `code` of `error`. 0 is success; anything else is a failed run.
- **Long jobs.** `3doptix_simulation_run`, `3doptix_setup_convert_seq_zmx`, `3doptix_cad_upload_and_process` and the
  imaging-system tools answer `state: "running"` with a `job_id` after about 45 s. Call the same tool again with
  `jobId` until it completes. Never start the job a second time.
- **A call that ends without an answer** (timeout, lost connection) may still have been carried out. Look before you
  repeat it:

  | Lost call | Do |
  |---|---|
  | Adding or changing parts | Read `3doptix_parts_list` first, so nothing is added twice |
  | `3doptix_analysis_run` (it has no `jobId`) | `3doptix_surface_get` on the detector shows whether the analysis exists. Its result can't be fetched later, and a new run uses quota: ask, then call it again with the same settings |
  | `3doptix_imaging_system_optimize` | Call it with `lastResult: true` and compare `created_at` with the time of your call. An older result means that yours is still running or never started: wait a minute and look again before you start another |
  | Creating or importing a setup | Read `3doptix_setup_list` first |
  | `3doptix_imaging_system_create`, `_update`, `_delete`, `_optimize_apply` | Read `3doptix_imaging_system_list` and `3doptix_parts_list` first, and repeat only what is missing |
  | Imaging-system tools that only read or calculate: `_list`, `_build`, `_prescription`, `_analyze`, `_render`, `_optimize_evaluate` | Repeat the call. `TOO_MANY_JOBS` names a run that is still going, perhaps one of another chat: wait, and don't cancel it |

- A `warning` or `warnings` entry means the result is incomplete. Tell the user.
- "GPU usage limit exceeded" means the plan's GPU allowance is used up. Retrying does not help.
- Stuck or wrongly queued simulation: ask before `3doptix_simulation_queue_clear` unless the user
  already asked to cancel, and pass the `id` of the stuck job. Without `id` it stops **all** the user's jobs,
  including runs started in the app.
- Suspected server outage → `3doptix_api_healthcheck`. Auth or account problems → `3doptix_client_status`,
  then the `3doptix-setup` skill.

---

## C10. Practical notes

| Topic | Guidance |
|---|---|
| Choosing how to optimise | Straight imaging system: the built-in optimizer. Folded, tilted or non-imaging layout: one variable at a time (`3doptix-optimize`) |
| Agent-side estimates are paraxial | For fast or wide-angle systems predictions may drift > 20 % — use smaller steps |
| `simulation_run` traces at most 1000 rays per source | Good for following the beam, and for estimates of RMS radius and centroid. Report power from an analysis with 100,000 rays or more |
| Thickness missing from part data | Read `parts_get_detailed`; if absent, assume 5 mm and say so |
| Mechanical parts block light | Mounts, housings and STEP parts imported as `OPTO_MECHANICS` absorb the rays that hit them, except on faces set to `ideal_reflector`. Check that they clear the beam |
| Unfamiliar material | Call `3doptix_calculate_refractive_index` at the design wavelength first and compare with the glass datasheet. Choose the catalog entry that matches it (for PMMA, `pmma_sultanova`) |

---

## C11. Defaults

| Parameter | Default |
|---|---|
| Lens material (generic) | N-BK7 (`n-bk7_schott`) |
| Wavelength (visible, unspecified) | 550 nm |
| Emitter size (unspecified) | Ø0.1 mm (half-width 0.05 mm) — tell the user |
| Clear aperture | CA ≥ 1.5× beam diameter |
| Optical axis height | y = 100 mm (101.6 mm in inch setups) |
| Detector size | ≥ 2× expected spot, ≤ 200 mm per side |
| AR-coated surface loss | ~0.5 % per surface |
| Uncoated surface loss | ~4 % per surface at normal incidence |
| Metallic mirror reflectance | 85–95 % |
| Collision floor | 1 mm minimum gap between elements |
| Setup name | `[SystemDescription]_YYYY-MM-DD_HH-MM`; check `3doptix_setup_list` (`limit: 200`, JSON: the markdown format shows only 20 names), append `_v2` on a clash |

---

## C12. From a ray trace to its report

`3doptix_simulation_analyze` reads the files of one run. It needs two links from the answer of
`3doptix_simulation_run`:

| Parameter | Take it from |
|---|---|
| `raysUrl` | `ray_table`, in `results` under `data` |
| `mapsUrl` | `maps_url` |

- Copy both exactly. A shortened or edited link does not work.
- Keep them while the setup is unchanged. The same run can then be read again in another format or for another
  detector, without a new simulation.
- If the links are gone, for example in a new session, don't guess them. Say so and ask before running again.

---

# Part 3 — Placement and collision checks

Run these whenever a part is added, moved, rotated or replaced, in a new setup or an existing one.
They catch the failures that never raise an error: a reversed part, a collision, a duplicate.

---

## K1. Classify the part

Classify from the type in `3doptix_parts_list`. For an optic, take the `number_id` from `3doptix_parts_get_detailed` and
read `type`, `subType`, diameter, radii and centre thickness with `3doptix_optics_get`. State the classification before
checking orientation.

| Type / subtype | Class | Checklist |
|---|---|---|
| Lens, window, filter, aperture, transmission grating | TRANSMISSIVE | §K2, and §K3 in a rotated arm |
| Mirror, reflective / blazed / echelle grating | REFLECTIVE | §K2 + §K3 |
| Detector | RECEIVER | §K4 |
| Beam splitter, prism | MIXED | §K5 |
| Optomechanics (type 3), STEP part imported as `OPTO_MECHANICS` | MECHANICAL | No optical checks, but it **blocks light**: check that it does not cut the beam. Faces set to `ideal_reflector` count as REFLECTIVE |
| STEP part imported as `OPTICS` | TRANSMISSIVE | §K2, and §K3 in a rotated arm; its pose is the origin of the STEP file, not a front vertex |

---

## K2. Transmissive and reflective parts

- When orientation matters or the part was rotated, read the front surface from
  `3doptix_parts_get_detailed`; do not rely on the pose angles alone.
- CA ≥ 1.5× the beam diameter at that position.
- Material and geometry match the spec, or the approximation is stated.
- Axial position matches the agreed layout table.
- **Reflective only:** compute the reflected direction `r = d − 2(d·n̂)n̂` with the rotation
  actually applied, state it numerically and confirm it matches the intended output direction.
  Every mirror must have a reflective surface — check catalog mirrors with `3doptix_optics_get`.
- Aperture shape, size, transmittance or phase changes → `3doptix_aperture_configure`, passing only
  the fields that change.

---

## K3. Front-face entry check

**Mandatory** for every mirror, including the first, and for every lens whose incoming beam is not along +Z. For
detectors use §K4: they may have no back CS.

1. `3doptix_parts_get_detailed` → read the `global_pose` positions of the front and back CS.
2. Compare them along the **incoming** beam axis:
   - +Z beam → require `back z > front z`
   - −Z beam → require `back z < front z`
   - +X beam → require `back x > front x`
   - −X beam → require `back x < front x`
   - +Y beam → require `back y > front y`; −Y beam → require `back y < front y`
   - oblique beam with direction d → require `(back − front) · d > 0`
3. If it fails, the part is reversed. Turn it by 180° about the axis it is rotated on (add 180° to beta, or to
   alpha for a part tilted up or down). The part turns about its front vertex, so its body moves to the other
   side: re-check the facing and the gaps on both sides (§K6). A lens that was turned on purpose is the one
   exception; confirm that the layout says so (conventions §C4.3).
4. State both coordinates and the comparison result before moving on. A reversed part can still
   produce a plausible-looking ray path.

---

## K4. Detectors

1. An unrotated detector faces a +Z beam. For a +X beam use beta = **+90°** (conventions §C4.3). It
   measures on its front face only. Check the facing by the rotation in `global_pose` (formula in conventions §C4.3),
   not by the ray-table hit count.
2. Correct a wrong orientation with `3doptix_detector_configure`, then check again.
3. Place at the expected focal/image plane; size ≥ 2× the expected spot and ≤ 200 mm per side.
4. Detectors never block light, so a monitor can stand anywhere in the path. `opacity` only changes how it looks.

---

## K5. Mixed parts (beam splitters, prisms)

- Enumerate surfaces with `3doptix_parts_get_detailed` and identify the intended input/output faces.
- Do not treat the part as a simple mirror.
- Work out the transmitted, reflected or deviated paths from the subtype and geometry.
- A tilted plate (beam splitter, dichroic, window) shifts the transmitted beam sideways by
  `t·sin θ·(1 − cos θ / √(n² − sin² θ))`, toward the side of its back surface. Shift everything downstream.
- Behind a prism or grating, first trace with a large detector, read the arrival directions and positions, then
  place and turn the real detector.
- If verifying needs temporary detectors or a simulation, ask first, and remove the temporary parts
  afterwards (with confirmation — `part_delete` is permanent).

---

## K6. Collision check — before every `3doptix_parts_configure` move

`gap(A→B) = entry vertex of B − exit vertex of A`, with positions along the beam direction.

- Read the front and back positions from `3doptix_parts_get_detailed`, and diameter and radii from
  `3doptix_optics_get` (§K1). If a thickness is missing in both, assume 5 mm and say so.
- Order the two vertices of each part along the beam: the light meets the entry vertex first. For a lens turned
  on purpose, the back is the entry vertex.
- A move shifts both vertices by the same amount. For a new part, the back lies one centre thickness from the pose
  along the part's **own** +Z.

The two vertices describe only the centre of a part. Correct the gap for its shape:

| Case | Use |
|---|---|
| Curved faces | the smaller of the gap at the centre and the gap at the rim, `gap + s_A + s_B`, with `s = \|R\| − √(R² − h²)` at the half-diameter h of the smaller part. s is positive for a face that bulges into the gap, negative for a hollow one, 0 for a flat one |
| Part of diameter D tilted by θ against the beam | `gap − (D/2)·\|sin θ\|`, whichever way it is tilted. If both neighbours are tilted, subtract this for each of them |
| Part in a mount | the outer size of the mount instead of the optic |

If a size is unknown, or you can't tell whether the parts clear each other, the clearance is **not verified**. Say so
and ask the user to look at the widget.

- Corrected `gap ≤ 1 mm` (or the user's stated floor) → **block** the move, propose the nearest safe value, ask.
- This limit is for moves you make. The lenses of an imported or assembled objective may stand closer together by
  design: leave them as they are.
- Keep the gap map updated after every move — do not wait for simulation to reveal a collision.

---

## K7. Duplicate & consistency check — after each placement group

Call `3doptix_parts_list` after each group of placements (every 5–10 additions on setups with more
than 10 parts). Flag a potential duplicate when:

- a part with the same **label** already exists;
- an unexpected extra part of a **type** appears (two detectors when one was intended);
- two parts sit at the same axial position (±1 mm).

Leave optomechanics out of this duplicate check only. An imaging system brings its own image detector ("Imaging
surface") and may add a "Stop" aperture. They belong to it and are not duplicates.

On a hit, stop and show the conflict (label, type, existing part) and offer: delete the duplicate, keep both
(intentional multi-path), or review the layout. Never resolve it silently.

---

## K8. Pre-simulation audit — once before any simulation

Call `3doptix_parts_list` on the whole setup for types and labels. Read whether a source is active, and its wavelengths,
with `3doptix_parts_get_detailed`, and the coatings with `3doptix_optics_get`. Then confirm:

- the right number of optics, sources (type 8) and detectors (type 9);
- at least one detector and at least one **active** light source, and only the intended sources active;
- every source wavelength inside the band of each coating and filter in its path;
- no unintended duplicate labels or overlapping axial positions;
- every part from the agreed layout is present.

Problems → stop and resolve with the user. Clean → print `✅ Layout audit passed.` Then go on if the user has
already approved this run (conventions §C1). Otherwise ask for approval.
