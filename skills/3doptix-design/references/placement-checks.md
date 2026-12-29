<!-- Generated from shared/placement-checks.md by scripts/sync-shared.js — edit the source, not this copy. -->

# 3DOptix MCP — Placement & Collision Checks

Run these whenever a part is added, moved, rotated or replaced, in a new setup or an existing one.
They catch the failures that never raise an error: a reversed part, a collision, a duplicate.

---

## 1. Classify the part

Classify from the type in `3doptix_parts_list`. For an optic, take the `number_id` from `3doptix_parts_get_detailed` and
read `type`, `subType`, diameter, radii and centre thickness with `3doptix_optics_get`. State the classification before
checking orientation.

| Type / subtype | Class | Checklist |
|---|---|---|
| Lens, window, filter, aperture, transmission grating | TRANSMISSIVE | §2, and §3 in a rotated arm |
| Mirror, reflective / blazed / echelle grating | REFLECTIVE | §2 + §3 |
| Detector | RECEIVER | §4 |
| Beam splitter, prism | MIXED | §5 |
| Optomechanics (type 3), STEP part imported as `OPTO_MECHANICS` | MECHANICAL | No optical checks, but it **blocks light**: check that it does not cut the beam. Faces set to `ideal_reflector` count as REFLECTIVE |
| STEP part imported as `OPTICS` | TRANSMISSIVE | §2, and §3 in a rotated arm; its pose is the origin of the STEP file, not a front vertex |

---

## 2. Transmissive and reflective parts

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

## 3. Front-face entry check

**Mandatory** for every mirror, including the first, and for every lens whose incoming beam is not along +Z. For
detectors use §4: they may have no back CS.

1. `3doptix_parts_get_detailed` → read the `global_pose` positions of the front and back CS.
2. Compare them along the **incoming** beam axis:
   - +Z beam → require `back.z > front.z`
   - −Z beam → require `back.z < front.z`
   - +X beam → require `back.x > front.x`
   - −X beam → require `back.x < front.x`
   - +Y beam → require `back.y > front.y`; −Y beam → require `back.y < front.y`
   - oblique beam with direction d → require `(back − front) · d > 0`
3. If it fails, the part is reversed. Turn it by 180° about the axis it is rotated on (add 180° to beta, or to
   alpha for a part tilted up or down). The part turns about its front vertex, so its body moves to the other
   side: re-check the facing and the gaps on both sides (§6). A lens that was turned on purpose is the one
   exception; confirm that the layout says so (conventions §4.3).
4. State both coordinates and the comparison result before moving on. A reversed part can still
   produce a plausible-looking ray path.

---

## 4. Detectors

1. An unrotated detector faces a +Z beam. For a +X beam use beta = **+90°** (conventions §4.3). It
   measures on its front face only. Check the facing by the rotation in `global_pose` (formula in conventions §4.3),
   not by the ray-table hit count.
2. Correct a wrong orientation with `3doptix_detector_configure`, then check again.
3. Place at the expected focal/image plane; size ≥ 2× the expected spot and ≤ 200 mm per side.
4. Detectors never block light, so a monitor can stand anywhere in the path. `opacity` only changes how it looks.

---

## 5. Mixed parts (beam splitters, prisms)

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

## 6. Collision check — before every `3doptix_parts_configure` move

```
gap(A→B) = entry vertex of B − exit vertex of A      (positions along the beam direction)
```

- Read the front and back positions from `3doptix_parts_get_detailed`, and diameter and radii from
  `3doptix_optics_get` (§1). If a thickness is missing in both, assume 5 mm and say so.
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

## 7. Duplicate & consistency check — after each placement group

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

## 8. Pre-simulation audit — once before any simulation

Call `3doptix_parts_list` on the whole setup for types and labels. Read whether a source is active, and its wavelengths,
with `3doptix_parts_get_detailed`, and the coatings with `3doptix_optics_get`. Then confirm:

- the right number of optics, sources (type 8) and detectors (type 9);
- at least one detector and at least one **active** light source, and only the intended sources active;
- every source wavelength inside the band of each coating and filter in its path;
- no unintended duplicate labels or overlapping axial positions;
- every part from the agreed layout is present.

Problems → stop and resolve with the user. Clean → print `✅ Layout audit passed.` Then go on if the user has
already approved this run (conventions §1). Otherwise ask for approval.
