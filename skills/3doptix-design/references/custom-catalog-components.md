<!-- Generated from shared/custom-catalog-components.md by scripts/sync-shared.js — edit the source, not this copy. -->

# 3DOptix MCP — Custom Catalog Components

Read this reference before creating any custom catalog lens, mirror, aperture, grating, or multiplet with `3doptix_lens_create`, `3doptix_mirror_create`, `3doptix_aperture_create`, `3doptix_grating_create`, or `3doptix_multiplet_create`.

Custom parts are the exception. Search the catalog first (type-specific `3doptix_search_*` tools) and create a part only when nothing close enough exists. Hardcoded or eyeballed radii routinely miss the target EFL by 10–30 %, and the user only sees it after a simulation, so never skip the sub-routine below.

## Workflow Summary

1. Run the **Lens Geometry Sub-Routine** below for any lens (or the equivalent geometry calc for mirrors/gratings).
2. For multiplets only: call `3doptix_calculate_multiplet_min_thickness` first to verify the design is physically realizable.
3. When BFL, FFL, or principal-plane placement matters, compute those values manually from thick-lens equations and state the sign-convention assumptions. Do not present BFL or FFL as values returned by an MCP tool unless the response explicitly includes them.
4. Create the catalog entry — use `checkExist: true` to avoid duplicates.
5. Add to setup with `3doptix_setup_add_optics`, passing the `number_id` value as `componentNumberId`.

> ⚠️ **`number_id` vs `id`:** Search and creation tools return both `id` (an internal search ID) and `number_id` (the catalog component ID). The `3doptix_setup_add_optics` parameter is **`componentNumberId`** — always pass the `number_id` value. Passing `id` will fail or place the wrong component.

## Lens Geometry Sub-Routine

Hardcoded or eyeballed radii almost always miss the target EFL by 10–30 % — small radius errors integrate into large focal-length errors via the lens-maker equation, and the user only sees the problem after running a simulation. Run this sequence before every `3doptix_lens_create`.

### Step A — Refractive index at design wavelength
```
3doptix_calculate_refractive_index(
  material: "N-BK7",
  wavelength: { value: 550, units: "nm" }
) → n
```
Glasses vary by ~0.01–0.03 in refractive index across the visible band, so a generic `n = 1.5` assumption can shift EFL by several percent. Compute `n` at the actual design wavelength. For multi-wavelength systems, compute at each λ and target the primary one. Use the optional `company` param (e.g. `"Schott"`) to disambiguate when multiple materials match.

### Step B — Radii from EFL, n, thickness
```
3doptix_find_spherical_radii_for_target_efl(
  refractive_index: n,
  efl: <target EFL>,
  system_units: "mm",
  central_thickness: T    ← starting value: D / 20 (D = clear aperture diameter)
) → { r1, r2 }  per lens subtype
```
The tool takes positive focal lengths only. For a **diverging lens** pass |f|, then set the signs yourself: the front
face of a plano-concave lens gets a negative `r1`; a biconcave lens has `r1 < 0` and `r2 > 0`. Step C must then give a
negative EFL.

There is no shape-factor parameter — the tool returns radii for all valid subtypes (biconvex, plano-convex, etc.). Choose the subtype that best matches the design.

**Radius signs follow the side of the centre of curvature**, in every lens tool: positive when it lies on the +Z side. A biconvex lens has `r1 > 0` and `r2 < 0`, also where a parameter is described as "convex" or "concave"; two positive radii make a meniscus. Its power depends on how much the radii differ: 50 and 50 mm give almost none, 20 and 100 mm a clearly positive lens. A flat side is a very large radius (e.g. `1e9`) in the EFL calculator and an omitted field in `lens_create`.

### Step C — Verify EFL
```
3doptix_spherical_lens_maker_calculate_efl(
  refractive_index: n,
  r1: <value>,
  r2: <value>,
  central_thickness: T
) → efl
```
EFL must match target within ≤ 1 % (≤ 0.1 % for precision systems). If off: adjust `central_thickness` or choose a different subtype's radii, then re-verify.

### BFL and detector position

Always report **BFL** and principal plane shift `H = EFL − BFL` to the user. Compute BFL analytically:
```
BFL = EFL·(1 - (n-1)·T / (n·R1))
```
Detector position — the lens `pose` is its **front vertex** (conventions §3), so the back vertex sits at `z_lens + T`:
```
z_detector = z_lens + T + BFL        ← never place at EFL from the pose point
```

For the distance in front of the lens use the front focal length, `FFL = EFL·(1 + (n−1)·T / (n·R2))`, measured from the
front vertex toward the source. The vertex gap of an afocal pair is `BFL₁ + FFL₂`.

### Manufacturability check

Run before `3doptix_lens_create`:
```
sag(R, D) = |R| - √(R² - (D/2)²)      [0 for a flat side]
E = T - sag(R1, D) - sag(R2, D)       [edge thickness; add the sag of a concave side instead]
Required: T ≥ 1 mm  AND  E ≥ 1 mm
```
If either fails: increase `T` by 1 mm, re-call `3doptix_find_spherical_radii_for_target_efl`, re-verify. Iterate until both pass. For biconcave lenses the center thickness floor (`T ≥ 1 mm`) applies instead of edge thickness.

### Full sequence
```
1. 3doptix_calculate_refractive_index(material, wavelength) → n
2. 3doptix_find_spherical_radii_for_target_efl(n, efl, system_units, central_thickness) → r1, r2
3. 3doptix_spherical_lens_maker_calculate_efl(n, r1, r2, central_thickness) → verify EFL
4. Manufacturability check (sag + edge/center thickness)
5. 3doptix_lens_create(variant, name, materialId, diameter, thickness, r1, r2)
   ← materialId = number_id from 3doptix_material_search_by_name (e.g. "n-bk7_schott")
6. 3doptix_optics_get(number_id) → check that `subType` is the shape you meant, before placing it
```

## Component Variant Reference

**Lens variants** (`3doptix_lens_create` → `variant`): `spherical`, `conic`, `biconic`, `aspheric`, `zernike`. An ideal lens without aberrations is a setup part, not a catalog part: `3doptix_paraxial_lens_create(diameter, efl)`.

**Aperture variants** (`3doptix_aperture_create` → `variant`): `rectangular`, `rectangular_with_elliptical_stop`, `elliptical`, `elliptical_with_rectangular_stop`.

**Mirror variants** (`3doptix_mirror_create` → `variant`): `circular`, `rectangular`, `roof_prism`, `right_angle`, `off_axis_parabolic`, `parabolic`, `cylindrical`, `curved`.

## Parameter Rules & Constraints

### `3doptix_lens_create` — spherical variant, r1/r2

For `variant: "spherical"`, at least one of `r1` or `r2` must be provided; providing only `r2` (omitting `r1`) is valid. The tool auto-orients so the curved surface becomes `r1` and the flat surface becomes `r2`. Do **not** pass `0` or `null` for the omitted radius — omit the field entirely.

### `3doptix_grating_create` — blaze and orders

- `blazeAngle` is in **degrees** (−90 to 90) and `blazeWavelength` in nanometers. Both are **required** for `blazed`, `echelle` and `transmission`; only plain `reflective` gratings do without them.
- `grooves` is a whole number of lines per mm. `reflective` and `blazed` take `diameter`; `echelle` and `transmission` take `width` and `height`.
- A new grating traces orders −2 to +2. Set the range you need with `3doptix_surface_grating_update` on the grating face (about 50 orders in total at most).
- Use the simulation for angles and dispersion. When power matters, trace only the order you use and apply its efficiency from the datasheet.

### `3doptix_aperture_create` and `3doptix_aperture_configure` — phase range

`innerPhase` and `outerPhase` must be in the range **[0, 2π]** radians (approximately 0 to 6.2832). Values outside this range fail schema validation.

### `3doptix_optics_update` on public catalog optics

Calling `3doptix_optics_update` on a **public** catalog optic causes the backend to auto-clone it as a new private entry with a different `number_id`. Pass the whole object from `3doptix_optics_get` with your edits in it, not only the changed fields. The response will include `cloned: true`, `originalNumberId`, and the new `number_id`. If the optic was already in a setup, add the new `number_id` with `3doptix_setup_add_optics` at the same pose, then delete the old part (with confirmation). Until then the setup keeps the old one.

### `materialId` format

`materialId` in all creation tools must be the `number_id` value returned by `3doptix_material_search_by_name` — this is lowercase with a vendor suffix (e.g., `"n-bk7_schott"`, `"sf11_schott"`). Do **not** use display names like `"N-BK7"` or `"SF11"`: several vendors can share one name.

## Mirror Coatings & Catalog Selection

### Custom mirrors via `3doptix_mirror_create`

**Always pass `coating`**: it is what makes the mirror reflect. The face name depends on the variant:

| Variant | `coating` |
|---|---|
| `circular`, `rectangular`, `parabolic`, `off_axis_parabolic`, `cylindrical`, `curved` | `{ front: "ideal_reflector" }` |
| `right_angle` | `{ hypotenuse: "ideal_reflector" }` |
| `roof_prism` | `{ front_left: "ideal_reflector", front_right: "ideal_reflector" }` |

Check the result with `3doptix_optics_get`: `coating` must name the reflecting face. Do not use unverified coating names like `"Perfect Reflector"`, and do not set a rear absorbing coating unless its identifier is verified.

### Catalog mirror candidates (Edmund Optics protected-silver)

Flat round mirrors for general use, `number_id` (diameter in mm):
`edm_89-463` (5), `edm_89-467` (10), `edm_89-470` (12.5), `edm_45-757` (12.7), `edm_89-475` (15), `edm_89-482` (25), `edm_45-758` (25.4), `edm_89-487` (30), `edm_89-488` (35), `edm_89-494` (50), `edm_48-017` (50.8). The vendor prefix is part of the ID.

Always verify availability and exact specs with `3doptix_optics_get` before adding via `3doptix_setup_add_optics` — these IDs were correct at the time of writing but catalog state can change.

### Dichroics

When the design uses the reflected beam, choose a part of subtype *Dichroic Mirror*. After adding any dichroic, check in the ray table that both arms carry rays at their wavelengths.
