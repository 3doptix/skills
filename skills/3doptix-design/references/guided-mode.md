# 3DOptix MCP — Guided Mode

Read this after the user has accepted guided mode. It takes a goal without numbers to a built and checked setup
with a handful of choices. It decides what to ask; the design steps and checks in `SKILL.md` still decide how to
build.

---

## 1. How to ask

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

## 2. The goal

*"What do you want to model first?"*

a) **Imaging**: a lens forms an image on a sensor · b) Laser beam: expand, collimate or focus ·
c) Illumination: light a target area · d) Spectrometer: spread wavelengths over a detector ·
e) Interferometer: see fringes · f) Other

For "other", say which goal is closest and why, or continue with the normal flow. For polarization, offer the
matching starter template (§4) instead of questions.

---

## 3. Questions and typical values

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

Run "Imaging systems: from the request to numbers" in `SKILL.md` before the lens question, and open that question
with the result in one line. "Recommend one" means a single lens only when the light is one colour and the colour
check passes, otherwise a doublet. For a very far object ask for the angle of view (10° · **20°** · 30°) instead of
the area, and skip the question about the smallest detail.

Spot and MTF charts are not a picture of the object. When the user wants to see the picture on the sensor, add a
screen source with their image at the object (`../../shared/sources.md` §3) and list that analysis under "Runs".

With all recommended values: |m| = 0.33, f ≈ 50 mm, required spot 33 µm, F-number at most 15 (set by 656 nm), so start
at F/14. A single lens would blur about 37 µm through colour, so the answer is a doublet of f = 50 mm with
`stop: { radius: 1.8 }`. The doublets tried with these values (`edm_32-323`, `thr_ac254-050-a`) pass at all three field
points after one refocus. Check any other lens, and calculate again for other choices.

One stock doublet resolves a detail of 100 µm for nearly every choice in this table, but 50 µm only for a few and 20 µm
for none. With 50 µm, expect to need the turned lens with a front diaphragm (`../../shared/imaging-systems.md` §2,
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
lengths and how to find the pair are in `../../shared/sources.md` §6.

### Illumination

| Question | Choices |
|---|---|
| Source? | **white LED, 1 mm** · one-colour LED, 1 mm · larger area, 5 mm |
| Target area? | 50 × 50 mm · **100 × 100 mm** · 300 × 300 mm |
| Distance to the target? | 100 mm · **300 mm** · 1000 mm |
| What matters most? | **even light** · as much light as possible on the target |

Check against: a bare Lambertian source puts `sin²θ` of its power inside the half-angle θ. No design can put more
light on the target than the source emits. Set up the LED as in `../../shared/sources.md` §1.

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

## 4. Starter template first

Call `3doptix_setup_list_starter_templates` once the goal is known. When a template matches it, offer it before the
questions, but only if its description shows that it fits: *"There is a ready-made setup for this. Start from it, or build one to your numbers?"* If the user takes
it, create it with `3doptix_setup_create_from_template`, describe it in plain words and suggest a first change to
try.

---

## 5. One summary, one approval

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

Then follow Steps 3 to 8 in `SKILL.md`, with all placement checks.

---

## 6. The result

One short card: whether the design meets the pass rule, in one sentence; each number expected, simulated and the
difference; the parts with their catalog numbers; the widget link. For lens analyses show one row per field point with
the value, the limit and pass or fail (an MTF of "at least 0.5" is enough), and render `spot`, `mtf_fft` and `schematic`.
Say that these chart links are public. If the design does not pass, say so first and name the option that would. Explain terms the user may not know in a few
words. Then offer one next step: change one value, compare an alternative (for example single lens and doublet), or
improve it with `3doptix-optimize`.
