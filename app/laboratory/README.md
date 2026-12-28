# Immersive virtual laboratory

The authenticated laboratory workspace is available at `/laboratory` for non-global-admin and non-sales-manager roles. It provides an interactive WebGL 3D laboratory scene with perspective camera, drag-to-orbit and zoom controls, selectable educational stations, and a role-aware guide endpoint backed by the local Ollama service.

The guide is a bounded educational assistant. It cannot execute experiments, change records, place orders, or perform external actions. It requires the Next.js server and Ollama to run on the same machine (loopback only). No database migration or production data change is part of this feature.


Each visit can create or resume a private user-owned session in `public.virtual_lab_sessions`. Row-level security is enabled and forced; authenticated users can only read and update their own sessions. Session creation is limited to eligible roles (all except global admin and sales manager). Session history stores navigation/session metadata only; it does not claim that a physical experiment was performed.
