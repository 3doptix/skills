# 3DOptix MCP — Light Sources & Optical Calculations

Read before choosing or configuring a light source, collimating a diverging source, modelling a
fibre, LED, display or extended emitter, or doing EFL / refractive-index / beam-expander calculations.

---

## 1. Choosing a source type

`3doptix_light_source_create` → `sourceType`:

| Physical source | `sourceType` | Notes |
|---|---|---|
| Collimated beam / laser | `PLANE_WAVE` *(default)* | No divergence. Cross-section via `planeWaveShape`. |
| Gaussian laser beam | `GAUSSIAN_BEAM` | Set the waist radius (`gaussianWaistX`, `gaussianWaistY`) and place the source **at the waist**. |
| Single-mode fibre output | `GAUSSIAN_BEAM` | Waist = MFD/2; place the source at the facet. |
| Multimode fibre output | `POINT_SOURCE` | Half-cone angle = asin(NA), at the facet. When the core size matters, use a small `SCREEN_SOURCE` of that size instead. |
| Diverging point emitter (cone) | `POINT_SOURCE` | Divergence via `pointSourceDivergenceType`. |
| Isotropic or hemispherical emitter, bulb | `OMNIDIRECTIONAL_POINT_SOURCE` | `omniTruncationAngle` (180 = full sphere, 90 = hemisphere). Supports aiming. |
| Display, DMD, LCD, image-forming emitter | `SCREEN_SOURCE` | RGB pixel grid driven by an uploaded image. See §3. |
| Beam with a custom phase or amplitude profile | `CUSTOM_BEAM_SOURCE` | One wavelength + uploaded phase (and optional transmittance) image. See §3. |
| LED | `SCREEN_SOURCE` | Set up as a Lambertian emitter, see below. |
| Measured ray set | — | The user creates the ray-file source in the 3DOptix web app; then continue on that setup. |

**Lambertian emitter (LED):** `SCREEN_SOURCE`, 1×1 pixels, `screenHalfWidth` and
`screenHalfHeight` = half the emitting area (0.05 mm when unknown), `screenEmissionModel: "LAMBERTIAN"`,
`screenMaxTheta: 90`. Tell the user how the LED is modelled.

**Focused Gaussian beam:** place the source at a waist and focus the beam with a lens (or an ideal lens,
`3doptix_paraxial_lens_create`).

Every simulation needs at least one source with `isActive: true` (the default) and at least one detector.

---

## 2. Common options

**`PLANE_WAVE` cross-section** (`planeWaveShape`): `CIRCULAR` *(default, `planeWaveRadius`)*,
`RECTANGULAR` (`planeWaveWidth`/`Height`), `ELLIPTICAL`, `ARBITRARY`.

**`POINT_SOURCE` divergence** (`pointSourceDivergenceType`): `HALF_CONE_ANGLE` *(default)*,
`HALF_WIDTH_RECT`, `HALF_WIDTH_AT_Z`; angles via `pointSourceAngleX` and `pointSourceAngleY` (0.001–180°, default 10°).

**`OMNIDIRECTIONAL_POINT_SOURCE`**: `omniTruncationAngle` (0.001–180°), `omniDistributionType`
`RANDOM` *(default, supports aiming)* or `REGULAR` (Fibonacci lattice).

**Ray density** (`densityPattern`): `CONCENTRIC_CIRCLES` *(default)*, `XY_GRID`, `RANDOM`.

**Power** is relative (0–1 000 000, default 1), not watts. **Wavelengths** are an array in nm (default `[550]`).

**`visCount`** (1–1000) is the number of rays traced by `3doptix_simulation_run`. Set it on create or change it
later with `3doptix_light_source_configure`. The ray count of an analysis is separate (`numRays` in `meta`).

**Aiming** (`aimingEnabled`, `aimingSurfaceId`, `aimingRadius`) sends rays toward one face — useful when
most of an omnidirectional emitter's rays would miss the optics. Works with
`OMNIDIRECTIONAL_POINT_SOURCE` (`RANDOM` only), `SCREEN_SOURCE` and `CUSTOM_BEAM_SOURCE`.
`aimingSurfaceId` is the target face's `id` in the `surfaces` list of `parts_get_detailed`.

- Aim an omnidirectional source with `omniTruncationAngle: 180`.
- Use an aimed screen or custom-beam source for framing, focus and orientation. For brightness, uniformity or
  power, turn aiming off and trace more rays.

---

## 3. Screen and custom-beam sources

Both are pixel grids. Each pixel emits with the chosen angular model.

| Parameter | Meaning | Default |
|---|---|---|
| `screenHalfWidth` / `screenHalfHeight` | Half-size in mm (full size = 2×) | 10 mm |
| `screenPixelsX` / `screenPixelsY` | Grid size; auto-synced to an uploaded image | 20 × 20 |
| `screenEmissionModel` | `OMNIDIRECTIONAL`, `LAMBERTIAN`, `GAUSSIAN`, `SUPER_GAUSSIAN`, `ABG`, `COS_NTH` | `GAUSSIAN` |
| `screenSigmaX`, `screenSigmaY`, `screenAzimuthTheta` | Gaussian / super-Gaussian width and azimuth (deg) | 10°, 10°, 0° |
| `screenGx`, `screenGy` | Super-Gaussian exponents | 1 |
| `screenAbgA`, `screenAbgB`, `screenAbgG`, `screenCosN` | ABG and cosⁿ parameters | 1, 2, 2 and 1.5 |
| `screenMaxTheta` | Max emission half-angle (deg). To change it, send `screenEmissionModel` in the same call | 90° |
| `screenWavelengthRed`, `screenWavelengthGreen`, `screenWavelengthBlue` | Channel wavelengths (nm); custom beam uses red only | 630 / 532 / 465 |
| `screenTransmittanceUrl` (+ `Name`, `Width`, `Height`) | Uploaded intensity image | — |
| `screenPhaseUrl` (+ `Name`, `Width`, `Height`) | Uploaded phase image (`CUSTOM_BEAM_SOURCE` only) | — |

Images are uploaded with `3doptix_request_file_upload(contentType: "image/png", category: "screen_image",
setupId)` — `setupId` is required for this category. When `get_upload_status` completes, its metadata
carries the image width and height; pass them as the `…Width` and `…Height` fields. The full upload flow is
in the `3doptix-import` skill.

### Imaging a picture through a lens
- Very few rays from a wide-angle screen reach a small or distant lens. A collection of a few percent or less
  is normal here and is not a fault.
- Run about 10 million rays first, read "Total hits" under the rendered picture (`include_image: true`), then scale
  the ray count from that. Aim for at least 20 hits per lit pixel; noise falls with the square root of the hits.
- For a quick look at framing, focus and orientation, aim the source at the first lens face with `aimingRadius`
  just above the lens aperture radius. Take brightness from a run without aiming (§2).
- One detector pixel covers `pixel pitch × target distance / focal length` on a distant target. Details smaller
  than two of these alias.

---

## 4. Collimating a diverging source

- Required EFL: `f = beam_radius_target / tan(θ_half)`.
- Lens NA ≥ sin(θ_half).
- Source-to-lens distance must equal the chosen EFL (measured to the lens's principal plane, not its
  front vertex — see conventions §C3). If they differ, flag and resolve with the user before placing.
- After choosing the lens, recompute the expected output divergence and check it against the spec.
- Unspecified emitter size → Ø0.1 mm (half-width 0.05 mm); tell the user.
- When the design needs a collimated beam, put the collimating lens first. A lens that images the source or the
  fibre end onto a target needs none.

---

## 5. Gaussian beam relations

Run analytically before placing parts; flag only conflicts with the spec.

- **Beam radius:** `w(z) = w0·√(1 + (λz / πw0²)²)`
- **Rayleigh range:** `z_R = πw0² / λ`
- **Collimator EFL:** `f = beam_radius_target / tan(θ_div)`
- **At each lens:** check `w(z_lens)` against CA ≥ 1.5× beam diameter

---

## 6. Calculation tools

| Goal | Tool |
|---|---|
| n at a wavelength | `3doptix_calculate_refractive_index` |
| Material for a target n | `3doptix_find_material_by_refrctv_idx` |
| Radii for a target EFL | `3doptix_find_spherical_radii_for_target_efl` |
| EFL from radii and thickness | `3doptix_spherical_lens_maker_calculate_efl` |
| First radius (R2, EFL, t fixed) | `3doptix_lens_maker_calc_first_radius` |
| Second radius (R1, EFL, t fixed) | `3doptix_spherical_lens_maker_second_radius` |
| Thickness for a target EFL | `3doptix_spherical_lens_maker_thickness_for_efl` |
| Ball-lens diameter for a target EFL | `3doptix_find_ball_lens_diameter_for_target_efl` |
| Beam expander of two positive lenses, with a focus between them | `3doptix_build_beam_expander_lenses` |
| Multiplet feasibility | `3doptix_calculate_multiplet_min_thickness` |

**Beam expander with a negative first lens** (shorter, no focus inside): for the magnification M and the length d,
`f₁ = −d / (M − 1)` and `f₂ = M·d / (M − 1)`. Search the catalog for a plano-concave and a plano-convex lens near these
values. Keep the ratio M; the length may differ.

A plano lens has `f = R / (n−1)` exactly, with no thickness term. So a two-plano-lens afocal expander
in one glass has magnification `M = R_curved,2 / R_curved,1`. The beam diameter grows by |M|. The
ratio does not depend on wavelength or thickness, but the output is collimated only at the wavelength where the
principal planes are exactly `f₁ + f₂` apart (f₁ is negative for a negative first lens). Set the spacing for the design
wavelength.
Pick catalog pairs by radius ratio, not by the rounded catalog EFL.
