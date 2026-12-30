# 3DOptix MCP — Surface Scattering (BSDF)

Read before calling `3doptix_surface_scattering_update`. Use it to model surface roughness, diffuse
surfaces or stray light, or to switch scattering off for an idealised run.

It works on the surfaces of optics (type 2 in `3doptix_parts_list`). For an imported STEP part, set scattering per face
with `3doptix_cad_configure`. Catalog mounts take none.

## Workflow

1. `3doptix_parts_get_detailed` on the part → pick the surface and note its `surface.id`.
2. Optionally `3doptix_surface_get` to confirm which physical face it is.
3. `3doptix_surface_scattering_update(setupIdentifier, partIdentifier, surfaceIdentifier, enabled, scatteringData?)`.
4. Scattering is computed **during simulation**, so the effect appears only after the next
   `3doptix_simulation_run` — ask for approval as usual.

`surfaceIdentifier` must be the literal `surface.id`, never a label.

## Parameters

`scatteringData.parameters`:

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
