# Immersive virtual laboratory

The authenticated laboratory workspace is available at `/laboratory` for eligible non-global-admin and non-sales-manager roles. It now includes a browser-based first-person 3D laboratory proof of concept built with the open-source Three.js engine.

## First-person prototype

- Mouse-look through browser Pointer Lock and WASD movement.
- Walkable laboratory room with bounded movement and basic workstation collision.
- Physically based materials, glass-like beakers and reagent bottles, analytical instrument props, fume hood, storage, sink, tiled floor, lighting and shadows.
- Aim at a supported object and press `E` (or click while pointer lock is active) to pick up a beaker/reagent bottle; press `E` again to place it in front of the user.
- Aim at a workstation prop to select the corresponding station in the side panel.
- Press `Esc` to release mouse control.

The current room and props are procedurally assembled geometry with PBR materials. This is an interaction and navigation prototype, **not yet a photorealistic asset-complete laboratory**. The next visual quality step is adding optimized, properly licensed GLB models and PBR texture sets for real benches, hoods, glassware and instruments.

## Scientific and safety boundaries

The 3D scene is currently a presentation/interaction layer. Picking up and placing objects does not perform chemistry. It does not change concentrations, execute reactions, or generate experimental results. Those operations must be connected to the existing validated experiment models and authenticated run workflows before the environment is described as an operational scientific simulator.

The existing strong-acid/strong-base titration workflow remains the source of truth for that experiment. No visual-only behavior may replace its calculations, ownership checks, run persistence or RLS.

## Sessions and guide

Each visit can create or resume a private user-owned session in `public.virtual_lab_sessions`. Row-level security is enabled and forced; authenticated users can only read and update their own sessions. Session history stores navigation/session metadata only and does not claim that a physical experiment was performed.

The existing local guide endpoint remains separate from the 3D runtime. It is a bounded assistant and cannot execute experiments, change records, place orders or perform external actions.

## Free/open-source stack

- Three.js `0.188.0` — browser 3D rendering and first-person controls.
- Blender — planned authoring tool for optimized GLB models and PBR materials.
- Avogadro — planned specialist tool for molecular structure authoring/inspection.
- DWSIM — planned reference/desktop process-simulation tool; no automatic browser integration is claimed.

No paid AI agent, hosted 3D subscription, production deployment, database migration or production-data change is part of this prototype.
