# Adaptive Workspace Engine (AWE)

An advanced workspace engine for workstation-grade docking panels, floating windows, resizable structures, and persistent custom user layouts in Web app environments (Tauri, Electron, React).

## Features

- **Everything is a Panel**: 4 panel roles (`app-frame`, `standard`, `window`, `core`).
- **Workstation-grade docking**: Inward docking zones into Core body (`top`, `bottom`, `left`, `right`, `center`).
- **Flexible windowing**: Split pane dividers, floating viewports, tab stacking, and hierarchical nested panels.
- **Architectural tiers**: Baremetal Core (`/src/toolkit/`), Toolkit Extended (`/src/toolkit-extended/`), and Demos/Panels (`/src/demos/`, `/src/panels/`).

## Run Locally

**Prerequisites:** Node.js (v18+)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment (optional):
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Documentation

Full architectural guides, invariants, and developer documentation can be found in [/docs](/docs) and [doc.md](doc.md).
