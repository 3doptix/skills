<!-- Generated from shared/ray-table.md by scripts/sync-shared.js — edit the source, not this copy. -->

# 3DOptix MCP — In-Memory Ray Table

## Background & Motivation

`3doptix_simulation_analyze` returns per-surface ray data (hit positions, directions, amplitudes) in its JSON
report, so there is no need to download the result files. It takes their two links from the
`3doptix_simulation_run` answer (conventions §12). **It is a capped sample, not every traced ray.** The
number of rays traced is the source's `visCount` (1–1000), and the table keeps at most `maxDisplayRays` of them
(`3doptix_setup_settings_update`, up to 20,000).

Use the table to follow the beam, find where rays are lost, read directions and check refractive indices. It is also
the source for RMS radius, centroid and encircled energy, as estimates: set `visCount` to 1000 with
`3doptix_light_source_configure` before the run. For power and peak irradiance use `3doptix_analysis_run` on the
detector. This document defines how to keep the table during a session.

---

## What to Capture

After every `3doptix_simulation_analyze` call, extract the `surfaceHits` array from the response and store it as the **session ray table**. Each entry in `surfaceHits` contains:

| Field | Description |
|-------|-------------|
| `surfaceId` | 3DOptix surface ID string |
| `hitCount` | Number of rays hitting this surface |
| `hitPositions` | Array of `[x, y, z]` hit coordinates (mm) |
| `directions` | Array of `[dx, dy, dz]` unit direction vectors |
| `amplitudes` | Array of field amplitudes; relative power is `amplitude²` |
| `beamFootprint` | `{width, height}` in mm — pre-computed by the backend |
| `positionRange` | `{x: [min,max], y: [min,max], z: [min,max]}` — bounding box |
| `averageAmplitude` | Mean amplitude across all rays on this surface |
| `maxAmplitude` | Peak amplitude on this surface |

Also capture the `detectorPerformance` block: `raysReachingDetector`, `primaryRaysEmitted`,
`collectionEfficiency`, `beamFootprint`.

- **Always pass `setupIdentifier`** to `3doptix_simulation_analyze`. Without it no detector metrics are returned.
- The block describes **one** detector. In a setup with several, name the one you want with
  `options.detectorSurfaceIds: ["<front surface id>"]`.
- Hits are listed for both faces of a detector, so they don't prove that it faces the beam. Check the facing
  (conventions §4.3).
- **Ray count is not power.** `collectionEfficiency` and `hitCount` count rays, whatever they carry. For relative
  power compare the sums of `amplitude²` on two detectors; for a value to report, use an analysis.
- `hitPositions` are world coordinates, and `beamFootprint` is the world x-range by y-range. For a surface that
  does not face ±Z, compute width and height in the plane of that surface: for a beam along X use z and y.

---

## Storage Structure (Conceptual)

Maintain one object per session — `SESSION_RAY_TABLE` — with the following shape:

```
SESSION_RAY_TABLE = {
  setupName: string,
  simulationTimestamp: string,
  totalRays: number,
  wavelengths: number[],
  surfaces: [
    {
      surfaceId: string,
      surfaceName: string,
      partLabel: string,
      hitCount: number,
      hitPositions: [[x,y,z], ...],
      directions: [[dx,dy,dz], ...],
      amplitudes: [a1, a2, ...],
      beamFootprint: {width, height},
      positionRange: {x:[min,max], y:[min,max], z:[min,max]},
      averageAmplitude: number,
      maxAmplitude: number,
    },
    ...
  ],
  detector: {
    surfaceId: string,
    raysReachingDetector: number,
    primaryRaysEmitted: number,
    collectionEfficiency: number,
    beamFootprint: {width, height},
  }
}
```

**Surface name resolution:** Cross-reference each `surfaceId` against the known part layout (from `3doptix_parts_list` + `3doptix_parts_get_detailed`) to populate `surfaceName` and `partLabel`. Rays that hit nothing are not listed.

---

## When to Update

| Trigger | Action |
|---------|--------|
| Every `3doptix_simulation_analyze` completes | **Replace** entire `SESSION_RAY_TABLE` |
| Any component position/rotation change + re-simulation | **Replace** (do not accumulate stale data) |
| Detector or light source reconfigured + re-simulation | **Replace** |
| User asks for ray data without a new simulation | **Use existing table** — do not re-simulate |

**Never merge old and new ray tables.** Always replace fully after each simulation.

---

## Analyses Derived from the In-Memory Table

Use `SESSION_RAY_TABLE` directly to answer these requests without additional tool calls:

| User Request | Derived From |
|---|---|
| "What is the beam size on the detector?" | `detector.beamFootprint`, as an estimate (in-plane axes for a rotated detector) |
| "Show me beam size at each surface" | `surfaces[*].beamFootprint` |
| "How many rays reached the detector?" | `detector.raysReachingDetector` |
| "What is the collection efficiency?" | `detector.collectionEfficiency`, a share of rays, not of power |
| "Show the ray table as a file" | Serialize `SESSION_RAY_TABLE.surfaces` to CSV (see Exporting to CSV below) |
| "What is the RMS beam radius?" | Estimate from `hitPositions` of the detector (see RMS Calculation below) |
| "Show amplitude distribution" | Use `amplitudes` array of detector surface |
| "What is the centroid position?" | Mean of `hitPositions` along the two in-plane axes, as an estimate |
| "How does the beam grow through the system?" | In-plane beam size at each surface against path length |
| "Are any rays lost?" | Compare `primaryRaysEmitted` with `raysReachingDetector` (`totalRays` counts ray segments, not rays) |

---

## Exporting to CSV

When the user asks for a ray table file, serialize `SESSION_RAY_TABLE` to CSV with columns:

```
surface_id, surface_hit_index, surface_name, part_label,
hit_x_mm, hit_y_mm, hit_z_mm,
dir_x, dir_y, dir_z,
amplitude
```

One row per hit. `surface_hit_index` counts the hits of one surface, starting at 1. The report does not identify rays, so the same number on two surfaces is not the same ray: don't add a ray ID, and say this when you hand over the file. Write it as `ray_table_<setupName>.csv` wherever the client keeps user-facing files (the working directory in a coding agent, the outputs area in a chat client) and tell the user where it is. If you can't write files, give the CSV as text in a code block; for a long table show the first 50 rows and say how many there are. State in the reply how many rays the sample holds.

The JSON report's `opticalProperties.refractiveIndices` lists the distinct refractive indices the engine actually used. After the first simulation of a part with an unfamiliar material, check every value is plausible (> 1 for glasses and polymers) — compare them with the glass datasheet.

---

## RMS Beam Radius Calculation

Take the two in-plane axes u and v of the detector (x and y for a beam along Z, z and y for a beam along X):

```
centroid_u = mean(u_i)
centroid_v = mean(v_i)
RMS_radius = sqrt( mean( (u_i - cu)^2 + (v_i - cv)^2 ) )
diameter_rms = 2 × RMS_radius
```

Weight each ray with `amplitude²` when the amplitudes differ. With 1000 rays the radius and the centroid are typically
good to about 2 % of the radius for an ordinary spot, and to 5–10 % for a sharp core with a wide, faint halo. Don't
read smaller changes as an improvement.

**This is the geometric size; diffraction is not in it.** Calculate the Airy radius as well, `1.22·λ·f/D` for a uniformly
lit beam of diameter D at the lens. They are different measures, so report both and don't replace
one with the other. When the geometric radius is the smaller one, say that diffraction probably dominates and that the
real spot is larger than the ray estimate. For an imaging lens, the `psf` analysis of the imaging-system tools shows the
real spot shape.

The JSON report is large, several hundred thousand characters at 1000 rays. Let the client save it to a file and read
it with a script. If you can't do that, use `visCount: 100`; the errors are then about three times larger.
`visCount` is a setting of the user's light source: say that you change it, and set it back afterwards.

Report as: `RMS radius ≈ X.XX mm (estimate from N sampled rays)`. For a Gaussian beam the 1/e² radius is
1.41 × the RMS radius; for a uniform disc the edge radius is 1.41 × the RMS radius.

---

## Notes on the Table

| Topic | Guidance |
|------------|---------|
| Ray count limited by the source's `visCount` (1–1000) | Raise it with `3doptix_light_source_configure`, then simulate again |
| `3doptix_simulation_analyze` ray data is per-surface, not full ray paths | Cannot reconstruct individual ray trajectories across surfaces |
| Amplitudes are relative field values, not watts | Report as normalized or relative units unless calibration is known |
