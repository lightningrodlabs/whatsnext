/**
 * Build-time constants. `__WHATSNEXT_VERSION__` is `ui/package.json`'s version,
 * substituted by Vite's `define` (see vite.config.ts and vitest.config.ts) so
 * the UI can name a version without bundling the manifest.
 */
declare const __WHATSNEXT_VERSION__: string;
