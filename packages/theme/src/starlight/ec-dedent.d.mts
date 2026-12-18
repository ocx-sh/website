/**
 * The longest literal run of spaces and tabs that starts every non-blank line. A literal run,
 * not a column count, so a line indented with a tab and one with spaces share nothing.
 * @param {readonly string[]} texts
 * @returns {string}
 */
export function commonIndent(texts: readonly string[]): string;
/** @returns {import('@astrojs/starlight/expressive-code').ExpressiveCodePlugin} */
export function dedent(): import("@astrojs/starlight/expressive-code").ExpressiveCodePlugin;
