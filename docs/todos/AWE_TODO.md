# 🛠️ AWE Core TODOs

## Future Roadmap: Slot API Sugar over Panel Registry

We could offer the slot approach as a convenience API on top of the registry. The developer writes the slot syntax, and the engine's bootstrap phase auto-registers each slot child's component and auto-generates the layout JSON from the template. 

Under the hood it's still a registry. The developer gets the ergonomics of slots for simple cases, and the full power of the registry for advanced cases.

### Sugar Concept (NOT IMPLEMENTED - FOR REFERENCE ONLY)
```tsx
// This is sugar — the engine reads slot props,
// calls register() internally, and builds the layout JSON.
// The developer never writes register() manually
// but they also get full layout persistence and drag-dock free.
<AdaptiveWorkspace template={template} persist="local">
  <Sidebar   slot="left"  selected={sel} onSelect={setSel} />
  <Canvas    slot="main"  selected={sel} />
  <Inspector slot="right" selected={sel} />
</AdaptiveWorkspace>
```

### The Architectural Limitation (Why we haven't built this)
The problem this hits is the state sharing one — once the user starts moving panels around at runtime and the layout becomes dynamic JSON, the parent-level prop passing breaks down because the parent no longer knows where the panels are. So the sugar only works cleanly for the initial static configuration. The moment you enable full user customization, you need the SignalBus or a store anyway.

That's the honest answer: slots are a better DX at the cost of the exact capabilities that make AWE worth building in the first place. This concept remains strictly a conceptual wrapper and is currently NOT to be implemented in the core.
