// Expressive Code defaults. Code frames are Expressive Code's own markup, out of
// base.css's reach, so the same tokens are fed in through one plain theme whose
// token colours are `--ocx-color-code-*` variables: they switch per scheme, so no
// second theme and no dark-mode switch. Editor `colors` stay unset (hex only).

import { dedent } from './ec-dedent.mjs';
import elvish from './elvish.tmLanguage.mjs';

// No fontStyle anywhere: the design has no italics, comments included (owner decision 2026-09-28).
/** @type {(scope: string[], token: string) => { scope: string[], settings: { foreground: string } }} */
const rule = (scope, token) => ({
  scope,
  settings: { foreground: `var(--ocx-color-code-${token})` },
});

// Shiki's PowerShell grammar leaves `-Param` unscoped (a `-` operator plus plain text) and
// bare commands and aliases (`irm … | iex`) as plain text. This injection scopes both, so
// parameters take the flag colour as in sh and commands the command colour.
// ponytail: regex heuristics, not a parser; a word at line start or after `|` is a command.
const PWSH_KEYWORDS =
  'if|elseif|else|foreach|for|while|do|until|switch|function|filter|param|return|try|catch|finally|throw|trap|break|continue|exit|begin|process|end|class|enum|using|in|data|dynamicparam';
const PWSH_OPERATORS =
  '[ci]?(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|replace|split|join|is|isnot|as)|and|or|not|xor|band|bor|bxor|bnot|shl|shr|f';
const pwshCommands = {
  name: 'ocx-pwsh-commands',
  scopeName: 'ocx.injection.powershell',
  injectTo: ['source.powershell'],
  injectionSelector: 'L:source.powershell -string -comment',
  patterns: [
    {
      match: `(?i)(?<![\\w$.)\\]-])-{1,2}(?!(?:${PWSH_OPERATORS})\\b)[a-z][\\w]*`,
      name: 'constant.other.option.powershell',
    },
    {
      match: `(?i)(?<=^|\\|)\\s*(?!(?:${PWSH_KEYWORDS})\\b)([a-z][\\w.-]*)(?=\\s|$)`,
      captures: { 1: { name: 'support.function.powershell' } },
    },
  ],
};

// Shiki's Groovy grammar scopes a call only as `a.b(` at expression level, so a block name (`plugins {`)
// and a call inside arguments stay plain, and a class name takes `storage.type`, the keyword colour.
// This injection scopes a name before `(` or `{` as a function and a capitalised word as a type.
// A name after a type is a declaration the grammar scopes itself; taking it over would leave its rule open.
// ponytail: two regex rules, not a parser; a declaration style they miss is a grammar change.
const GROOVY_STATEMENTS =
  'if|else|for|while|do|switch|case|catch|try|finally|return|new|throw|assert|synchronized|super|this|default';
const groovyCalls = {
  name: 'ocx-groovy-calls',
  scopeName: 'ocx.injection.groovy',
  injectTo: ['source.groovy'],
  injectionSelector: 'L:source.groovy -string -comment',
  patterns: [
    {
      match: `(?<![\\w$@])(?<![\\w>\\]]\\s)(?!(?:${GROOVY_STATEMENTS})\\b)[a-z_$][\\w$]*(?=\\s*[({])`,
      name: 'entity.name.function.groovy',
    },
    // A capitalised word with a lower-case letter is a type; ALL_CAPS constants and `a.b.Type` paths are not.
    { match: '(?<![\\w$@.])[A-Z][\\w$]*[a-z][\\w$]*', name: 'entity.name.type.class.groovy' },
  ],
};

// fish, PowerShell and Elvish leave most of a command line unscoped, so a URL or path read as plain text
// (PowerShell: as `/` operators). A bare word no grammar rule claims is an argument, a string as in sh.
// `R:`: a grammar rule matching at the same position wins, so keywords, builtins and variables keep theirs.
// ponytail: a bare word after whitespace is an argument; a real lexer per shell if a case needs it.
const ARGUMENT = `(?<=\\s)(?!=)[^\\s|;&(){}\\[\\]<>'"\`$#,]+`;
/** @param {string} lang */
const bareArguments = (lang) => ({
  name: `ocx-${lang}-arguments`,
  scopeName: `ocx.injection.${lang}.arguments`,
  injectTo: [`source.${lang}`],
  injectionSelector: `R:source.${lang} -string -comment`,
  patterns: [{ match: ARGUMENT, name: `string.unquoted.argument.${lang}` }],
});
// The vendored Elvish grammar scopes builtins only, so an external command (`elvish`, `e:curl`) and its flags
// have no scope. A command is the first word of a line, pipeline stage, `(` or `{`; one space at most, since a
// lookbehind is fixed-width.
const elvishCommands = {
  ...bareArguments('elvish'),
  patterns: [
    { match: '(?<=^|[|;({]|[|;({]\\s)[\\w:.~/-]+', name: 'entity.name.command.elvish' },
    { match: '(?<=\\s)--?[\\w-]+', name: 'constant.other.option.elvish' },
    { match: ARGUMENT, name: 'string.unquoted.argument.elvish' },
  ],
};

/** @type {import('@astrojs/starlight/expressive-code').StarlightExpressiveCodeOptions} */
export const EXPRESSIVE_CODE = {
  plugins: [dedent()],
  // Adds grammars on top of Shiki's full bundle (never a subset): Elvish has none upstream.
  // Starlark (Bazel BUILD and .bzl files) is a Python dialect with no grammar in Shiki: Python's highlights it.
  shiki: {
    langs: [
      { ...elvish, name: 'elvish', aliases: ['elv'] },
      pwshCommands,
      groovyCalls,
      elvishCommands,
      bareArguments('fish'),
      bareArguments('powershell'),
    ],
    langAlias: { starlark: 'python', bzl: 'python', bazel: 'python' },
  },
  themes: [
    {
      name: 'ocx',
      type: 'dark',
      // Most specific scope wins, so punctuation and plain operators are muted except
      // where they belong to a string, variable or comment. Hues: keywords, flags and
      // literals (true/null) purple, commands and functions blue, strings green,
      // numbers amber, variables and data keys the accent (tokens.css › Code).
      tokenColors: [
        rule(['source', 'text'], 'fg'),
        rule(['punctuation', 'meta.brace', 'keyword.operator'], 'punctuation'),
        rule(['comment', 'punctuation.definition.comment'], 'comment'),
        rule(
          [
            'keyword',
            'storage',
            'constant.language',
            'constant.other.option',
            'source.option.fish',
            'meta.command.nushell variable.parameter.nushell',
            'keyword.operator.comparison',
            'keyword.operator.logical',
            'keyword.operator.word',
            'keyword.operator.new',
            'keyword.operator.expression',
          ],
          'keyword',
        ),
        rule(['string', 'markup.inline.raw', 'punctuation.definition.string'], 'string'),
        rule(['constant.numeric', 'constant.character'], 'number'),
        rule(
          [
            'entity.name.function',
            'entity.name.command',
            'support.function',
            'meta.function-call.generic',
            // Nushell: an external command, and builtins such as `http get`.
            'entity.name.type.external.nushell',
            'keyword.other.builtin.nushell',
          ],
          'function',
        ),
        rule(
          [
            'variable',
            'support.variable',
            'support.constant.variable',
            'punctuation.definition.variable',
            'entity.name',
            'support.type',
            'meta.object-literal.key',
            'support.type.property-name',
            'punctuation.support.type.property-name',
            'entity.name.tag.yaml',
          ],
          'variable',
        ),
        rule(['markup.deleted', 'invalid'], 'deleted'),
      ],
    },
  ],
  styleOverrides: {
    // Sizes are absolute tokens so nothing compounds below 12px (Lighthouse legible-font). Here, not in
    // starlight.css, so EC's own sheet carries them to every page that renders a fence, story pages too.
    borderRadius: 'calc(var(--ocx-radius-lg) - var(--ocx-border-width))',
    borderWidth: '1px',
    borderColor: 'var(--ocx-color-border)',
    codeBackground: 'var(--ocx-color-code-bg)',
    codeForeground: 'var(--ocx-color-code-fg)',
    codeFontFamily: 'var(--ocx-font-mono)',
    codeFontSize: 'var(--ocx-text-base)',
    codeLineHeight: '1.75',
    codePaddingBlock: 'var(--ocx-space-5)',
    codePaddingInline: 'var(--ocx-space-5)',
    uiFontFamily: 'var(--ocx-font-mono)',
    uiFontSize: 'var(--ocx-text-sm)',
    focusBorder: 'var(--ocx-color-focus)',
    frames: {
      shadowColor: 'transparent',
      editorTabBarBackground: 'var(--ocx-color-surface-subtle)',
      editorActiveTabBackground: 'var(--ocx-color-code-bg)',
      editorActiveTabIndicatorTopColor: 'var(--ocx-color-focus)',
      terminalTitlebarBackground: 'var(--ocx-color-surface-subtle)',
      terminalTitlebarBorderBottomColor: 'var(--ocx-color-border)',
      terminalTitlebarDotsOpacity: '0',
      terminalBackground: 'var(--ocx-color-code-bg)',
      inlineButtonBorder: 'var(--ocx-color-border)',
    },
  },
};
