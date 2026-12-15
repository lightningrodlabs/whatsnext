/** The icon of a prioritization in the Moss pocket and in search results: three lines that join into one arrow. */
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
  '<rect width="512" height="512" rx="112" fill="#3d8d5e"/>' +
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M96 136 C200 136 200 256 290 256" stroke="#fff" stroke-opacity=".6" stroke-width="30"/>' +
  '<path d="M96 376 C200 376 200 256 290 256" stroke="#fff" stroke-opacity=".6" stroke-width="30"/>' +
  '<path d="M96 256 H290" stroke="#fff" stroke-opacity=".9" stroke-width="30"/>' +
  '<path d="M290 256 H410" stroke="#ff8a5c" stroke-width="40"/>' +
  '<path d="M360 196 L424 256 L360 316" stroke="#ff8a5c" stroke-width="40"/>' +
  '</g></svg>';

export const ROUND_ICON = `data:image/svg+xml;utf8,${encodeURIComponent(SVG)}`;
