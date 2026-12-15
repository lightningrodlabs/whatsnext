import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * Shoelace buttons are focusable, keyboard-operable custom elements, but the
 * Svelte compiler cannot know that and flags every click handler on them.
 * Drop those two warnings for `sl-*` elements only.
 */
const SHOELACE_A11Y = ['a11y_click_events_have_key_events', 'a11y_no_static_element_interactions'];

export default {
  preprocess: vitePreprocess(),
  compilerOptions: {
    warningFilter: (w) => !(SHOELACE_A11Y.includes(w.code) && w.message.includes('`<sl-')),
  },
};
