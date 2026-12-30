---
name: 3doptix-optimize
description: "Optimise a 3DOptix design. Imaging lenses: run the built-in optimizer on radii, air gaps, thicknesses, glasses or lens positions against RMS spot, MTF, wavefront or pixel energy, check the result and apply it. Other layouts (laser beam delivery, collimation, folded, illumination, fibre coupling): structured one-variable-at-a-time iteration of positions and tilts for spot size, divergence, throughput, pointing, uniformity or focus. Use when the user says optimise, tune, improve, minimise or maximise a metric, or wants to iterate toward a target over several rounds. Not for a single one-off edit (3doptix-edit-and-troubleshoot) or a one-time analysis (3doptix-analysis)."
---

# 3DOptix — Optimisation Workflow

Two ways to improve a design: the built-in optimizer for imaging lenses, and a phase-by-phase manual protocol
for every other layout.

Paths count from this skill's folder, also in its reference files. `../../shared/` is the plugin's shared folder; the files
there name each other by file name only. If a shared file doesn't exist, stop before you build, change or run anything. Tell
the user that the plugin is incomplete, and to install the whole plugin or to copy its `shared` folder next to `skills`.

**Built-in optimizer** (straight imaging lens, see the next section): read `../../shared/conventions.md` and
`../../shared/imaging-systems.md`; the other files are not needed.

**Manual protocol, read first:** `../../shared/conventions.md` (safety rules, pose = front vertex, iteration limit),
`../../shared/placement-checks.md` (collision and front-face checks — the collision check in Step B
follows its §6), `../../shared/ray-table.md` (what simulation data can and can't tell), and before the first analysis
`../../shared/analysis-catalog.md` (exact settings, which result file to use, how to read the numbers).

---

## Choose the Method First

| The system | Method |
|---|---|
| Straight imaging lens or lens group: catalog optics or paraxial lenses, axes along +Z, no mirrors, gratings, tilts or polarizers | **Built-in optimizer** — read `../../shared/imaging-systems.md` and follow its §3 |
| Anything else: folded paths, beam delivery, illumination, fibre coupling, tilt alignment | The manual protocol below: one variable at a time, with analytical checks and a simulation per step |

The optimizer runs on the fast lens model and spends no GPU time, so one run can replace many manual iterations.
It answers `UNSUPPORTED_SYSTEM` when the layout does not qualify; then use the manual protocol.

With the built-in optimizer, **always compare with refocusing alone** before you recommend changed lenses, and show the
user all three: now, refocused only, new lenses (`../../shared/imaging-systems.md` §3). The checklist and the phases below
belong to the manual protocol; the built-in optimizer doesn't need them.

> **Why the manual protocol is strict:** it keeps the user informed, prevents wasted simulation runs on physically invalid configurations, and creates a clear record of what was tried.

---

## Session Checklist

Track phase transitions explicitly. Display this at the start of every optimization session and update it as you progress.

```
SESSION CHECKLIST — [Setup Name]
[ ] Phase 0 — Intake:    system type, FOMs, free variables, constraints
[ ] Phase 1 — Baseline:  layout read → collision map → analytical pre-check → simulate
[ ] Phase N — Iterate:   analytical verify → user approves → apply → simulate (repeat)
[ ] Phase F — Summary:   before/after comparison, widget URL
```

---

## Phase 0 — Design Intake

The goal here is to agree on exactly what you're optimizing, what you're allowed to change, and what the hard limits are — before touching anything. This avoids wasted iterations.

Ask related questions together, but don't overwhelm the user with a wall of text. Group by topic: first get the setup and system type, then FOMs, then variables, then constraints. Wait for each group's answers before moving to the next. **Skip what the user has already said**, and ask them to close the setup in the 3DOptix app (conventions §2).

### 0.1 — Setup & System Type

Confirm:
- Setup name (must match `3doptix_setup_list` exactly)
- System type: imaging / collimation / beam delivery / illumination / LiDAR / other
- Design wavelength(s) (e.g. 532 nm, 1064 nm, broadband 400–700 nm)

### 0.2 — Figures of Merit (FOMs)

Ask the user to rank their primary optimization targets. Present as a numbered list so they can reply with numbers in priority order (e.g. "1, 3"):

1. Min spot size (RMS radius)
2. Min angular divergence
3. Max flux / throughput
4. Beam pointing accuracy (centroid X/Y)
5. Irradiance uniformity
6. Encircled energy
7. Peak irradiance
8. Min dark-zone irradiance
9. Zonal flux ratio
10. Focus plane position
11. Other (ask them to describe)

### 0.3 — Free Variables

For each component that may be adjusted, ask:
- Component name (as it appears in `3doptix_parts_list`)
- Allowed degrees of freedom: X / Y / Z / alpha / beta / gamma
- Min–max range for each DOF
- Initial step size

Example format to suggest: `Lens 2 — Z only, 40–65 mm, step 2 mm`

DOF → MCP mapping:
| DOF | pose index | tool |
|-----|-----------|------|
| X, Y, Z (mm) | pose[0], pose[1], pose[2] | `3doptix_parts_configure` |
| alpha, beta, gamma (deg) | pose[3], pose[4], pose[5] | `3doptix_parts_configure` |
| Detector size/position | — | `3doptix_detector_configure` |
| Source wavelength/divergence | — | `3doptix_light_source_configure` |

### 0.4 — Constraints

Ask each category — the user can answer "N/A" to skip:

**Geometry:**
- Max total system length (source → detector)?
- Min element separation (collision floor)? [default: 1 mm]
- Housing envelope (X/Y/Z bounding box)?
- Max lateral offset from optical axis?

**Performance:**
- Min acceptable flux at detector (% of source)?
- Max acceptable RMS spot radius?
- Max allowed centroid offset?
- Rays per source in the analysis used for the metrics? [default: 1,000,000, the same in every iteration]
- Peak irradiance damage threshold (W/cm²)? Ask for the real source power too: source power here is relative. Real peak = real source power × simulated peak on the detector ÷ total power of the same analysis right after the source, so that losses on the way count. Only when the user knows the power **at the detector**, divide by the detector's own total instead.

**Fixed elements:** Which components must NOT be moved?

**Fixed pairs:** Are any component pairs required to maintain a fixed relative distance?

### 0.5 — Plan Approval

Read the layout first (Phase 1, Step 1). Reading changes nothing, and the "Current" column needs it. List everything you will add or change as well, such as a reference detector or the `visCount` of a source.

Summarize all inputs in this table. Do not run or change anything until the user explicitly approves. If they change anything, regenerate and resubmit.

```
OPTIMIZATION PLAN — [Setup Name]
System: [type] | Wavelength(s): [λ]

Variable         | Current | Min   | Max   | Step
─────────────────────────────────────────────────
[component DOF]  | [val]   | [min] | [max] | [step]
─────────────────────────────────────────────────
FOMs (ranked):    [P1], [P2], ...
Flux floor:       [X]% | Min rays: [N]
Collision floor:  [X] mm
Fixed parts:      [list]
Fixed pairs:      [list]
─────────────────────────────────────────────────
Approved? (yes / modify / cancel)
```

---

## Phase 1 — Baseline Measurement

### Step 1 — Read Layout

Call `3doptix_parts_list`, then `3doptix_parts_get_detailed` on every component.

Record for each part:
- Label, type, part ID
- Position [x, y, z] and tilt [alpha, beta, gamma]
- Front/back surface CS positions, and diameter and radii from `3doptix_optics_get` with the part's `number_id`

Present a layout inventory table to the user.

### Step 2 — Build Collision Map

From `3doptix_parts_get_detailed` surface data, compute the axial gap between every adjacent element pair:

```
gap(A→B) = entry vertex of B − exit vertex of A      (positions along the beam direction)
```

- Correct the gap for curved, tilted and mounted parts as in `../../shared/placement-checks.md` §6.
- Flag any gap ≤ collision floor immediately — before simulating.
- If a collision already exists in the baseline: **STOP and report to the user.** Do not run the simulation on a physically invalid layout.
- Keep this map active throughout the session and update it analytically after every proposed move.

### Step 3 — Analytical Pre-Check

Before simulating, verify:
- Paraxial image plane: does the detector sit near the expected focus position?
- For collimation/beam delivery: compute expected output divergence from source parameters + collimator EFL.
- All hard constraints from the plan satisfied?

A focus or pointing error that you are about to optimise is expected here and is not a failure. If any other check fails: report the specific issue to the user and ask how to resolve it. Never simulate a layout that fails this check — it wastes a simulation run and produces misleading results.

### Step 4 — Run Baseline Simulation

- Share the widget URL for visual confirmation (generate it once if this session has not yet).
- Name every run the active FOMs need, then ask, for example: *"Ready for the baseline? That is one ray trace, one spot analysis on the detector and one right after the source as the reference for flux. They use your simulation quota."* Wait for confirmation.
- Set `visCount` of every active source to 1000 (`3doptix_light_source_configure`), so that the ray table gives the best estimate. Note the old value.
- For flux, add a reference detector right after the source, facing the beam and larger than it.
- Call `3doptix_simulation_run` → on completion, call `3doptix_simulation_analyze` (`raysUrl` and `mapsUrl` from that answer, conventions §12; `setupIdentifier`; `format: "json"`) to see the beam path and where rays are lost.
- **RMS spot, centroid, divergence, encircled energy:** calculate them from the ray table (`../../shared/ray-table.md`) and mark them as estimates. They scatter by about 2 %, more for a spot with a wide halo, so don't count a change below 5 % as an improvement.
- **Flux, peak irradiance, uniformity:** run one `3doptix_analysis_run` preset on the detector. Agree it once in Phase 0 and use it in every iteration, so results stay comparable: `meta.name: "Spot (Incoherent Irradiance)"`, `meta.type: 1`, a fixed `meta.resolution`, and the same `meta.numRays` for every light source of type 8. For peak irradiance or the spot shape, choose the detector size and resolution so that one pixel is at most a fifth of the target spot. Read the total from the file `analysis_3`. Flux is its power divided by the power of the same analysis right after the source; that reference run is needed once.
- Render or download each result before the next run: the same analysis run again overwrites its earlier files.

### Step 5 — Present Baseline Results

```
Metric            | Analytical Est. | Simulated | Target  | Delta  | Status
──────────────────────────────────────────────────────────────────────────
Flux on detector  | ~74%            | 71%       | ≥ 80%   | −9%    | FAIL
RMS spot radius   | ~35 µm          | 38 µm     | ≤ 15 µm | +23 µm | FAIL
System length     | 248 mm          | —         | ≤ 300   | —      | PASS
Min element gap   | 4.2 mm          | —         | ≥ 2 mm  | —      | PASS
```

Propose the first metric to tackle (use the Priority Order below). Wait for user approval before starting iterations.

---

## Phase N — Optimization Iterations

Each iteration follows this fixed 8-step sequence. No step may be skipped.

### Step A — Propose the Change

State clearly:
- Which component
- Which DOF
- Current value → proposed value
- Analytical justification (why does this change improve the target metric?)
- Quick constraint check (is the new value within bounds? does it pass the collision floor at a glance?)

Example: *"Move Lens 2 Z: 50 → 52 mm. Paraxial estimate: shifts image plane ~1.8 mm closer to detector. Gap to Lens 1 back surface ≈ 12 mm — well above 2 mm floor. System length unchanged."*

Go straight on to Step B. The user decides once, in Step C, with the results of the checks in front of them.

### Step B — Analytical Verification

Run all four checks before any call that changes or runs something. Read calls are fine, and the collision check needs them. This is what prevents wasted simulations on physically broken configurations.

**1. Collision check** — for every adjacent pair affected by the proposed move:
```
gap(A→B) = proposed entry vertex of B − exit vertex of A
```
Moving a part's pose by Δ moves both its vertices by Δ. Correct the gap for curved, tilted and mounted parts as in `../../shared/placement-checks.md` §6.
If `gap ≤ collision floor` → **BLOCK**. Propose the nearest safe value. Ask for confirmation.

**2. Bounds check** — is the new value within the allowed range from Phase 0?
If out of bounds → **BLOCK**. Propose the nearest valid value.

**3. Optical axis check** — for tilt changes, compute the new reflected/refracted beam direction. Verify the beam still reaches downstream apertures. If beam walk-off is detected → flag it before applying.

**4. Paraxial performance estimate** — predict the new metric value analytically. Apply the formula relevant to the component type:

| Scenario | Formula |
|---------|---------|
| Lens position change (imaging) | `1/f = 1/d_o + 1/d_i` |
| Spot of a collimated, uniform beam of radius a, detector Δz away from the focus | `RMS radius ≈ a·\|Δz\| / (f·√2)` |
| Gaussian beam propagation | `w(z) = w₀ √(1 + (λz / πw₀²)²)` |
| Collimating lens EFL | `f ≈ beam_radius / tan(θ_div)` |
| Mirror tilt change | `r⃗_reflected = d⃗ − 2(d⃗·n̂)n̂` |
| Flux through N surfaces | `T = Π(1 − loss_i)` — loss per surface: AR coating ~0.5 %, uncoated ~4 %, metal mirror 5–15 % |
| Rayleigh range | `z_R = π w₀² / λ` |

Check the source type before you choose a formula: a "laser" may be set up as a `PLANE_WAVE`, which is uniform, not Gaussian. For a focused beam also give the Airy radius (`../../shared/ray-table.md`): once the ray estimate is below it, moving parts makes the real spot hardly any smaller.

A flux from this table is a rough estimate, so it can only be a warning. The flux floor counts as broken when a **measured** flux is below it.

Show the estimate to the user before simulation — it gives them confidence in the proposed move and helps calibrate trust in the analytical model over time.

**Do not change or run anything while a hard limit fails.** A warning needs the user's decision in Step C.

### Step C — Present Analytical Result & Request Approval

```
Proposed: [Component] [DOF]: [old] → [new]
Predicted metric: [current] → [estimate]  (target: [X])
Collision map: all gaps PASS
  — OR —
Collision map: ⚠️ gap [A→B] = X mm (floor: Y mm)
```

- **All checks pass:** *"Analytical check passes. Apply the change and run the simulation and the agreed analysis?"*
- **A hard limit fails** (collision floor, bounds, a measured flux below the floor, any limit from the plan): *"This breaks [limit]. Adjust the value or cancel?"* Never offer to go ahead. If the user wants another limit, change the plan first.
- **Only a warning**, such as an uncertain estimate or some beam walk-off: *"The check shows [risk]. Apply the change and run the simulation and the agreed analysis anyway, adjust the value, or cancel?"*

**→ Wait for explicit confirmation before you change or run anything.**

### Step D — Apply the Change

Call `3doptix_parts_configure`, `3doptix_detector_configure`, or `3doptix_light_source_configure` with the new values.

Record immediately:
- Component name
- Parameter changed
- Old value → new value
- Iteration number

### Step E — Visual Check in the Widget

The widget updates itself — do not regenerate the URL. Read the new pose back with `3doptix_parts_get_detailed` and compare it with the value from Step C. Point the user to the already-shared widget as well, so they can stop you if something looks wrong; you don't have to wait for an answer. This catches obvious errors (component in wrong place, wrong axis) without spending a simulation run. For a rotated part, also run the front-face check (`../../shared/placement-checks.md` §3).

### Step F — Run Simulation

The yes in Step C covers this one set of runs. Ask again only if the layout changed since then or you want to run more than agreed.

Call `3doptix_simulation_run`, then `3doptix_simulation_analyze` with `raysUrl` and `mapsUrl` from its answer, then the agreed `3doptix_analysis_run` preset. Run only what the active FOMs need.

### Step G — Present Iteration Result

```
Metric | Previous | Predicted | Simulated | Delta | Target | Status
```

Also report:
- Collision map: all gaps PASS (or flag any new risks)
- Constraint check: PASS / FAIL
- Model accuracy: predicted vs. simulated ± X% (tracks how much to trust future predictions)
- Trend: improving → suggest continuing in same direction; stalling → see Stall Detection & Recovery below

### Step H — Decision Point

Present options and wait for the user's choice:

1. Accept → continue in same direction (next value)
2. Accept → switch to next variable or metric
3. Try a different value for the same variable (finer/coarser step)
4. Revert → try a completely different variable
5. Stop → proceed to Phase F (Final Summary)

**Never proceed autonomously.** The user must select at every decision point. One exception: a move that breaks a hard limit or the flux floor is reverted at once; then tell the user and ask for the next step.

---

## Priority Order

When multiple metrics are failing, address them in this order. Never skip a failing lower-priority tier without flagging it explicitly to the user.

| Priority | Metric | When It Applies |
|---------|--------|----------------|
| P1 | Position & tilt bounds | Always — hard limits from Phase 0. Never violate. |
| P2 | Flux floor + ray count | Every iteration. Flux drop below floor → **REVERT IMMEDIATELY** |
| P3 | RMS spot / angular RMS | Focusing & collimation systems |
| P4 | Angular centroid X/Y | Beam pointing (LiDAR, rangefinders, FSO) |
| P5 | Centroid X/Y (spatial) | Spatial pointing (imaging, projectors, fiber arrays) |
| P6 | Uniformity (std dev) | Illumination systems |
| P7 | Peak / min irradiance | Safety-critical: laser damage thresholds, dark zones |
| P8 | Zone flux / ratio | Shaped distributions: batwing, road lighting, multi-zone |
| P9 | Encircled energy | LiDAR long-range, fiber coupling, precision beam quality |

**P2 applies at every iteration regardless of primary FOM.** If any move causes flux to drop below the stated floor, revert it immediately — even if the primary metric improved.

---

## Stall Detection & Recovery

| Condition | Action |
|-----------|--------|
| No improvement after 2 iterations on the same variable | Flag stall. Offer: (a) finer step, (b) coarser step, (c) switch variable |
| 2 failed attempts on the same constraint violation | STOP. Report root cause. Ask user for direction |
| Collision detected analytically | BLOCK. Propose the largest in-bounds value that clears the gap. User must confirm |
| Analytical prediction vs. simulation error > 20% | Flag model drift. Use smaller steps. Treat estimates as directional only |
| Constraint violated even while primary metric improves | REVERT. Hard limits are absolute. Propose alternative within bounds |
| All targets met | Tell the user and ask whether to stop. On a yes, proceed to Phase F |
| User says "stop", "done", "finish", "that's good enough" | Proceed immediately to Phase F |

---

## Phase F — Final Summary

```
OPTIMIZATION SUMMARY — [Setup Name]

Metric    | Baseline | Final | Target | Status
──────────────────────────────────────────────
[FOM 1]   | [val]    | [val] | [val]  | PASS/FAIL
[FOM 2]   | ...
──────────────────────────────────────────────
Changes made:
  [Component] [DOF]: [old] → [new]  (iteration N)
  ...

Total iterations: X  |  Simulation runs: X  |  Blocked collisions: X
Min element gap (final): X mm  |  All hard constraints: PASS / FAIL
```

- Re-share the widget URL for the final layout.
- Offer to undo what you added for the measurement: restore `visCount`, and delete the reference detector (with confirmation).
- Ask: *"Keep this layout, continue with another variable, or go back to the baseline?"*
- If any metric is still failing: flag it explicitly and suggest next steps (a different variable, another lens, or the built-in optimizer for a straight imaging system).

---

## When to Change the Approach

| Situation | Do |
|-----------|---------------|
| Straight imaging system, spot limited by aberrations | Use the built-in optimizer with radii, thickness or glass variables |
| Several variables at once in a straight imaging system | Use the built-in optimizer |
| Folded or non-imaging system with several coupled variables | Stay with one variable at a time, and say that it finds a good point, not a proven optimum |
| More than 20 iterations with marginal gain | Stop, show the trend, and ask whether the target or the architecture should change |
| Diffractive or freeform surfaces must be optimised | Outside the optimizer's scope: say so and suggest a dedicated lens-design tool |
