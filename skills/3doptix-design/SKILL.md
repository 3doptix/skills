---
name: 3doptix-design
description: "Design and build a NEW optical system in 3DOptix from a specification or idea, e.g. 'build a 3x beam expander for a 632 nm laser', 'design a fibre collimator', 'make a folded relay with two mirrors', 'set up a simple spectrometer'. Covers feasibility checks, proposing a layout for approval, creating the setup, choosing catalog or custom optics, placing light sources and detectors, and the first ray-trace. Also for beginners who have a goal but no numbers yet: it offers a short guided mode with ready-made choices. Not for changing, debugging or analysing a setup that already exists (use 3doptix-edit-and-troubleshoot or 3doptix-analysis), and not for importing a Zemax/CODE V/.opt file (use 3doptix-import)."
---

# 3DOptix — Design a New Setup

Goal: a **working prototype** of the system the user described — not a final optimised design.
Make clear engineering calls yourself; stop only at the gates below or when a decision is
genuinely the user's.

Paths count from this skill's folder, also in reference files. The `3doptix-workflow` skill of this plugin holds the texts that
all skills share: the conventions (part 2 of its SKILL.md, §C1 to §C12), the placement checks (part 3, §K1 to §K8) and the
reference files. If one of its files doesn't exist, stop before you build, change or run anything. Tell the user
that the plugin is incomplete, and to install the whole plugin.

**Read first:** part 2 of `../3doptix-workflow/SKILL.md` (safety rules, pose = front vertex, axis height y = 100 mm, facing
rule and fold table, ID traps). It applies to every step here.

---

## Session checklist

Show this when the design starts, and mark the current step at each transition:

- [ ] Step 1 — Understand the system
- [ ] Step 2 — Propose optical layout (**approval gate**)
- [ ] Step 3 — Create setup + name + widget link
- [ ] Step 4 — Build each optical element
- [ ] Step 5 — Place light source(s)
- [ ] Step 6 — Place detector(s)
- [ ] Step 7 — Run ray trace (**approval gate**)
- [ ] Step 8 — Present results

## Gates

| Moment | Wait for the user? |
|---|---|
| After the layout proposal (Step 2) | **Yes** |
| At each step transition | **Yes** — one-line preview of the next step, then wait. Not in guided mode |
| Before the simulation (Step 7) | **Yes** — explicit confirmation, unless an approved plan lists this run (conventions §C1) |
| After 2 failed fix attempts | **Yes** — summarise, ask for direction |
| Guided mode (below) | One approval of the summary table covers the build and the runs listed in it |
| After each individual placement | No — run the checks and continue; the widget updates itself |

---

## Guided mode (optional)

Some users know what they want to see but not which numbers to give. Signs: a goal without numbers, "I'm new to
this", "not sure", "help me choose". In that case offer guided mode **once**, in one line, together with your
normal first question:

*"I can guide you with a few multiple-choice questions, each with a typical value already chosen. Want that, or
would you rather describe the system yourself?"*

- **Yes** → follow "Guided mode in detail" at the end of this skill.
- **No, or no reaction to the offer** → continue with Step 1 and don't offer it again.
- A user who gives a clear spec gets the normal flow without the offer.

---

## Step 1 — Understand the system

If the request has enough information, summarise it in 2–3 sentences and continue. Otherwise ask a
short numbered list of only what you need (purpose, wavelength, scale, key spec).

For a beam expander, a collimator, a fibre or any other diverging source, read `../3doptix-workflow/references/source-and-optical-calculations.md` §4–§6 now:
it has the collimation and Gaussian-beam relations and the calculation tools.

Then run the **feasibility checks** before searching for any part. Never resolve a contradiction
silently.

1. **Source size vs. collimation:** divergence θ ≈ source_radius / f_collimator. Flag if it breaks the spec.
2. **Throughput budget:** AR surface ~0.5 % loss, uncoated ~4 %, metal mirror 5–15 %. Flag tight budgets.
3. **Aperture vs. beam:** CA ≥ 1.5× beam diameter at every element.
4. **Wavelength vs. material:** confirm transparency at the design λ; flag missing data rather than assume.
5. **Detector coverage:** detector ≥ 2× expected footprint and ≤ 200 mm per side.
6. **Anything else contradictory:** raise it and resolve it with the user.

### Imaging systems: from the request to numbers

1. **Magnification** from the object area that must be covered:
   `|m| = min(sensor width / object width, sensor height / object height)`.
2. **Focal length** for an object at distance s: `f = s·|m| / (1 + |m|)`, image at `s' = f·s / (s − f)`.
   Very distant object: `f = sensor width / (2·tan(half the angle of view))`, and `|m| = 0`, `s' = f` in the steps
   below. The required spot is then 2 pixels, unless the user names an angle to resolve.
3. **Required spot diameter** on the sensor: smallest object detail × |m|. It must be at least 2 pixels.
4. **Diffraction:** the Airy diameter `2.44·λ·N·(1 + |m|)` must not exceed the required spot. Take the longest
   wavelength in use. This sets the largest F-number N. Start at about 90 % of it with
   a `radius` in `stop` of `f / (2·N)`: with a stock lens the outer field points need a small opening more often than not. Open it
   only when the user needs more light, and check all field points again.
5. **Colour, for a singlet in white light:** blur ≈ `s'² / (f·V) / (2·N·(1 + |m|))`, with V ≈ 64 for N-BK7. If it
   exceeds the required spot, use an achromat.
6. **Check three field points:** centre, 0.7 and corner of the object area, on its diagonal. These formulas describe
   the centre only, so say that before building. The outer points come from the built system, which costs no quota.

If a step fails, tell the user with the numbers before building, and offer options. After building, define the
imaging system and read spot and MTF from it (`../3doptix-workflow/references/optimization-workflow.md`); the wavefront is for information. The
design passes when all three hold at every field point:

- twice the RMS spot radius is within the required spot. Use the value for all wavelengths, `metrics/rms_spot` of
  `3doptix_imaging_system_prescription` (a radius in mm);
- the Airy diameter is within the required spot. With the tool's `fno_working` it is `2.44·λ·fno_working`, because
  that number already contains `(1 + |m|)`;
- the MTF is high enough at the frequency of the detail, `1 / (2 × required spot)`. With the spot in mm this gives
  lp/mm. Aim for 0.3 or more unless the user has a value (how to read it: `../3doptix-workflow/references/optimization-workflow.md` §2).

Say so when a margin is below 10 %.

**Check that the object area fits:** the absolute value of `metrics/magnification` (it is negative for an inverted image)
× object width and height must be within the sensor. A stock lens is rarely exactly f, so it can be off by a percent or
two. If the area doesn't fit, propose an object distance that is larger by about the same percentage, then refocus.
Recalculate the required spot with the real magnification.

**If the outer field points fail:**
1. Refocus with the image distance only (`../3doptix-workflow/references/optimization-workflow.md` §3, "Refocus first"). It balances all field
   points, so check the centre again.
2. If the spot fails and the Airy diameter still has room, close the stop further, up to the largest F-number, and
   refocus once more. Tell the user how thin the remaining margin is.
3. For a field of about 4° or more, turn the lens and add a front diaphragm (`../3doptix-workflow/references/optimization-workflow.md` §2,
   "Sharper corners"). That turns a part and adds one: ask first, unless the approved plan names it.
4. Still failing: the lens type is the limit. Tell the user which points fail and by how much, and offer a coarser
   detail, a smaller area, or a design with several lenses.

## Step 2 — Propose the layout (approval gate)

Present a numbered list of building blocks with one-line descriptions, plus a top-down Z-X
schematic: component identities, approximate positions, beam sequence and fold directions. Follow
the layout convention (source at −Z travelling +Z, first element near z = 0, folds to +X, everything on the
axis at y = 100 mm).

Ask: *"Does this layout look correct? Shall I proceed with placing the components?"*

**Do not call any placement tool** (`setup_create`, `setup_add_optics`, `light_source_create`,
`detector_create`, `parts_configure`…) until the user approves.

## Step 3 — Create the setup and share the widget

1. Name it `[SystemDescription]_YYYY-MM-DD_HH-MM` (e.g. `BeamExpander_5x_550nm_2026-03-25_14-30`).
   Call `3doptix_setup_list` (`limit: 200`, JSON) first; on a clash append `_v2` and tell the user.
2. `3doptix_setup_create`.
3. `3doptix_setup_get_widget_url` once, and share it as a live view to keep open (conventions §C7).

If the user's spec is loose and a starter template fits, offer
`3doptix_setup_list_starter_templates` → `3doptix_setup_create_from_template` as a faster start.

## Step 4 — Build each optical element

Work in optical-path order, one element at a time:

1. **Choose the part.** Search the catalog first (type-specific `3doptix_search_*`; see the
   `3doptix-workflow` skill §3 if available). Prefer catalog parts. If none is close enough, create
   one — **read `../3doptix-workflow/references/custom-catalog-components.md` first**; never eyeball radii. For a first-order layout
   an ideal lens is enough: `3doptix_paraxial_lens_create(diameter, efl)`.
   When a focal-length filter returns nothing, search by subtype or by part number, e.g. `query: "AC254-050"`.
   A catalog focal length holds near its reference wavelength (often 588 nm). For any other wavelength, take the index with
   `3doptix_calculate_refractive_index` and recompute the focal length from the radii. Before you set the distances between lenses, read "BFL and detector position" in
   `../3doptix-workflow/references/custom-catalog-components.md`, and place lenses by back focal length.
2. **Add it** with `3doptix_setup_add_optics(componentNumberId = number_id, pose)`. The pose is the
   **front vertex** — compute axial positions from front/back vertices, not centres.
3. **Check it** with part 3 of `../3doptix-workflow/SKILL.md`: classify (§K1), then the matching checklist,
   the front-face check for any part in a rotated arm (§K3), and the collision check (§K6).
4. State any approximation (what you chose, the target, the key difference) and continue.

Run the duplicate & consistency check (placement checks §K7) after the optics group, or every 5–10
parts on large setups. Don't regenerate the widget URL after each part.

### Before Step 5: what does the user want to see?

| Needed | Do |
|---|---|
| Lens analyses of an imaging lens only (spot, MTF, wavefront, distortion) | Define the imaging system now (`../3doptix-workflow/references/optimization-workflow.md` §2). It creates the image detector itself and needs no light source. Skip Steps 5 to 7 |
| A ray trace only | Steps 5 to 7 |
| Both | Define the imaging system now, then call `3doptix_parts_list` again. In Step 6, use its image detector instead of placing a second one in the same plane |

## Step 5 — Place light source(s)

Choose and configure the source with `../3doptix-workflow/references/source-and-optical-calculations.md` (source types, LEDs and
screens, aiming, collimating diverging sources). `3doptix_parts_list` first — reuse an existing source
with `light_source_configure` rather than duplicating. Ask only for parameters you cannot
reasonably assume.

## Step 6 — Place detector(s)

At the expected focal/image plane, facing the beam, sized ≥ 2× the expected spot and ≤ 200 mm
(placement checks §K4). Detectors never block light, so a monitor can stand anywhere in the path.

## Step 7 — Ray trace (approval gate)

1. Run the **pre-simulation audit** (placement checks §K8). Resolve any discrepancy with the user first.
   Write down the number you expect from the run and the formula behind it (magnification, focus position, beam
   diameter, fringe spacing, line position).
2. Give a one-paragraph summary of the setup and remind the user of the widget URL.
3. Ask: *"Ready to run the ray-tracing simulation?"* — and wait. Skip the question when the approved guided-mode
   table lists this run.
4. `3doptix_simulation_run`, then `3doptix_simulation_analyze` with `raysUrl` and `mapsUrl` from its answer
   (conventions §C12), `setupIdentifier` and `format: "summary"`.

## Step 8 — Present results

Report where the beam goes, the share of rays that reach the detector, significant losses, and the beam size at the
detector. Show expected, simulated and the difference for the numbers you predicted, and explain a difference that
matters. Say which numbers were simulated and which were calculated. Flag design issues and suggest the next
iteration. With lens analyses only, show one row per field point instead: value, limit, pass or fail.

Then hand over to analysis: offer only the analyses that apply (the `3doptix-analysis` skill decides
which, and how to run them; without that skill read `../3doptix-workflow/references/analysis-workflow.md`). **Never run
`3doptix_analysis_run` unless the user chose it or approved it in a plan.**
If the beam misses the detector, or collection is far below what the design predicts, diagnose geometry first
(the `3doptix-edit-and-troubleshoot` skill has the troubleshooting tree) rather than offering analyses.

For an imaging lens, PSF, MTF, wavefront, distortion and lens optimisation come from the imaging-system tools:
`../3doptix-workflow/references/optimization-workflow.md`. If the user wants to keep improving a metric, switch to `3doptix-optimize`.

---

## Scope

Paraxial to moderate-aperture linear optics, including polarisation systems; simple and
semi-complex designs. For fast or wide-angle systems, warn that paraxial estimates may be off by
more than 20 %.

---

# Guided mode in detail

Read this after the user has accepted guided mode. It takes a goal without numbers to a built and checked setup
with a handful of choices. It decides what to ask; the design steps and checks above still decide how to
build.

---

## G1. How to ask

- Multiple choice, always. Every option carries a ready value, and one option is marked as recommended (**bold**
  below). Add "Not sure", which takes the recommended value. Add "Other (type it)" only when the client doesn't
  offer a free answer by itself.
- Use the client's question tool when there is one, otherwise a numbered list the user can answer with "1b, 2a" or
  "ok" for all recommended values. If the tool takes fewer choices than a table has, keep the recommended value and
  its nearest neighbours.
- Ask the goal first, then that goal's questions together. Aim for two rounds. A short third one is fine when an
  answer decides the next question, as with the lens in an imaging setup.
- **Skip everything the user already said**, the goal included. Never ask for names, units, labels or
  other things you can choose.
- When the user wants to stop the questions, take the recommended values for the rest and go to the summary.

---

## G2. The goal

*"What do you want to model first?"*

a) **Imaging**: a lens forms an image on a sensor · b) Laser beam: expand, collimate or focus ·
c) Illumination: light a target area · d) Spectrometer: spread wavelengths over a detector ·
e) Interferometer: see fringes · f) Other

For "other", say which goal is closest and why, or continue with the normal flow. For polarization, offer the
matching starter template (§G4) instead of questions.

---

## G3. Questions and typical values

### Imaging

| Question | Choices |
|---|---|
| How far is the object from the lens? | 100 mm · **200 mm** · 500 mm · very far |
| How large an area must be visible? | 20 × 15 mm · **26 × 20 mm** · 40 × 30 mm |
| Which light? | **white (486, 588, 656 nm)** · one colour: 532 or 633 nm · near infrared: 850 nm |
| Which sensor? | 6.2 × 4.6 mm, 1.55 µm pixels · **8.8 × 6.6 mm, 3.45 µm** · 13.2 × 8.8 mm, 2.4 µm |
| Smallest detail to resolve on the object? | 20 µm · 50 µm · **100 µm** · 200 µm |
| What do you want to see? | **sharpness charts (spot, MTF)** · a picture of the object on the sensor · both |
| Which lens? | single lens (simple, for one colour or coarse detail) · achromatic doublet (white light, sharper) · **recommend one** |

Run "Imaging systems: from the request to numbers" above before the lens question, and open that question
with the result in one line. "Recommend one" means a single lens only when the light is one colour and the colour
check passes, otherwise a doublet. For a very far object ask for the angle of view (10° · **20°** · 30°) instead of
the area, and skip the question about the smallest detail.

Spot and MTF charts are not a picture of the object. When the user wants to see the picture on the sensor, add a
screen source with their image at the object (`../3doptix-workflow/references/source-and-optical-calculations.md` §3) and list that analysis under "Runs".

With all recommended values: |m| = 0.33, f ≈ 50 mm, required spot 33 µm, F-number at most 15 (set by 656 nm), so start
at F/14. A single lens would blur about 37 µm through colour, so the answer is a doublet of f = 50 mm with
`stop: { radius: 1.8 }`. The doublets tried with these values (`edm_32-323`, `thr_ac254-050-a`) pass at all three field
points after one refocus. Check any other lens, and calculate again for other choices.

One stock doublet resolves a detail of 100 µm for nearly every choice in this table, but 50 µm only for a few and 20 µm
for none. With 50 µm, expect to need the turned lens with a front diaphragm (`../3doptix-workflow/references/optimization-workflow.md` §2,
"Sharper corners"), and even that may fail. Say so **before** building, and offer a coarser detail, a smaller area or a
design with several lenses.

### Laser beam

| Question | Choices |
|---|---|
| Wavelength? | 532 nm · **633 nm** · 1064 nm |
| Beam diameter (1/e²)? | **1 mm** · 2 mm · 5 mm |
| What should happen? | **expand 5×** · expand 10× · focus to a spot · collimate a diverging beam |
| Longest allowed length? | **200 mm** · 500 mm · no limit |

Check against: magnification `M = −f₂/f₁`, lens spacing `f₁ + f₂`, output diameter `|M| × input`. M is negative
when the beam has a focus between the lenses. Use a negative first lens unless the user needs that focus. Its focal
lengths and how to find the pair are in `../3doptix-workflow/references/source-and-optical-calculations.md` §6.

### Illumination

| Question | Choices |
|---|---|
| Source? | **white LED, 1 mm** · one-colour LED, 1 mm · larger area, 5 mm |
| Target area? | 50 × 50 mm · **100 × 100 mm** · 300 × 300 mm |
| Distance to the target? | 100 mm · **300 mm** · 1000 mm |
| What matters most? | **even light** · as much light as possible on the target |

Check against: a bare Lambertian source puts `sin²θ` of its power inside the half-angle θ. No design can put more
light on the target than the source emits. Set up the LED as in `../3doptix-workflow/references/source-and-optical-calculations.md` §1.

### Spectrometer

| Question | Choices |
|---|---|
| Wavelength range? | **400–700 nm** · 500–1000 nm · 700–1100 nm |
| Grating? | 300 lines/mm · **600 lines/mm** · 1200 lines/mm |
| Focal length in front of the detector? | 75 mm · **100 mm** · 150 mm |
| Detector width? | 13 mm · **28.7 mm** |

Check against: `m·λ = d·(sin α + sin β)` for the two ends and the middle of the range, and
`dx/dλ = f·m / (d·cos β)`. The whole range must fit on the detector: with the recommended values it covers about
18 mm.

### Interferometer

| Question | Choices |
|---|---|
| Wavelength? | 532 nm · **633 nm** |
| Beam diameter? | 5 mm · **10 mm** |
| Tilt of one mirror? | 0.05 mrad · **0.1 mrad** · 0.2 mrad |

Equal arms, one laser. Check against: fringe spacing `λ / (2·sin θ)` for a mirror tilt θ, about 3.2 mm with the
recommended values. The beam must hold at least three fringes: with a 5 mm beam at 633 nm take 0.2 mrad. Take a
coherent analysis for the fringes.

---

## G4. Starter template first

Call `3doptix_setup_list_starter_templates` once the goal is known. When a template matches it, offer it before the
questions, but only if its description shows that it fits: *"There is a ready-made setup for this. Start from it, or build one to your numbers?"* If the user takes
it, create it with `3doptix_setup_create_from_template`, describe it in plain words and suggest a first change to
try.

---

## G5. One summary, one approval

Show one table before anything is built:

| Row | Content |
|---|---|
| Your choices | each value, marked "you chose" or "typical value" |
| Calculated | the numbers from the check formulas |
| Parts | the catalog parts you plan to use, after a search |
| Runs | every simulation and analysis you plan, and what each one shows. For an imaging lens also "refocus and adjust the stop until the pass rule is met" |
| Pass rule | the number that decides whether the design works |

Ask: *"Shall I build this setup and run the simulations and analyses in the table? The runs use your simulation
quota. You can also change a value first."* Leave out the quota sentence when the table has lens analyses only.

This approval covers the layout, the build and the runs in the table, so don't stop at each design step and don't show
the session checklist. For an imaging lens it also covers changing the stop and applying a refocus. Ask again for a run
that isn't in the table, before deleting something, or when a check fails twice.

**It does not cover a new part, a turned lens or another object distance, unless the table names them.** When the detail
is demanding (a calculated margin below 10 %, or 50 µm and finer), put the fallback in the table from the start: lens
turned, front diaphragm, new object distance.

Then follow Steps 3 to 8 above, with all placement checks.

---

## G6. The result

One short card: whether the design meets the pass rule, in one sentence; each number expected, simulated and the
difference; the parts with their catalog numbers; the widget link. For lens analyses show one row per field point with
the value, the limit and pass or fail (an MTF of "at least 0.5" is enough), and render `spot`, `mtf_fft` and `schematic`.
Say that these chart links are public. If the design does not pass, say so first and name the option that would. Explain terms the user may not know in a few
words. Then offer one next step: change one value, compare an alternative (for example single lens and doublet), or
improve it with `3doptix-optimize`.
