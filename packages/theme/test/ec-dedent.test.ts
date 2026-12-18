// Expressive Code dedent plugin (ec-dedent.mjs): a block loses the leading whitespace all its
// lines share, so a snippet cut from inside a function reads at its own depth. Rendered through
// Expressive Code with the ec.mjs config; the built-in plugins (frames, text-markers) are on.
import { ExpressiveCode, ExpressiveCodeTheme } from '@astrojs/starlight/expressive-code';
import { describe, expect, it, vi } from 'vitest';
import { commonIndent, dedent } from '../src/starlight/ec-dedent.mjs';
import { EXPRESSIVE_CODE } from '../src/starlight/ec.mjs';

const theme = EXPRESSIVE_CODE.themes?.[0];
const ec = new ExpressiveCode({
  themes: [new ExpressiveCodeTheme(theme as ConstructorParameters<typeof ExpressiveCodeTheme>[0])],
  shiki: EXPRESSIVE_CODE.shiki,
  plugins: EXPRESSIVE_CODE.plugins,
});

type Node = { type: string; value?: string; properties?: { className?: string[] }; children?: Node[] };
const classes = (n: Node): string[] => n.properties?.className ?? [];
const text = (n: Node): string => (n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(text).join(''));
const find = (n: Node, test: (n: Node) => boolean): Node[] => [
  ...(test(n) ? [n] : []),
  ...(n.children ?? []).flatMap((c) => find(c, test)),
];

/** The text and the marker classes of every rendered line. */
const render = async (code: string, language: string, meta = '') => {
  const { renderedGroupAst } = await ec.render({ code, language, meta });
  return find(renderedGroupAst as Node, (n) => classes(n).includes('ec-line')).map((line) => ({
    text: text(find(line, (n) => classes(n).includes('code'))[0]!).replace(/^\n$/, ''),
    marks: classes(line).filter((c) => ['mark', 'ins', 'del'].includes(c)),
  }));
};
const texts = async (code: string, language: string, meta = '') =>
  (await render(code, language, meta)).map((l) => l.text);

describe('ec dedent plugin', () => {
  it('is part of the theme config, so every fence gets it', () => {
    expect(EXPRESSIVE_CODE.plugins?.flat().map((p) => p.name)).toContain('ocx-dedent');
  });

  it('removes the indent of a block cut from inside a function, and keeps the nesting', async () => {
    const code = '        try {\n            run();\n        } catch (Exception e) {\n            log(e);\n        }';
    expect(await texts(code, 'java')).toEqual(['try {', '    run();', '} catch (Exception e) {', '    log(e);', '}']);
  });

  it('leaves a block alone when one line starts at column 0', async () => {
    const code = 'plugins {\n    id("sh.ocx")\n}';
    expect(await texts(code, 'kotlin')).toEqual(['plugins {', '    id("sh.ocx")', '}']);
  });

  // Expressive Code drops leading and trailing empty lines of the input itself.
  it('measures the indent over non-blank lines: a blank first line and blank lines inside do not veto it', async () => {
    const code = '\n    a\n\n    b\n  \n      c';
    expect(await texts(code, 'text')).toEqual(['a', '', 'b', '', '  c']);
  });

  it('removes a shared tab indent', async () => {
    expect(await texts('\t\tone\n\t\t\ttwo\n\t\tthree', 'text')).toEqual(['one', '\ttwo', 'three']);
  });

  it('measures a literal prefix: tabs against spaces share nothing, so the block stays as written', async () => {
    expect(await texts('\tone\n    two', 'text')).toEqual(['\tone', '    two']);
    expect(await texts('\t    one\n\t\ttwo', 'text')).toEqual(['    one', '\ttwo']);
  });

  it('keeps the meaning of a marked line range and an inserted-line range', async () => {
    const code = '    first\n      second\n      third\n    fourth';
    const lines = await render(code, 'text', '{2} ins={3}');
    expect(lines.map((l) => l.text)).toEqual(['first', '  second', '  third', 'fourth']);
    expect(lines.map((l) => l.marks)).toEqual([[], ['mark'], ['ins'], []]);
  });

  it('leaves a diff block to the text-markers plugin: markers and text come out as before', async () => {
    const lines = await render('+    added\n-    removed\n     kept', 'diff');
    expect(lines.map((l) => l.text)).toEqual(['added', 'removed', 'kept']);
    expect(lines.map((l) => l.marks)).toEqual([['ins'], ['del'], []]);
  });

  it('does not touch the lines of a diff block at all', () => {
    const edit = vi.fn();
    const line = { text: '    a', editText: edit };
    const codeBlock = { language: 'diff', props: {}, getLines: () => [line, line] };
    void dedent().hooks?.preprocessCode?.({ codeBlock } as never);
    expect(edit).not.toHaveBeenCalled();
    codeBlock.language = 'java';
    void dedent().hooks?.preprocessCode?.({ codeBlock } as never);
    expect(edit).toHaveBeenCalledWith(0, 4, '');
  });

  it('never removes more than a whitespace-only line has', () => {
    const edits: [string, number, number, string][] = [];
    const line = (t: string) => ({ text: t, editText: (a: number, b: number, c: string) => edits.push([t, a, b, c]) });
    const codeBlock = { language: 'java', props: {}, getLines: () => [line('    a'), line('  '), line('    b')] };
    void dedent().hooks?.preprocessCode?.({ codeBlock } as never);
    expect(edits).toEqual([
      ['    a', 0, 4, ''],
      ['  ', 0, 2, ''],
      ['    b', 0, 4, ''],
    ]);
  });

  it('takes the title comment out first: the frame title does not veto the dedent', async () => {
    const { renderedGroupAst } = await ec.render({ code: '// Run.java\n    a();\n    b();', language: 'java' });
    expect(text(find(renderedGroupAst as Node, (n) => classes(n).includes('title'))[0]!)).toBe('Run.java');
    expect(find(renderedGroupAst as Node, (n) => classes(n).includes('ec-line')).map(text)).toEqual(['a();', 'b();']);
  });
});

describe('commonIndent', () => {
  it.each([
    [['  a', '    b'], '  '],
    [['', '  ', '    a'], '    '],
    [['\ta', '  b'], ''],
    [['a', '  b'], ''],
    [[], ''],
    [['   '], ''],
  ])('%j is %j', (lines, expected) => {
    expect(commonIndent(lines)).toBe(expected);
  });
});
