# ⚛️ Atomic System TODOs

## Device-Optimized Primitives Layer

This system acts as a highly optimized, agnostic styling layer with intense behavioral focus based on the running device.

- [ ] **Desktop vs. Mobile Divergence:** Ensure core UI primitives function differently based on input method.
  - *Example: Sliders on desktop use linear vector tracking and scroll-wheel tuning.*
  - *Example: Sliders on mobile use multi-touch dampening, velocity snapping, and thumb-sized touch margins.*
- [ ] **Base Atoms Repository:** Build the initial standardized set of layout atoms devoid of monolithic framework bloat.
- [ ] **Molecule Isolation:** Introduce larger molecule constructs (like specialized pickers or multi-mode panels) only where atomic composition strictly requires pre-packaging for performance or complexity reasons.
