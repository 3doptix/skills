---
name: 3doptix-import
description: "Bring existing designs and files into 3DOptix: convert Zemax .zmx or CODE V .seq lens files directly into a setup, import .opt setup files, upload STEP/STP CAD parts as mechanics or as optical elements (glass, mirrors, light guides), upload images for screen or custom-beam light sources, and start from a ready-made starter template. Use whenever the user has a file to upload, mentions Zemax, OpticStudio, CODE V, a lens prescription file, a STEP/CAD model, a lens prescription from a paper or patent, or an .opt file, or wants to start from an existing design or template rather than from scratch."
---

# 3DOptix — Import Files & Start from Templates

Paths count from this skill's folder, also in reference files. The `3doptix-workflow` skill of this plugin holds the texts that
all skills share: the conventions (part 2 of its SKILL.md, §C1 to §C12), the placement checks (part 3, §K1 to §K8) and the
reference files. If one of its files doesn't exist, stop before you build, change or run anything. Tell the user
that the plugin is incomplete, and to install the whole plugin.

MCP agents cannot receive files directly. Every file goes through a one-time browser upload page,
then a conversion tool. **Read part 2 of `../3doptix-workflow/SKILL.md`** before changing anything in the
resulting setup.

---

## 1. Pick the path

| The user has… | Upload category | Then call | Section |
|---|---|---|---|
| Zemax `.zmx` (sequential) or CODE V `.seq` | `seq_zmx` | `3doptix_setup_convert_seq_zmx` | §3 |
| 3DOptix `.opt` setup file | `setup` | `3doptix_setup_create_from_file` | §4 |
| STEP / STP part, mechanical or optical | `cad` | `3doptix_cad_upload_and_process` | §5 |
| PNG/JPG for a screen or custom-beam source | `screen_image` | `3doptix_light_source_create` / `_configure` | §6 |
| A ray file (measured source) | — | The user creates the source in the web app | §7 |
| Nothing yet, wants a quick start | — | `3doptix_setup_create_from_template` | §8 |
| A lens prescription in a paper, patent or drawing | — | `3doptix_lens_create`, `3doptix_multiplet_create` | §9 |

Other Zemax formats: binary `.ZOS` files, `.ZAR` archives and `.ZMF` lens catalogs cannot be converted. Ask the user to export the design from OpticStudio as a sequential `.zmx`
(File → Export → Zemax ZMX). Non-sequential `.zmx` files are rejected by the converter.

---

## 2. Upload flow (all file types)

1. `3doptix_request_file_upload(contentType, category, setupId?)` → `token`, `uploadPageUrl`, `expiresAt`.
2. Present `uploadPageUrl` immediately: *"Please open this link to upload your file."* It expires in 15 minutes.
3. Poll `3doptix_get_upload_status(token)` every ~10 s, starting ~10 s after sharing the link.
   **Do not ask the user to confirm the upload** — just poll. Allow at least 10 polls (~2 min).
   If you can't wait between calls, end your turn instead: ask the user to tell you when the upload is done, then
   check the status once.
4. Status runs `pending → validating → complete` (use the returned `s3Url`) or `failed` / `expired`.

| Category | `contentType` |
|---|---|
| `seq_zmx`, `setup`, `ray_file` | `application/octet-stream` |
| `cad` | `application/step` |
| `screen_image`, `image` | `image/png` (or `image/jpeg`) |

| Problem | Action |
|---|---|
| `failed` | Report the `message` in `validation` if present; ask whether to retry |
| `expired` | Request a fresh link |
| Still `pending` after ~2 min | Report the timeout; ask the user to check the upload and whether to retry |

---

## 3. Zemax / CODE V lens file → setup

1. `3doptix_request_file_upload` with `contentType: "application/octet-stream"` and `category: "seq_zmx"`.
2. The user uploads the file. Poll `3doptix_get_upload_status` until `"complete"`.
3. `3doptix_setup_convert_seq_zmx` with `s3Url` and, if you like, `setupName`. It takes 30–120 s.

- `setupName`: default to the file name plus a timestamp (`[Name]_YYYY-MM-DD_HH-MM`); check
  `3doptix_setup_list` (`limit: 200`) for clashes.
- The new setup is in mm. It is not listed publicly, but anyone who has its link can view it (conventions §C7).
- The converter creates the optics and the file's **imaging system** (stop, fields, wavelengths, object and image
  distance). It removes the file's own light source and detector, so lens analyses and the optimizer work at
  once (`../3doptix-workflow/references/optimization-workflow.md`), while `3doptix_simulation_run` needs a source first.
- `created: false` in `imaging_system` comes with `reasons`. Report them and, if it makes sense, define the system
  with `3doptix_imaging_system_create`.
- The import covers geometry, glasses and the imaging system. **Set the coatings afterwards** when transmission or
  ghosts matter: ask the user which ones the design uses.
- The file is deleted once it has been read, also when the conversion fails. Never convert the same `s3Url`
  twice; ask for a new upload. A `state: "running"` answer is not a failure: call again with its `jobId`.
- Leave `labels` out, or use only: General, Microscopy, Telescopy, Spectroscopy, Imaging, Non-linear optics,
  Fiber, Illumination, Light sources, Laser Optics, Diffractive Optics.
- Conversion **warnings** come back in the `errors` array and are non-fatal. Report every one —
  they mark surfaces that were approximated or skipped (unsupported surface types, glasses mapped
  to a substitute, apertures).

**After conversion:**
1. Share the widget URL and say who can open it (conventions §C7). For a confidential design ask first, or switch link
   sharing off.
2. Snapshot the setup (`3doptix_parts_list`, `parts_get_detailed`) for parts and positions.
3. Run `3doptix_imaging_system_prescription`. It has the radii, thicknesses, glasses and diameters: compare them, and
   EFL, F/# and track, with the original design. A clear difference points at a surface or glass that was approximated.
   Report `transmission` in `metrics` too: it is the share of light that gets through at each field point, so a low value at the
   edge means dark corners.
4. Offer the lens analyses. For "where are the aberrations worst", run `spot`, `wavefront`, `field_curvature`,
   `distortion` and `seidel` and name the worst field. Switch to the `3doptix-analysis` skill for more.
5. For a ray trace, add a source with `3doptix_light_source_create`. **Place it at the height of the imported
   lenses** (`global_pose` of the first lens).

If conversion fails outright, report the error, ask whether the file is sequential, and point the
user to the contact page of the 3DOptix website if it still fails.

---

## 4. `.opt` setup file → setup

1. `3doptix_request_file_upload` with `contentType: "application/octet-stream"` and `category: "setup"`.
2. The user uploads the file. Poll `3doptix_get_upload_status` until `"complete"`.
3. `3doptix_setup_create_from_file` with `s3Url`; `setupName` and `unit` are optional.

- `setupName` overrides the name stored in the file; `unit` (`"mm"`/`"inch"`) overrides its units.
- The created setup is not listed publicly, but anyone who has its link can view it (conventions §C7). Snapshot it and
  share the widget as in §3.

---

## 5. STEP / CAD part → mechanical or optical part

1. `3doptix_request_file_upload` with `contentType: "application/step"` and `category: "cad"`.
2. The user uploads the file. Poll `3doptix_get_upload_status` until `"complete"`.
3. `3doptix_cad_upload_and_process` with `s3Url`, `name` and `cadType`; `material` and `resolution` are optional. It takes
   30–120 s.
4. `3doptix_setup_add_optomechanics` with `setupIdentifier` and `componentNumberId`; `label` and `pose` are optional.

- `name`: the uploaded file name without its extension — don't ask.
- `cadType` decides what the part does to light and **cannot be changed later**:
  - `"OPTO_MECHANICS"` (default): housings, brackets, baffles. The body **blocks and absorbs** light.
  - `"OPTICS"`: a lens, prism, window or light guide. Rays refract through it. It needs `material` (e.g.
    `"n-bk7_schott"`); use `resolution: "HIGH"` for curved surfaces.

  Ask if the file name and the request don't make it clear. Changing the type needs a new upload.
- Pass the returned `number_id` as `componentNumberId` to `setup_add_optomechanics`, for both types.
- The pose of the part is the **origin of the STEP file**, not its front face. Read the face positions with
  `3doptix_cad_get` and place it from them.
- An imported optic is a triangle mesh. Prefer a catalog lens or `3doptix_lens_create` when one fits, and don't
  use an imported lens for wavefront-level results.
- Change a finished part with `3doptix_cad_configure`: material, and per face coating, reflection and
  scattering. Take the face paths from `3doptix_cad_get`. For a custom mirror, import as `OPTO_MECHANICS` and set
  `ideal_reflector` on the mirror faces.
- Such a change applies to the part itself, in every setup that uses it. Tell the user first when the part is already
  in use elsewhere (conventions §C1).
- **Leave at least one face of the part at its default setting**, whichever type it is.
- Only STEP/STP files are accepted. Ask the user to export STL, IGES or OBJ models as STEP from their CAD tool.

Call `3doptix_get_tool_guide("cad_upload_and_process")` for full parameters.

---

## 6. Image for a screen or custom-beam source

1. `3doptix_request_file_upload` with `contentType: "image/png"` and `category: "screen_image"`, and the `setupId`.
2. The user uploads the file. Poll `3doptix_get_upload_status` until `"complete"`.
3. `3doptix_light_source_create` or `3doptix_light_source_configure`, with the `s3Url` as
   - `screenTransmittanceUrl` for the intensity image of a `SCREEN_SOURCE`
   - `screenPhaseUrl` for the phase image of a `CUSTOM_BEAM_SOURCE`

- `setupId` is **required** for `screen_image` — it decides where the image is stored.
- The completed status's metadata includes the image width and height; pass them as
  `screenTransmittanceWidth` and `screenTransmittanceHeight`, or `screenPhaseWidth` and `screenPhaseHeight` (they set the pixel grid).
- Source parameters (size, emission model, RGB wavelengths) are in `../3doptix-workflow/references/source-and-optical-calculations.md` §3.

---

## 7. Ray files

The user creates the ray-file source in the 3DOptix web app. Don't start an upload for it here. Afterwards
continue the work on that setup.

---

## 8. Starter templates

1. `3doptix_setup_list_starter_templates` → IDs, names, descriptions. Show them as a short list.
2. `3doptix_setup_create_from_template(templateId)` → new setup `id`, `name` and a widget URL.

Offer templates whenever the user wants to try the platform, has a loose spec, or asks what is
possible. After creating one, describe what it contains (snapshot as in §3) and suggest a first
experiment. `3doptix_get_tool_guide("setup_create_from_template")` has details.

---

## 9. A published prescription (paper, patent, drawing)

1. Write the prescription as a table: surface, radius, thickness, glass, diameter, conic. Mark anything read from a
   drawing or assumed. Show it to the user before creating parts.
2. Find each glass with `3doptix_material_search_by_name`. State any substitute.
3. Create single lenses with `3doptix_lens_create` and cemented groups with `3doptix_multiplet_create`. Read the sign
   rule in `../3doptix-workflow/references/custom-catalog-components.md` first: papers and patents use the same one, with a positive
   radius when the centre of curvature is on the image side.
4. Place each element by its front vertex, from the running sum of the thicknesses.
5. Define an imaging system (`../3doptix-workflow/references/optimization-workflow.md`) and compare focal length, F-number and track with the
   published values.
