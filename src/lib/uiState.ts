/**
 * Shared UI state that pointer handlers read synchronously.
 * Not React state — plain object, mutated by Toolbar's effects,
 * read by useCanvas's pointer handlers.
 */
export const uiState = {
  wheelOpen: false,
  panelOpen: false,
};