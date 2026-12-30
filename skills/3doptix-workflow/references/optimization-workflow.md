# 3DOptix MCP — Imaging Systems and the Built-in Optimizer

An imaging system is a named group in a setup: lenses, a stop, an object, an image distance, fields and
wavelengths. The `3doptix_imaging_system_*` tools work on a fast lens model. They spend **no GPU time** and need
no light source.

---

## 1. When to use it

- PSF, MTF, wavefront, distortion, field curvature, lateral colour, ray fans, Seidel sums, encircled energy,
  EFL and F-number.
- Optimising a lens.

Use `3doptix_analysis_run` instead for irradiance on a real detector, stray light, mounts that clip the beam,
folded or non-imaging layouts, coherence and polarisation.

---

## 2. Flow

1. `3doptix_imaging_system_list`. A converted Zemax or CODE V file usually has one already.
2. None yet: create one. Two things happen in that call, so settle them with the user first:
   - **It creates its own image detector** at the image distance. Don't place a detector there yourself. One that
     already stands there can stay.
   - **It takes the lenses out of their mounts.** They keep their place, but the mount no longer moves them. Don't
     mount a lens that will join a system.

   Then call `3doptix_imaging_system_create(parts, object, image, stop?, fields?, wavelengths?)`:
   - The lenses must already stand in order along +Z, within 1°, with no mirrors between them.
   - `object`: `{ atInfinity: true }` with fields in degrees (`angleX`, `angleY`), or `{ distance }` in mm.
     The distance runs from the object to the first face of the first part, also when that part is a diaphragm.
   - **Always pass `fields` and `wavelengths`.** Left out, the system has one point on the axis and 550 nm only. For an
     object area W × H use (0, 0), (0.35·W, 0.35·H) and (W / 2, H / 2). Make the middle wavelength `primary`.
   - `image: { focus: "paraxial" }` places the image for you; `{ distance }` sets it by hand.
   - `stop: { part, radius }` sets the F-number. Without a radius the whole lens face is open.

   The new image detector is 50.8 × 50.8 mm. Set it to the size of the user's sensor with `3doptix_detector_configure`.
3. `3doptix_imaging_system_prescription` → EFL, BFL, F-number, track, RMS spot per field and the `faceId` values.
   The RMS spot of these tools is a **radius**; compare twice its value with a required spot diameter. Here
   `rms_spot` in `metrics` covers all wavelengths. `rms_spot_um` of the analyses is for the primary wavelength only.
4. `3doptix_imaging_system_analyze(analyses: [...])`. Name only what you need: `spot`, `mtf_fft`, `psf`,
   `wavefront`, `distortion`, `field_curvature`, `lateral_color`, `seidel`, `encircled_energy`, `through_focus_spot`
   and more. The Huygens analyses are slow and run only when named.
   **MTF at one frequency:** the summary gives `mtf50`, the frequency where the MTF drops to 0.5. If that is at or above
   the frequency you need, the MTF there is 0.5 or better. Otherwise pass `mtfFrequencies: [..]` and
   `blocks: ["mtf_fft"]` and read `values` in the `fields` list; that answer is long.
5. `3doptix_imaging_system_render(views: [...])` → chart links for the user, after the analyses have run. The view
   `schematic` draws the layout. **The links are public**: anyone who has one can open the picture.

Creating or changing a system changes the setup, so agree it with the user first. The analyses need no light source,
no ray trace and no quota approval: a request such as "show me the MTF" is enough.

### Sharper corners: turn the lens and add a front diaphragm

For one stock lens whose **outer** field points stay soft after a refocus. It helps when the field is wide enough: from
about 4° between the axis and the corner, as seen from the lens, at an F-number of 8 or more, and from about 5° for a faster lens.
With a smaller field, or when the centre is the soft point, it can make the image worse. Both steps are
needed: with the lens in its usual direction a front diaphragm doesn't help.

| Lens | Where to start |
|---|---|
| Cemented achromat | turned, diaphragm 0.4·f in front |
| Plano-convex | turned, diaphragm 0.25·f in front |
| Symmetric biconvex | little to gain, skip this |

1. Check the lens diameter: it must be at least `f / N + 2·(distance to the diaphragm)·tan(field angle)`, or the lens edge
   cuts the corner beam.
2. Turn the lens so that its flatter outer face looks at the object (conventions §C4.3).
3. The hole radius for a wanted working F-number N_w is
   `r = |m| × (distance from object to diaphragm) / (2 × N_w)`; for an object at infinity it is `f / (2·N)`. Make a round
   diaphragm: `3doptix_aperture_create(variant: "elliptical", …)` with this radius as `innerRadiusX` and `innerRadiusY` and the
   lens radius as `outerRadiusX` and `outerRadiusY`. Place it at the starting distance.
4. Pass it to the imaging system in `parts` and as `part` of `stop`, with `radius` of `stop` = the hole radius. A round aperture
   and a lens turned by 180° are accepted. Set the object distance again, now measured to the diaphragm.
5. Refocus with the image distance only (§3, "Refocus first"). `air_gaps` would also move the lens against the diaphragm.
6. Turning the lens changes the magnification a little. Check `magnification` in `metrics` again, correct the object
   distance if the area no longer fits, and recalculate the required spot.
7. The best distance depends on the lens. Try about 0.1·f more and less, **always at the same working F-number**, or the
   comparison is not fair: calculate the hole again for each distance (step 3) and compare `fno_working`. If the best one is
   at the end of the range, go a step further. Compare with the lens in its usual direction without a diaphragm, and
   keep the version whose worst field point is best. The lens tools cost no quota.

To move the diaphragm in an existing system:

1. Calculate the hole radius with the formula of step 3 and the new distance from the object to the diaphragm.
2. Move the part with `3doptix_parts_configure` (its pose is relative to the system) and change its hole with
   `3doptix_aperture_configure`.
3. Call `3doptix_imaging_system_update` with the new object distance and the same radius as `radius` in `stop`.
4. Check that `fno_working` is what you wanted.

---

## 3. Optimise

1. Agree the goal, what must stay (held by default: EFL and F-number for an object at infinity, magnification and NA for a finite one) and what may change.
2. `3doptix_get_tool_guide("imaging_system_optimize")` before the first run.
3. **Prepare the field points.** Only the stored fields are optimised, so the zone between two points can stay soft.
   Store points in between, for example 0, 0.5, 0.7, 0.85 and 1 times the field, with
   `3doptix_imaging_system_update`. This changes the setup, so **get a yes first**, unless the approved plan already
   names the extra field points. Say in the question that a system built in the web app then counts as "not built" and
   loses its field light sources and its stop aperture there until the user runs it once more. Note the old fields.
4. **Refocus first.** Before any lens is changed, let only the image distance move:
   `variables: [{ kind: "thickness", faceId: <last lens face> }]` and
   `operands: [{ type: "rms_spot_size", field: "all", wavelength: "all", target: 0 }]`. The `faceId` comes from the
   prescription. Refocusing costs the user nothing, and sometimes it already brings most of the gain.
5. Guided run: `goal: { objective, variableKinds, fieldEmphasis, holds, limits }`. Objectives: `rms_spot`,
   `mtf_nyquist`, `rms_wavefront`, `pixel_energy`. `fieldEmphasis`: `all`, `on_axis` or `edge`; more weight on one
   field can soften the others, so compare every field with the refocused version, and use gentler
   `fieldWeights` in `settings` if one gets worse. Variables include `radii`, `air_gaps`,
   `glass_thickness`, `glass` and `positions`. Catalog lenses keep their shape unless `allowCustom: true`.
6. Read `summary`, `changes`, `warnings`, `physical_issues` and `verification`. Recommend the design only when it
   improved and `status` in `verification` is `within`. `run_state: "timed_out"` is a partial result: run again with a longer
   `timeLimitSeconds` in `settings` (default 120, at most 600). A new run starts from the saved design, not from the partial
   one. If 600 s is not enough either, report the partial result as such.
   `rms_spot_um` in the optimizer's summary covers all wavelengths.
   Check the gaps and lens edges of the new design against conventions §C11. If one is too thin to build, run again with a
   limit: in an advanced run a row such as `{ type: "edge_thickness", mode: "min", min: 1, faceId }`, or `clearance` for
   an air gap.
7. **Show three columns: now, refocused only, new lenses,** all with the same fields and wavelengths. Changed
   lenses have to be made to order, so recommend them only for the gain beyond refocusing, and say what that gain is.
8. **No lens or distance has changed in the setup yet.** Get approval for one version (a refocus in an approved plan has
   it already).
9. **`3doptix_imaging_system_optimize_apply` always writes the last run.** If the user chose another version, run that
   one again first. Right before you apply, call the optimizer with `lastResult: true` and check that its `changes` are
   the approved ones. Applying replaces reshaped lenses by private copies and moves parts.
10. Offer to restore the old field points.

`UNSUPPORTED_SYSTEM` means the layout does not qualify: mirrors, gratings, tilted or decentred parts, freeform
surfaces, obscuring masks and polarizers are refused. Use the one-variable protocol in `3doptix-optimize`.

---

## 4. Rules

- One analysis run and one optimisation per user at a time. `TOO_MANY_JOBS` names the running job. If it is yours, wait
  for it with its `jobId`. It can also belong to another setup or another chat of the same user: then wait, don't cancel
  it, and don't use its result. It is a limit, not a fault.
- Poses of lenses in a system are relative to the system. Use `global_pose` for world positions.
- System lenses and the image detector cannot be deleted one by one; change or delete the system.
  `3doptix_imaging_system_delete` can't be undone and also deletes the image detector, unless you pass
  `keepDetector: true`. Confirm first.
- A system made here shows as "not built" in the web app until the user runs it there.
- `3doptix_simulation_run` still needs a light source. Place it at the axis height of the lenses.
- After moving parts, run the analyses again: results describe the setup at the time of the run.
