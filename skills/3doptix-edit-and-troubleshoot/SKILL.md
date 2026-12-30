---
name: 3doptix-edit-and-troubleshoot
description: "Work on a 3DOptix setup that already exists: open, inspect or explain it; move, rotate, replace, add or delete parts; reconfigure light sources, detectors or apertures; add surface scattering (BSDF, roughness, stray light); or diagnose problems such as zero detector hits, low ray collection, a beam missing the detector, a reversed mirror or lens, or a focus in the wrong place. Use whenever the user names, links or refers to an existing setup and wants it read, changed or fixed. Not for a multi-iteration optimisation (3doptix-optimize), for choosing and running analyses (3doptix-analysis) or for mounts, posts and cages (3doptix-workflow)."
---

# 3DOptix — Work on an Existing Setup

There is no build checklist and no layout-approval gate here: the layout already exists. The job
is to understand it accurately, change exactly what the user asked, and leave it working.

Paths count from this skill's folder, also in reference files. The `3doptix-workflow` skill of this plugin holds the texts that
all skills share: the conventions (part 2 of its SKILL.md, §C1 to §C12), the placement checks (part 3, §K1 to §K8) and the
reference files. If one of its files doesn't exist, stop before you build, change or run anything. Tell the user
that the plugin is incomplete, and to install the whole plugin.

**Read first:** part 2 of `../3doptix-workflow/SKILL.md` (safety rules, pose = front vertex, facing rule and fold table,
ID traps) and part 3 of `../3doptix-workflow/SKILL.md` (orientation, collision and duplicate checks).

---

## 1. Find the setup

- The user gave a name or link → `3doptix_setup_get` with the exact name or the ID. Only if that fails,
  `3doptix_setup_list` with `limit: 200` (the default is 50); ask if several match.
- The user said "my setup" without naming one → ask for the name, or show the names from the list.
- `3doptix_setup_get` → read units and `isShareable`. Share the widget URL once (conventions §C7);
  if the setup is not shareable, ask before changing that.
- Before the first change, ask the user to close the setup in the 3DOptix app (conventions §C2).

## 2. Take a snapshot

Before explaining or changing anything:

1. `3doptix_parts_list` → every part, its type and ID.
2. `3doptix_parts_get_detailed` on each optical part, source and detector → pose, front/back CS,
   thickness, surfaces. Use `global_pose`: the plain pose of a mounted or grouped part is relative to its holder.
3. Build an **inventory table** (label, type, pose, front/back axial position, key spec) and a
   **beam-path reconstruction**: source → each element in order → detector, with the propagation
   direction in each arm.
4. Build the **gap map** between neighbours (placement checks §K6). Flag any existing collision or
   reversed part (placement checks §K3) — report it, don't silently fix it.

If the user only asked "what is this setup?", present the inventory, a top-down sketch and a
plain-language description of what the system does, then stop.

Refresh this snapshot from the API after every change; never work from the earlier one.

## 3. Making changes

Record the **old value** of anything you change, so it can be reverted exactly — there is no undo.

| Change | How |
|---|---|
| Move / rotate a part | Collision check (placement checks §K6) → `3doptix_parts_configure` → front-face check if in a rotated arm (§K3) |
| Reconfigure a source | `3doptix_light_source_configure` (see `../3doptix-workflow/references/source-and-optical-calculations.md`) |
| Reconfigure a detector | `3doptix_detector_configure` (size ≤ 200 mm per side) |
| Change an aperture | `3doptix_aperture_configure`, only the fields that change. The user's own aperture changes in every setup that uses it (conventions §C1) |
| Move several parts at once | `3doptix_parts_set_poses` — all are checked first, then saved together |
| Move a mounted optic | Move its mount; change the height with `3doptix_optomechanics_configure(post_height)` |
| Add a part | Catalog search → `3doptix_setup_add_optics` → placement checks, as in a new design |
| Replace a part | Add the new part, check it, then delete the old one (with confirmation) |
| Delete a part | **Confirm with the user first.** `parts_list` before, `3doptix_part_delete`, `parts_list` after to verify |
| Inspect a surface | `3doptix_surface_get` with the surface's `id` from `parts_get_detailed` |
| Add or remove scattering | Follow "Surface scattering" at the end of this skill |
| Edit a catalog optic's spec | `3doptix_optics_update` with the whole object from `3doptix_optics_get` — public optics are auto-cloned; re-add the new `number_id` (conventions §C5) |

**Coordinate systems (advanced).** `3doptix_cs_pose_get(lcs, rcs?)` returns one coordinate system's
pose relative to another (or to global) — use it to answer "where is lens 2 relative to mirror 1"
precisely. `3doptix_part_update_cs` re-assigns a part's local/reference coordinate systems, which
moves the part; use it only when the user explicitly wants a part referenced to another, read the
current CS first, and verify with `cs_pose_get` afterwards.

After a group of changes, run the duplicate check (placement checks §K7). Before re-simulating, run
the pre-simulation audit (§K8) and ask for approval, unless the user has already approved this run (conventions §C1).

---

## 4. Troubleshooting

**Diagnosing is read-only.** The lists below name the usual repairs. Show the user what you found and the repair you
propose, and change the setup after they agree. A request such as "fix it" is that agreement for the plain repair:
turning or moving a part, activating or aiming a source. It does not cover deletions or simulation runs.

Diagnose from data before changing anything. The most useful data is the per-surface hit count
from `3doptix_simulation_analyze` (`hitCount` in the `surfaceHits` list). Call it with `raysUrl` and `mapsUrl` from the last run
(conventions §C12), `setupIdentifier` and `format: "json"`. Walk the surfaces in
beam order: **the first surface where the count collapses is where the problem is.** If there is no recent
simulation, or its links are gone, ask before running one.

### Simulation will not run
- No source, no **active** source (`isActive: true`) or no detector → add or activate one.
- The answer says `state: "running"` → call the same tool again with its `jobId`; don't start a second run.
- Job stuck in the queue → ask, then `3doptix_simulation_queue_clear` with the `id` of that job (without `id` it
  stops all the user's jobs).
- Right after a change to the faces of an uploaded STEP part → check that at least one face is at its default
  setting (`3doptix_cad_configure`, `reset: true`).
- Right after a scattering change → check that `bsdfParams` was sent ("Surface scattering", at the end).
- Errors that look like service or auth problems → `3doptix_api_healthcheck`, `3doptix_client_status`.

### Nothing on the detector (no hits, or an empty analysis)
Check in this order:
1. **Detector faces the wrong way.** Its local +Z must point along the beam (+Z beam: beta 0°; +X beam: beta
   **+90°**). Check it by its rotation (placement checks §K4), not by the ray-table hit count.
2. **A mechanical part blocks the beam.** Mounts, housings and STEP parts imported as `OPTO_MECHANICS` absorb
   light. If such a part was meant to be an optic, upload the file again and import it with
   `cadType: "OPTICS"` and a material.
3. **A fold mirror is reversed.** Compare it with the fold table (conventions §C4.4).
4. **A mirror has no coating.** `3doptix_optics_get` shows an empty `coating` for a custom mirror made without one.
5. **A part in a rotated arm is reversed.** Local +Z must point along the beam (conventions §C4.3).
6. **Source points the wrong way**, sits downstream of the first optic, or stands at another height than the
   optics (common after a file import) — check its `global_pose` and direction.
7. **Detector misses the beam** — compare the beam position one surface upstream with the detector's position
   and size.
8. **An omnidirectional source wastes its rays.** Enable aiming at the first optic (`../3doptix-workflow/references/source-and-optical-calculations.md` §2).
9. **A filter or coating band misses the source wavelength.** Compare the band in the part name with the source
   wavelengths.
10. **The detector is in the reflected arm of a dichroic.** Use a part of subtype *Dichroic Mirror*.

An upstream detector is never the cause: detectors don't block light at any opacity.

### Low collection (rays lost along the path)
- Find the surface where `hitCount` drops. Vignetting there → CA too small or element off-axis.
- Diverging source not collimated soon enough → beam outgrows the next aperture.
- Check total internal reflection at steep surfaces; check apertures are open where intended.
- Fresnel losses (≈ 4 % per uncoated surface) show up in the power, not in the ray count, and are not a fault.

### Focus or spot in the wrong place
- **Pose treated as centre:** the pose is the front vertex; every gap computed from centres is off by t/2.
- **Detector placed at EFL from the lens pose** instead of `z_lens + T + BFL`.
- **Reversed lens** in a rotated arm.
- **Wrong refractive index:** check `opticalProperties/refractiveIndices` in the JSON report; if a
  value differs from the glass datasheet, use another catalog entry of the same glass.
- **Residual divergence in an afocal system:** separation must be between principal planes
  (f₁ + f₂), not vertices.
- **Centroid offset:** a tilt error upstream; compute the expected walk-off from the tilt.

After two failed fixes for the same symptom, stop and report what was tried (conventions §C1).

---

# Surface scattering

Read before calling `3doptix_surface_scattering_update`. Use it to model surface roughness, diffuse
surfaces or stray light, or to switch scattering off for an idealised run.

It works on the surfaces of optics (type 2 in `3doptix_parts_list`). For an imported STEP part, set scattering per face
with `3doptix_cad_configure`. Catalog mounts take none.

## Workflow

1. `3doptix_parts_get_detailed` on the part → pick the surface and note its `id`.
2. Optionally `3doptix_surface_get` to confirm which physical face it is.
3. `3doptix_surface_scattering_update(setupIdentifier, partIdentifier, surfaceIdentifier, enabled, scatteringData?)`.
4. Scattering is computed **during simulation**, so the effect appears only after the next
   `3doptix_simulation_run` — ask for approval as usual.

`surfaceIdentifier` must be the literal `id` of the surface, never a label.

## Parameters

`scatteringData/parameters`:

| Field | Range | Notes |
|---|---|---|
| `transmittance`, `reflectance`, `absorption` | 0–1 each | **Must sum to 1** or the call fails |
| `numberOfRays` | 1–100 | Scattered rays spawned per incident ray. Multiplies ray count and run time — start at 5–10 |
| `relativePowerThreshold` | e.g. `1e-5` | Scattered rays below this fraction of the parent's power are dropped |
| `scatterModel` | `GAUSSIAN`, `LAMBERTIAN`, `ABG`, `COS_NTH` | Angular distribution |
| `bsdfParams` | per model | **Always send it**, see below |

| Model | `bsdfParams` | Typical use |
|---|---|---|
| `GAUSSIAN` | `sigmaX`, `sigmaY` (0–90°), `azimuth_theta` (−90–90°) | Lightly rough or ground optical surfaces |
| `LAMBERTIAN` | `{}` (empty, but present) | Ideal diffuse (paint, paper, diffuser plates) |
| `ABG` | `a`, `b`, `g` | Measured polished-surface BSDF fits |
| `COS_NTH` | `a`, `b`, `n` | Diffuse with adjustable lobe width |

Call `3doptix_get_tool_guide("surface_scattering_update")` for full examples.

## Guidance

- Use scattering runs to compare designs with each other, not for absolute stray-light levels.
- Note the settings of a surface before you switch scattering off with `enabled: false`, so they can be set again.
- For a ghost study, the user switches reflections on for the faces in the web app (untick "No reflections").
- Scattering spreads energy into many low-power rays. Keep total ray counts realistic and warn the
  user that runs will be slower.
- For stray-light questions, add monitor detectors where the scattered light matters (they never block light)
  and compare the analysis results with scattering on and off.
- Do not invent BSDF coefficients for a specific real surface — ask the user for measured values or
  state that the model is illustrative.
