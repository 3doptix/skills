# 3DOptix MCP — Analysis Catalog

Read this reference after each `3doptix_simulation_run` and before presenting analysis choices or calling `3doptix_analysis_run`. It lists what is available, when each analysis applies, the exact `meta` values, and how to present results.

**PSF, MTF, wavefront, distortion and the other lens analyses are different.** They come from the imaging-system tools (`../3doptix-workflow/references/optimization-workflow.md`) and need no ray trace, light source or detector. The rules below about simulations, detectors, collection and approval don't apply to them: when the user asks for the MTF, that is the go-ahead.

## Analysis Offer — Trigger & Rules

Never run `3doptix_analysis_run` automatically. After each `3doptix_simulation_run`, evaluate applicable analyses, present only valid options, and wait for user selection or explicit approval.

**Applicability Criteria — offer an analysis only if ALL conditions are met:**

| Criterion | Rule |
|-----------|------|
| Design type | MTF, PSF, wavefront, distortion → imaging systems only, with the imaging-system tools. OPD and ray aberrations → the same. Spot size → most systems. Focus plane distance → converging beam systems only. |
| Design maturity | Do not offer phase analyses until the ray trace shows a geometrically correct beam at the detector. The imaging-system analyses need a defined imaging system instead. |
| Source coherence | Coherent analyses → only when source is coherent or partially coherent. Never offer for incoherent sources. |
| Spectral analysis | Offer `"Spectral Collection Analysis"` only when the source has multiple visible wavelengths or the user asks for spectral/color collection. |
| Ray count | Power comes from an analysis with 1,000,000 rays per source; 100,000 is the minimum. RMS radius and centroid come from the ray table (at most 1000 rays per source), as estimates. |
| Analysis resolution | For FAST (`"Spot (Incoherent Irradiance)"` with `meta/type: 0`), keep `meta/resolution/x <= 100` and `meta/resolution/y <= 100`; use ADVANCED (`meta/type: 1`) for high-resolution runs. For the workflow's default Advanced Incoherent preset, explicitly pass `meta/resolution: { x: 300, y: 300 }`. |
| Simulation quality | Do not offer any analysis if the beam misses the detector or collection is far below what the design predicts. Flag the geometry issue first. Low collection is normal for screen and omnidirectional sources, beam splitters and spectrometers. |

## Offer Format

Analysis selection guide:
- Coherent source + phase/wavefront need → `"Coherent Phase"`.
- Coherent source + irradiance/fringes need → `"Spot (Coherent Irradiance)"`.
- Incoherent source + irradiance/spot map → `"Spot (Incoherent Irradiance)"`.
- Multi-wavelength visible/RGB source → `"Spectral Collection Analysis"`.
- Focus position, footprints, lost rays, RMS radius and centroid → ray table (`3doptix_simulation_analyze`). Power, peak irradiance and the shape of the spot → `"Spot (Incoherent Irradiance)"`.
- PSF, MTF, wavefront, distortion, field curvature of an imaging lens → `3doptix_imaging_system_analyze`.

Present the offer in this form, as a normal numbered list:

*Analyses available for your system at this stage:*

1. Spot size estimate on sensor plane, from the ray table (`3doptix_simulation_analyze`)
2. Focus plane distance, from the ray table (`3doptix_simulation_analyze`)
3. Spot diagram (irradiance map): `"Spot (Incoherent Irradiance)"` or `"Spot (Coherent Irradiance)"`
4. Phase on a detector: `"Coherent Phase"` (coherent sources only)
5. PSF, MTF, wavefront, distortion: imaging-system tools (imaging lenses only, no GPU time)

*Select by number, list multiple (e.g. '1 3'), or type 'all' to run all applicable analyses.*

After presenting results, ask: *"Would you like to iterate, run additional analyses, or move to a different step?"*

**Never offer:** analyses failing any applicability criterion, analyses not listed in this reference. The Huygens PSF/MTF of the imaging-system tools are slow: warn before running them.

## Available Analyses & Chat Presentation

Use `3doptix_analysis_run` for irradiance and phase on a surface. Ray-table rows use `3doptix_simulation_analyze` instead. **Note:** `3doptix_analysis_run` is a combined tool — it configures an analysis type on a surface **and** immediately runs the ray tracing simulation in a single operation. It is not just an analysis configuration step. Present results as described immediately after each analysis completes.

`3doptix_analysis_run` accepts seven names. Use them exactly:
- FAST (`meta/type: 0`): `"Spot (Incoherent Irradiance)"` only.
- ADVANCED (`meta/type: 1`): `"Spot (Incoherent Irradiance)"`, `"Spot (Coherent Irradiance)"`, `"Coherent Phase"`, the `" Polarized"` version of each of the three, and `"Spectral Collection Analysis"`.

PSF, MTF, wavefront (OPD), distortion and through-focus analyses come from the imaging-system tools.

A slash goes one level down: `meta/type` is the field `type` inside `meta`. Send nested objects, never a key with a slash in it. `meta/numRays` must be an object keyed by light source part `id` values from `3doptix_parts_list` where `type === 8`; do not use labels, wavelengths, or display names as keys. Include every light source of type 8 in the setup, switched-off ones too (0 rays is allowed).

For the default Advanced Incoherent offer, use `meta/name: "Spot (Incoherent Irradiance)"`, `meta/type: 1`, `meta/numRays` with `1000000` rays per active light-source ID, and explicitly pass `meta/resolution: { x: 300, y: 300 }`. `meta/type` and `meta/resolution` are required parameters.

### Spot / Irradiance Analyses

| Analysis | Mode | Chat Presentation |
|----------|------|-------------------|
| `"Spot (Incoherent Irradiance)"` | FAST / ADV | Default Advanced Incoherent: `meta/type: 1`, 1,000,000 rays per active source ID in `meta/numRays`, explicit `meta/resolution: { x: 300, y: 300 }`. Rendered false-color image. Annotate: total power as a fraction, peak irradiance, spot shape. Add RMS radius and centroid from the ray table. |
| `"Spot (Coherent Irradiance)"` | ADVANCED | Rendered false-color irradiance map for coherent sources. Annotate: fringe shape, period and contrast. |
| `"Coherent Phase"` | ADVANCED | Rendered false-color phase map. Annotate: the phase range, qualitative aberration type. RMS wavefront error comes from the imaging-system tools. |
| `"Spectral Collection Analysis"` | ADVANCED | Use for multi-wavelength visible/RGB systems. Annotate color spread, collection balance, and wavelength-dependent behavior. |

### Lens-Model And Ray-Table Results

| Analysis | Mode | Chat Presentation |
|----------|------|-------------------|
| PSF | `3doptix_imaging_system_analyze` + `_render` | Chart link. Annotate: Airy radius, Strehl ratio, encircled energy. |
| MTF | `3doptix_imaging_system_analyze` + `_render` | Chart link. Annotate: cutoff frequency, MTF at the frequency that matters to the user, sagittal vs. tangential. |
| Wavefront, distortion, field curvature, lateral color, ray fans | `3doptix_imaging_system_analyze` + `_render` | Chart link with the worst field named. |
| Spot Size on Sensor Plane | Ray table / `3doptix_simulation_analyze` | Text block: RMS radius, centroid offset, rays on sensor, marked as an estimate from N sampled rays. |
| Focus Plane Distance | Ray table / `3doptix_simulation_analyze` | Text block: current detector z, paraxial focus z, delta (shift), min RMS at focus, RMS at detector. Converging beam only. |

For FAST analysis runs, keep `meta/resolution/x <= 100` and `meta/resolution/y <= 100`. This limit applies to analysis resolution, not detector physical size.

## Reading the Numbers

| Number | Take it from |
|---|---|
| Total power, total hits, value range | The analysis: the table under the rendered picture |
| RMS radius, centroid, encircled energy, divergence | The ray table with `visCount: 1000` (`../3doptix-workflow/references/ray-table.md`), given as an estimate |
| Spot, wavefront and MTF of an imaging lens | The imaging-system tools (`../3doptix-workflow/references/optimization-workflow.md`) |

- **Read before you report.** `3doptix_analysis_render` answers with a link only. Add `include_image: true` when your client can show you pictures, or use `mode: "zip"` and read the metadata file in it when you can open files. If neither works, give the user the link and say that you can't read the values. Never state a number you have not read.
- **Which file to use.** One run returns several files, `analysis_0`, `analysis_1`, … in a fixed order: first all sources together, then each source, then each coherence group. An ADVANCED spot has four files in the first block: the X, Y and Z field components, then the total. So `analysis_3` is **the total of all sources**; `analysis_0` holds one component only. Then come five files for each source and for each coherence group, with the total in fourth place: `analysis_7` is the first source alone, `analysis_12` the second. (Above 1,000,000 pixels an incoherent spot has only four files per source.) If the answer labels its files (`target`, `polarization`), go by the labels. A FAST run has one file per block: `analysis_0` is all sources. The coherent phase has no all-sources block, so its files start with the first source.
- **FAST or ADVANCED:** use FAST for spot shape and position. Use ADVANCED for every power figure, and whenever beam splitters, polarizers, coatings or tilted plates are in the path.
- **Power:** source power is relative, so report power as a fraction. Run the same analysis on a detector before the optics and divide the two totals ("Total power" in the rendered overlay).
- **Coherent irradiance:** report fringe shape, period and contrast, and compare only runs with the same number of rays. Take power figures from the incoherent spot.
- **Waveplates:** use the coherent polarised analyses.
- **An empty map:** check the detector's facing first (conventions §C4.3).
- **Keep results you want to compare.** Running the same analysis again replaces its files, so render or download the first result before the next run. The picture link stays the same too, also when you render the same file in another display type: write the numbers down, and don't use an old link as the "before" picture.

## Rendering Analysis Outputs

`3doptix_analysis_run` returns zipped analysis files and `maps_url`; it does not by itself return a rendered PNG/JPEG. For analysis-image rows where the chat presentation says "rendered image" or "rendered false-color image", call `3doptix_analysis_render` after `3doptix_analysis_run` succeeds:

1. Use `analysisUrl` from the `url` of the right item in the list `data/analysis` (see "Which file to use" above). The list is not in numerical order: go by the file name.
2. Use `mapsUrl` from `data/maps_url`.
3. Use `mode: "image"` for normal chat presentation, or `mode: "zip"` when the user asks for downloadable plain image + overlay + metadata.
4. Default `displayType` to `"FALSE_COLOR"` for irradiance/spot and phase maps unless the user requests another rendering style. Valid override strings are `"GRAY_SCALE"`, `"SPECTRAL_VIEW"`, and `"USER_DEFINED_COLORS"`.
5. Present the returned `data/imageUrl` or `data/zipUrl`. To read the values yourself, see "Reading the Numbers".

## `3doptix_analysis_update` Restriction

`3doptix_analysis_update` accepts the same seven analysis names as `3doptix_analysis_run`.

---

## `3doptix_analysis_run` Usage Gate

Call `3doptix_analysis_run` only when:
- The user explicitly requests a specific analysis by name or number, or
- It is listed in a plan the user approved, or
- You judge it necessary, stop, explain why, and get user approval.

Never call `3doptix_analysis_run` proactively after `3doptix_simulation_run`, when `3doptix_simulation_analyze` already answers the question, or to verify collimation when simpler ray checks are sufficient.
