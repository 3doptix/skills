# 3DOptix MCP — Shared Conventions

Rules that apply to every 3DOptix task, whichever skill is driving it. Read this before the first
MCP call that creates, moves, configures or simulates anything.

---

## 1. Safety rules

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
- Check for physical collisions analytically before every positional move (`../../shared/placement-checks.md` §6).
- **Iteration limit:** after **2 failed attempts** at the same problem, stop. Present what was tried,
  what failed and a root-cause hypothesis, and ask the user for direction.

---

## 2. Work from live state

Conversation history goes stale the moment a part is moved. Whenever the current setup state matters,
refresh it with `3doptix_setup_get`, `3doptix_parts_list` and `3doptix_parts_get_detailed` before
deciding anything. Re-summarise earlier steps only when the user asks or a decision needs explaining.

**One editor at a time.** Before the first change to an existing setup, ask the user to close it in the 3DOptix
app and to watch the widget instead. If parts move back, vanish or appear twice, ask whether the setup is open in
the app before trying to fix anything.

---

## 3. Pose convention

Every part is placed with `pose: [x, y, z, alpha, beta, gamma]`:

- `[0–2]` — position in **mm**, also in inch setups (1 in = 25.4)
- `[3–5]` — tilt in degrees (Euler: alpha = Rx, beta = Ry, gamma = Rz)

> ⚠️ **The pose position is the part's front surface vertex, not its centre.** For a lens placed at
> `z = 10` with centre thickness 3 mm, the front CS is at `z = 10` and the back CS at `z = 13`.
> Assuming pose = centre puts every air gap off by t/2 — in an afocal system that shows up only as
> residual divergence, never as an error. Flat mirrors put their reflective face at the pose point.
> An imported STEP part is the exception: its pose is the origin of the STEP file, often the body centre.

`3doptix_parts_get_detailed` returns the `lcs` data with front/back surface positions. Read it
before computing any separation. Do not hard-code a coordinate-system key such as `"front CS"`
unless it appears in the returned data for that part.

---

## 4. Layout convention

### 4.1 Optical axis and origin
- Put every free part on the optical axis at **y = 100 mm (101.6 mm in an inch setup)** and lay the system
  out in the **Z-X plane**. Parts added without a pose land there, and a post-mounted mount then stands with
  its post base on the table (y = 0). Never build a new layout at y = 0.
- In an existing or imported setup, keep the axis height it already uses. Read it from the optics'
  `global_pose` in `3doptix_parts_get_detailed`; don't assume 100 mm.
- A part held by a mount, a cage or an imaging system is posed relative to its holder, not to the world. Any part can
  also be referenced to another one (`cs_data/ref`): moving or turning that part moves everything referenced to it.
  Never give it y = 100. Move the holder, and use `global_pose` for world positions.
- Keep the layout centred near x = 0, z = 0; state any placement off the axis height explicitly.

### 4.2 Input beam
- Light source on the **−Z** side, propagating **+Z**: pose `[0, 100, −d, 0, 0, 0]` (default d = 50 mm).
- First optical element at or near z = 0. After the first fold the beam normally continues along **+X**.

### 4.3 Facing: one rule for every part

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

### 4.4 Fold mirrors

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
passes through the glass and leaves displaced. Run the front-face check (`../../shared/placement-checks.md` §3)
on every mirror, including the first, and on every part in a rotated arm.

---

## 5. Identifier traps

| Field | Use | Never use |
|---|---|---|
| `componentNumberId` in `setup_add_optics` / `setup_add_optomechanics` | `number_id` from search/create/get | `id` (internal search-document ID) |
| `materialId` in creation tools | `number_id` from `3doptix_material_search_by_name`, e.g. `"n-bk7_schott"` | Display name `"N-BK7"` |
| `surfaceIdentifier` in `surface_get`, `analysis_*`, `surface_scattering_update` | The surface's `id` from `parts_get_detailed`, fetched just before the call | A label, or a guessed ID |
| `aimingSurfaceId` for aimed sources | The target face's `id` in the `surfaces` list of `parts_get_detailed` | The face display name |
| `meta/numRays` keys in `analysis_run` / `analysis_update` | Part `id` of **every** `type === 8` source in `parts_list`, switched-off ones too (0 rays is allowed) | Labels or wavelengths |

> ⚠️ **`3doptix_optics_update` on a public catalog optic** auto-clones it as a private entry with a new
> `number_id` (`cloned: true` in the response). A setup that already holds the part still references the
> old public ID — add the new `number_id` at the same pose, then delete the old part (with confirmation). Pass the **whole** object from
> `3doptix_optics_get` with your edits in it, not only the changed fields.

A slash in a field name goes one level down: `meta/type` is the field `type` inside `meta`. Send nested objects, never a key with a slash in it.

`parts_list` types: 1 paraxial lens, 2 optic, 3 optomechanics or CAD part, 5 imaging system, 8 light source,
9 detector. A type 3 part with a tag like LS10 is a housing with a light source in it: it emits light in a
simulation, but `meta/numRays` refuses its ID. The label and the short tag the app shows (OP1, LS1, D1) both work as
identifiers.

---

## 6. Detectors

- Point the detector's local +Z along the beam (§4.3); an unrotated detector faces a +Z beam.
- Size: at least 2× the expected spot/footprint, and within **0.0001–200 mm** per side (the API rejects larger).
- **Detectors never block light.** Rays pass through them at any `opacity`, which is a display setting only. So
  a monitor detector can stand anywhere in the path. When a downstream detector is empty, look for the cause in
  its orientation or in the optics, not in an upstream detector.

---

## 7. Widget URL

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

## 8. Tool guides

Most tool descriptions end with `Call get_tool_guide('name') for ...`. The inline description is
trimmed; the full parameter list, valid values and error notes live in the guide. In lists and searches the
`markdown` format shows only 20 rows; use JSON when you need all of them. Call
`3doptix_get_tool_guide(tool_name)` whenever the description says so, when a tool has variants
(`lens_create`, `mirror_create`, `grating_create`, `aperture_create`, `analysis_run`,
`light_source_create`), or when a validation error's cause is not obvious.

Some clients show the tools with a prefix, such as the server name. Match a tool by its `3doptix_…` part.

---

## 9. Errors and service problems

- Explain what happened in plain language and propose a specific fix.
- Never substitute a component or skip a step without telling the user.
- If no MCP tool can do the job, say so, suggest an alternative (manual calculation, script, or a
  step in the 3DOptix web app) and ask how to proceed.
- **Read `results/error/code` after every run.** 0 is success; anything else is a failed run.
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
  then the `3doptix-connect` skill.

---

## 10. Practical notes

| Topic | Guidance |
|---|---|
| Choosing how to optimise | Straight imaging system: the built-in optimizer. Folded, tilted or non-imaging layout: one variable at a time (`3doptix-optimize`) |
| Agent-side estimates are paraxial | For fast or wide-angle systems predictions may drift > 20 % — use smaller steps |
| `simulation_run` traces at most 1000 rays per source | Good for following the beam, and for estimates of RMS radius and centroid. Report power from an analysis with 100,000 rays or more |
| Thickness missing from part data | Read `parts_get_detailed`; if absent, assume 5 mm and say so |
| Mechanical parts block light | Mounts, housings and STEP parts imported as `OPTO_MECHANICS` absorb the rays that hit them, except on faces set to `ideal_reflector`. Check that they clear the beam |
| Unfamiliar material | Call `3doptix_calculate_refractive_index` at the design wavelength first and compare with the glass datasheet. Choose the catalog entry that matches it (for PMMA, `pmma_sultanova`) |

---

## 11. Defaults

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

## 12. From a ray trace to its report

`3doptix_simulation_analyze` reads the files of one run. It needs two links from the answer of
`3doptix_simulation_run`:

| Parameter | Take it from |
|---|---|
| `raysUrl` | `results/data/ray_table` |
| `mapsUrl` | `maps_url` |

- Copy both exactly. A shortened or edited link does not work.
- Keep them while the setup is unchanged. The same run can then be read again in another format or for another
  detector, without a new simulation.
- If the links are gone, for example in a new session, don't guess them. Say so and ask before running again.
