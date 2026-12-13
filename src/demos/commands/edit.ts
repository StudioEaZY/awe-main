import { CommandDef, CommandContext } from '../../toolkit/CommandRegistry';
import { globalActionTargetRegistry, globalTransactionHistoryStore } from '../shared-kit';

/**
 * Demo Edit & Document Canvas Commands
 * Undo, redo, cut, copy, paste, delete, duplicate, select-all.
 */
export const DEMO_EDIT_COMMANDS: CommandDef[] = [
  {
    id: 'demo.edit.undo',
    aliases: ['cmd:undo'],
    name: 'Undo',
    information: 'Revert the last action across the active document',
    shortcut: 'Ctrl+Z',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'reset',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      (globalTransactionHistoryStore.canUndo() ||
        Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canUndo?.())),
    handler: (ctx: CommandContext) => {
      if (globalTransactionHistoryStore.canUndo()) {
        globalTransactionHistoryStore.undo();
      } else {
        globalActionTargetRegistry.get(ctx.focusedPanelId)?.undo?.();
      }
    },
  },
  {
    id: 'demo.edit.redo',
    aliases: ['cmd:redo'],
    name: 'Redo',
    information: 'Redo the previously reverted action across the active document',
    shortcut: 'Ctrl+Y',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'reset',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      (globalTransactionHistoryStore.canRedo() ||
        Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canRedo?.())),
    handler: (ctx: CommandContext) => {
      if (globalTransactionHistoryStore.canRedo()) {
        globalTransactionHistoryStore.redo();
      } else {
        globalActionTargetRegistry.get(ctx.focusedPanelId)?.redo?.();
      }
    },
  },
  {
    id: 'demo.edit.cut',
    aliases: ['cmd:cut'],
    name: 'Cut',
    information: 'Cut selected items to clipboard',
    shortcut: 'Ctrl+X',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'crop',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canCut?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canCut ? target.canCut() : Boolean(target.cut))) {
        target.cut?.();
      }
    },
  },
  {
    id: 'demo.edit.copy',
    aliases: ['cmd:copy'],
    name: 'Copy',
    information: 'Copy selected items to clipboard',
    shortcut: 'Ctrl+C',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'copy',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canCopy?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canCopy ? target.canCopy() : Boolean(target.copy))) {
        target.copy?.();
      }
    },
  },
  {
    id: 'demo.edit.paste',
    aliases: ['cmd:paste'],
    name: 'Paste',
    information: 'Paste items from clipboard into active layer',
    shortcut: 'Ctrl+V',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'plus',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canPaste?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canPaste ? target.canPaste() : Boolean(target.paste))) {
        target.paste?.();
      }
    },
  },
  {
    id: 'demo.edit.delete',
    aliases: ['cmd:delete', 'demo.edit.del'],
    name: 'Delete',
    information: 'Delete selected elements from document',
    shortcut: 'Del',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'trash',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canDelete?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canDelete ? target.canDelete() : Boolean(target.delete))) {
        target.delete?.();
      }
    },
  },
  {
    id: 'demo.edit.duplicate',
    aliases: ['cmd:duplicate'],
    name: 'Duplicate',
    information: 'Duplicate selected elements',
    shortcut: 'Ctrl+D',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'copy',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canDuplicate?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canDuplicate ? target.canDuplicate() : Boolean(target.duplicate))) {
        target.duplicate?.();
      }
    },
  },
  {
    id: 'demo.edit.select-all',
    aliases: ['cmd:select-all'],
    name: 'Select All',
    information: 'Select all elements in the active context',
    shortcut: 'Ctrl+A',
    plugin: 'Demo Edit',
    section: 'Edit',
    type: 'Command',
    icon: 'cursor',
    canExecute: (ctx: CommandContext) =>
      !ctx.isTextInputFocused &&
      Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canSelectAll?.()),
    handler: (ctx: CommandContext) => {
      const target = globalActionTargetRegistry.get(ctx.focusedPanelId);
      if (target && (target.canSelectAll ? target.canSelectAll() : Boolean(target.selectAll))) {
        target.selectAll?.();
      }
    },
  },
];
