// Semantic palette shared by Canvas and build-generated CSS custom properties.
// Authority: docs/planning/VISUAL-DESIGN-STANDARD.md.
export const VISUAL_TOKENS = Object.freeze({
  canvas: '#f3f3f0',
  surface: '#ffffff',
  rootSurface: '#e7e7e3',
  ink: '#202020',
  muted: '#595959',
  border: '#73736e',
  connector: '#73736e',
  accent: '#b32624',
  onAccent: '#ffffff',
  accentSurface: '#fff1ee',
  error: '#8f1715',
});

// Dark theme: same roles, reviewed against the same contrast targets (see test/browser-core.test.mjs).
export const DARK_TOKENS = Object.freeze({
  canvas: '#17181b',
  surface: '#23252a',
  rootSurface: '#31343a',
  ink: '#f2f2ef',
  muted: '#b9bab4',
  border: '#8f9299',
  connector: '#8f9299',
  accent: '#ff7a72',
  onAccent: '#1b1010',
  accentSurface: '#3d2422',
  error: '#ff9a94',
});

// Branch colors: one per top-level branch, always shown together with the branch number (badge on the map, "1 ·" in the outline),
// so color is never the only signal. Held to 3:1 against canvas and surface in both themes by a Node test.
export const BRANCH_COLORS = Object.freeze({
  light: Object.freeze(['#2563a8', '#1f7a4d', '#b45f06', '#7b3fa0', '#a8326b', '#0f7a86']),
  dark: Object.freeze(['#6aa8f0', '#5fcf93', '#f0a14d', '#c394ea', '#ee7fb4', '#52c9d6']),
});
