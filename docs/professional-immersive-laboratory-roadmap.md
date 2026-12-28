# Professional Immersive Laboratory — Architecture Roadmap

Status: architecture decision record (documentation only)
Target branch: `main`
Constraint: use free/open-source software and local development first. No paid AI agents, subscriptions, hosted simulation services, production deployment, or database changes are part of this phase.

## Product direction

Modern Chemistry Virtual Lab is intended to become a professional research and industrial simulation workspace, not a school-only collection of guided demos.

The target experience is a photorealistic first-person laboratory in which an authenticated user can navigate with mouse and keyboard, approach workstations, inspect and manipulate equipment, configure a procedure, run a scientifically bounded simulation, and review reproducible results.

A rendered room is not itself a scientific simulation. The product must keep these layers separate:

1. **Visual environment** — realistic architecture, lighting, materials, glassware, instruments, labels, and workstation layout.
2. **Interaction and physics** — first-person navigation, collision, picking, dragging, placement, instrument controls, and task state.
3. **Scientific models** — validated equations, numerical methods, assumptions, units, limits, and uncertainty.
4. **Experiment workflow** — protocol, materials, parameters, safety review, run history, observations, report, and review/publication.
5. **Identity and governance** — existing Supabase authentication, role permissions, RLS, private research workspaces, and approved public catalog publication.

## Current repository baseline

The existing `/laboratory` route uses a custom WebGL scene in `app/laboratory/lab-3d-scene.jsx`. The current scene is assembled from simple cube geometry and supports orbit/zoom. It is a useful placeholder, but it is not yet a photorealistic first-person environment and does not provide free movement or physical object manipulation.

The existing `app/student/virtual-lab/titration` workflow contains a bounded strong-acid/strong-base titration model and stores run observations. This is a separate scientific workflow and should remain the source of truth for that experiment until a 3D front end is connected to it.

Do not describe the current 3D room as a realistic or operational laboratory. Do not replace working authentication, RLS, run persistence, or experiment calculations with visual-only mock behavior.

## Recommended free/open-source toolchain

### Browser 3D runtime: PlayCanvas Engine (preferred evaluation candidate)

- Open-source browser 3D engine under MIT.
- Supports physically based rendering and WebGL/WebGPU-oriented browser experiences.
- Its hosted Editor advertises a free tier with public projects and free hosting; confirm current account limits before depending on hosted services.
- Suitable for evaluating first-person navigation, object picking, workstation interactions, and glTF asset loading.
- Keep the runtime portable so the application can self-host assets and does not depend on PlayCanvas hosting.

Official site: https://playcanvas.com/

### Asset authoring: Blender

- Free and open-source 3D authoring.
- Use for realistic room geometry, benches, fume hoods, storage, glassware, instrument shells, UVs, PBR materials, and lighting.
- Export optimized glTF/GLB assets for browser delivery.
- Use real product dimensions and reference photography where available; do not imply that generic props are accurate instrument replicas.

Official site: https://www.blender.org/

### Molecular structures: Avogadro

- Free and open-source molecular editor and visualization software.
- Use as a specialist authoring/inspection tool for molecular structures, not as the room renderer or experiment engine.
- Investigate supported structure formats and licensing before embedding any component.

Official site: https://avogadro.cc/

### Process engineering: DWSIM

- Free/open-source process simulator.
- Evaluate as an external desktop scientific tool and potential interchange/reference workflow for process engineering.
- Do not claim browser integration or automatic synchronization until an actual interface is implemented and tested.

Official site: https://dwsim.org/

### Chemistry bench interaction references

- ChemCollective Virtual Lab is a useful reference for reagent selection, quantities, and chemistry calculations.
- Atomency is a useful reference for small, self-contained interactive scientific instruments.
- These are references for interaction and model design, not replacements for the first-person photorealistic environment.

References:
- https://chemcollective.org/vlab/vlab.php
- https://atomency.com/simulations

## Architecture decision

Evaluate **PlayCanvas Engine + Blender-authored GLB assets** as the first browser-based 3D path. Keep the 3D scene as a presentation/interaction client; all scientifically meaningful operations must call explicit experiment models/workflows already owned by the application.

Do not introduce a paid hosted dependency. Do not add a large 3D framework dependency until a small proof-of-concept has demonstrated acceptable performance on ordinary desktop browsers.

## Delivery phases

### Phase 0 — Baseline and acceptance criteria
- Preserve the current `/laboratory` route and existing role checks.
- Record current bundle/build/test baseline.
- Define target desktop controls: WASD movement, mouse look, pointer-lock exit, keyboard accessibility fallback, and visible help.
- Define performance target: adaptive quality and a usable experience on mid-range integrated graphics.
- Define accessibility and reduced-motion behavior.

### Phase 1 — First-person environment proof of concept
- Build a single realistic laboratory room with a bench, shelving, fume hood, sink, and instrument zone.
- Use Blender GLB assets and physically based materials.
- Implement first-person navigation, collision, interaction raycasting, object highlighting, and safe object placement.
- Add a small interaction set: select a beaker, place it on a marked bench location, open an instrument panel, and reset the scene.
- Do not connect any real chemical operation yet.
- Compare PlayCanvas against a minimal Three.js/Babylon.js prototype only if the PlayCanvas proof fails acceptance criteria.

### Phase 2 — Scientific interaction bridge
- Connect one 3D interaction to the existing strong-acid/strong-base titration model.
- The 3D beaker/burette controls must call the same validated calculation module used by the existing titration page.
- Show model assumptions, units, limits, and calculated readings.
- Persist runs through the existing authenticated server actions and RLS.
- Verify that 3D and 2D executions produce equivalent results for identical parameters.

### Phase 3 — Professional laboratory workspaces
- Analytical chemistry: titration, pH, UV-Vis, chromatography data workflows.
- Formulation and materials: controlled recipe design, mass balance, and property estimation.
- Industrial/process engineering: flowsheets, unit operations, heat/mass balance and DWSIM-compatible workflows where feasible.
- Research projects: protocol versioning, datasets, repeatability, uncertainty and reports.
- Add advanced modules only when a validated scientific model and test suite exist.

### Phase 4 — Safety, review and publication
- Separate virtual/simulated work from physical laboratory activity.
- Require safety review before any physical procedure is approved.
- Keep private projects and conversations private.
- Publish only eligible completed experiments through the existing central directory workflow.
- Never mark an experiment completed merely because an animation finished.

## Acceptance criteria for calling the 3D laboratory operational

A feature is not complete unless:
- The user can walk through the room in first person, not only orbit a camera.
- The user can select, pick up, move, rotate, and place supported objects with collision/placement constraints.
- Instruments expose working controls rather than decorative screens.
- At least one instrument drives an existing scientific model and displays computed results.
- The run is saved to the authenticated user's history with correct ownership and RLS.
- Automated tests cover the scientific calculation and persistence boundary.
- The feature works without a paid AI or hosted 3D subscription.

## Explicit non-goals for this phase

- No paid AI agents, paid 3D subscriptions, or paid hosted simulation services.
- No production deployment or DNS changes.
- No Supabase schema or production-data changes.
- No claim of validated physical chemistry where only an educational mathematical model exists.
- No replacement of the existing working titration workflow with a visual mockup.
