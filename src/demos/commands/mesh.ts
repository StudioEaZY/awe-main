import { CommandDef } from '../../toolkit/CommandRegistry';

/**
 * Demo 3D Mesh & Modeling Tools
 */
export const DEMO_MESH_TOOLS: CommandDef[] = [
  {
    id: 'demo.tool.mesh.model',
    name: 'Model Tool',
    information: 'Transform 3D geometric meshes and primitive objects',
    shortcut: 'M',
    restrictTo: 'mesh',
    activeContext: 'mesh',
    plugin: 'Demo Tools',
    section: '3D Mesh',
    type: 'Tool',
    icon: 'cube',
  },
  {
    id: 'demo.tool.mesh.polygon',
    name: 'Polygon Tool',
    information: 'Edit individual 3D mesh polygon faces',
    shortcut: 'P',
    restrictTo: 'mesh',
    activeContext: 'mesh',
    plugin: 'Demo Tools',
    section: '3D Mesh',
    type: 'Tool',
    icon: 'shapes',
  },
  {
    id: 'demo.tool.mesh.extrude',
    name: 'Extrude Tool',
    information: 'Extrude 3D polygon profiles along normal coordinates',
    shortcut: 'D',
    restrictTo: 'mesh',
    activeContext: 'mesh',
    plugin: 'Demo Tools',
    section: '3D Mesh',
    type: 'Tool',
    icon: 'maximize',
  },
];
