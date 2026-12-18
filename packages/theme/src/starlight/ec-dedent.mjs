// Expressive Code plugin: removes the leading whitespace every line of a code block shares, so
// a snippet cut from inside a function or a class shows at its own depth. The line texts change
// and nothing else: line numbers, `{1-3}` ranges and `ins`/`del` line ranges keep their meaning.
// A `diff` block is left alone: the text-markers plugin already removes its own shared indent.
// Plugins run in order and the built-in ones first; the frames plugin only deletes a title
// comment line, so the common indent of the lines that remain is what gets measured.

/** @param {string} a @param {string} b */
const commonPrefix = (a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(0, i);
};

/**
 * The longest literal run of spaces and tabs that starts every non-blank line. A literal run,
 * not a column count, so a line indented with a tab and one with spaces share nothing.
 * @param {readonly string[]} texts
 * @returns {string}
 */
export function commonIndent(texts) {
  /** @type {string | undefined} */
  let prefix;
  for (const text of texts) {
    if (!text.trim()) continue;
    const own = /^[ \t]*/.exec(text)?.[0] ?? '';
    prefix = prefix === undefined ? own : commonPrefix(prefix, own);
    if (!prefix) return '';
  }
  return prefix ?? '';
}

/** @returns {import('@astrojs/starlight/expressive-code').ExpressiveCodePlugin} */
export function dedent() {
  return {
    name: 'ocx-dedent',
    hooks: {
      preprocessCode: ({ codeBlock }) => {
        if (codeBlock.language === 'diff' || codeBlock.props.useDiffSyntax) return;
        const lines = codeBlock.getLines();
        const indent = commonIndent(lines.map((line) => line.text));
        if (!indent) return;
        for (const line of lines) {
          // A blank line may be shorter than the indent: remove at most what it has.
          const cut = commonPrefix(line.text, indent).length;
          if (cut) line.editText(0, cut, '');
        }
      },
    },
  };
}
