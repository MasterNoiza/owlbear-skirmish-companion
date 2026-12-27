# AGENTS.md — Owlbear skirmish companion

## Project intent

Build a lightweight, bespoke Owlbear Rodeo extension for administering tabletop skirmish battles, initially for the user's Trench Crusade sessions. It assists human players; it is not a game engine. The product requirements and roadmap are in [PROJECT.md](PROJECT.md). Use the relevant sections for the current task.

## Development principles

- Prefer a small, maintainable TypeScript frontend using the official Owlbear Rodeo SDK. Choose the simplest suitable tooling; document the choice and actual commands in README.md.
- Use Owlbear's scene, item, selection and permission facilities rather than recreating them. Verify SDK behavior against the installed types and official documentation before relying on it.
- Keep reusable unit/warband data, placed-token data and transient battle state distinct. Namespaced metadata is the shared source of truth for live token and battle state; visual overlays are projections, not independent counters.
- No rules engine, automatic attack resolution, enforced turn order, automated legality checks, AI features, backend, accounts or unnecessary infrastructure. Do not copy game art, rule text, proprietary UI or entire game databases into the distributed application. Support importing user-supplied data instead.
- All interface labels are initially English; communicate with the project owner in German. Keep the interface compact, legible at typical Owlbear panel sizes, and consistent. Use original neutral icons and artwork only where needed.
- Prefer straightforward changes and established project conventions. Do not introduce abstractions or dependencies merely for hypothetical future requirements. Preserve backwards compatibility of stored data where feasible; make incompatible changes explicit and migrate or report them.
- Make reasonable reversible implementation choices. Ask about material UX or architecture conflicts, irreversible migrations, external deployment or handling real credentials rather than silently deciding them.
- Validate the requested behavior with focused tests and a build. Local disposable fixtures may be used freely. Report actual verification results, known limitations and any required manual Owlbear tests. Do not claim live multiplayer verification from mocks.
- Implement only the requested milestone. At completion update the README and any affected project requirements; do not start a later milestone or publish/push unless requested.

## Release storage

For each new version, the owner requests a public GitHub backup. Commit and push the current extension source, build, release ZIP, starter warband JSONs and versioned Armoury JSONs to this repository. Keep the catalogues separate from the application bundle. Update the download links, verify the remote commit and report any failure. Preserve previous releases. Do not include personal scene exports, secrets or local dependencies.
