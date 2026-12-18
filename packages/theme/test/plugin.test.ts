// Starlight plugin contract (design §4.1, §4.3, §4.4; C-015…C-020, C-022, C-031).
// Tests run `config:setup` against a fake Starlight context and read the resolved
// config as Starlight would: the consumer's config with every `updateConfig` merged over it.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { AstroIntegration } from 'astro';
import { CORE_RANGE } from '../src/fonts/plex.generated.mjs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { HookParameters, StarlightUserConfig } from '@astrojs/starlight/types';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import nav from '../src/nav.json' with { type: 'json' };
import { mergeTargets } from '../src/registry.mjs';
import type { Nav } from '../src/registry.mjs';
import ocxTheme, { starlightInternal } from '../src/starlight/index.mjs';
import { withoutFragments } from '../src/starlight/sitemap-filter.mjs';

type SetupContext = HookParameters<'config:setup'>;
type AstroConfig = SetupContext['astroConfig'];
type AstroSetup = Parameters<NonNullable<AstroIntegration['hooks']['astro:config:setup']>>[0];
type EcTheme = { tokenColors?: { settings?: { foreground?: string } }[] };
type EcOptions = {
  themes?: EcTheme[];
  plugins?: { name: string }[];
  styleOverrides?: Record<string, unknown> & { frames?: Record<string, unknown> };
};

const OVERRIDES = [
  'Head',
  'Header',
  'Footer',
  'PageTitle',
  'TableOfContents',
  'MobileTableOfContents',
  'ThemeSelect',
  'MobileMenuFooter',
  'MarkdownContent',
  'Search',
  'Sidebar',
  'MobileMenuToggle',
  'PageFrame',
];
const CLAIMS = (nav as Nav).claims.map((c) => c.path);

/** Runs the plugin's `config:setup` hook; returns the resolved config and the context spies. */
async function setup(
  config: Partial<StarlightUserConfig> = {},
  astro: Partial<AstroConfig> = {},
  options?: Parameters<typeof ocxTheme>[0],
) {
  const userConfig = { title: 'Test', ...config } as StarlightUserConfig;
  const astroConfig = {
    base: '/docs/',
    site: undefined,
    trailingSlash: 'always',
    integrations: [],
    publicDir: pathToFileURL(join(tmpdir(), 'ocx-no-public/')),
    srcDir: pathToFileURL(join(tmpdir(), 'ocx-site/src/')),
    ...astro,
  } as AstroConfig;
  const updateConfig = vi.fn<SetupContext['updateConfig']>();
  const addIntegration = vi.fn<SetupContext['addIntegration']>();
  const addRouteMiddleware = vi.fn<SetupContext['addRouteMiddleware']>();
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), fork: vi.fn() };
  const ctx = {
    config: userConfig,
    astroConfig,
    updateConfig,
    addIntegration,
    addRouteMiddleware,
    command: 'build',
    isRestart: false,
    logger,
    useTranslations: vi.fn(),
    absolutePathToLang: vi.fn(() => 'en'),
  } as unknown as SetupContext;
  await ocxTheme(options).hooks['config:setup']?.(ctx);
  const resolved = updateConfig.mock.calls.reduce<StarlightUserConfig>((acc, [u]) => ({ ...acc, ...u }), userConfig);
  return { resolved, updateConfig, addIntegration, addRouteMiddleware, astroConfig, logger };
}

/** Runs every injected integration's `astro:config:setup`; returns the merged Astro config update. */
async function injected(
  addIntegration: Mock<SetupContext['addIntegration']>,
  astroConfig: AstroConfig,
  injectRoute = vi.fn<AstroSetup['injectRoute']>(),
) {
  const update = vi.fn<AstroSetup['updateConfig']>();
  for (const [integration] of addIntegration.mock.calls) {
    const ctx = {
      config: astroConfig,
      updateConfig: update,
      injectRoute,
      command: 'build',
      isRestart: false,
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), fork: vi.fn() },
    } as unknown as AstroSetup;
    await integration.hooks['astro:config:setup']?.(ctx);
  }
  return Object.assign({}, ...update.mock.calls.map(([u]) => u)) as {
    site?: string;
    vite?: {
      plugins?: { resolveId: (id: string) => string | undefined; load: (id: string) => string | undefined }[];
      optimizeDeps?: { include?: string[] };
      build?: { assetsInlineLimit?: (file: string, content: Buffer) => boolean | undefined };
      environments?: {
        client?: {
          build?: { rolldownOptions?: { output?: { codeSplitting?: { groups?: { name: string; test: RegExp }[] } } } };
        };
      };
    };
    fonts?: {
      name: string;
      cssVariable: string;
      provider: { name: string; resolveFont: (options: never) => unknown };
      fallbacks?: string[];
      optimizedFallbacks?: boolean;
      styles?: string[];
      weights?: number[];
    }[];
  };
}

const ecOf = (resolved: StarlightUserConfig) => resolved.expressiveCode as EcOptions;

describe('ocxTheme plugin', () => {
  it('C-015: is a Starlight plugin named @ocx-sh/theme; its only option is breadcrumbs', () => {
    expect(ocxTheme().name).toBe('@ocx-sh/theme');
    expect(ocxTheme({ breadcrumbs: false }).name).toBe('@ocx-sh/theme');
    // @ts-expect-error unknown option
    expect(ocxTheme({ nope: 1 }).name).toBe('@ocx-sh/theme');
  });

  it.each([
    [undefined, { breadcrumbs: {}, foldOutline: true }],
    [{ breadcrumbs: false as const }, { breadcrumbs: false, foldOutline: true }],
    [{ breadcrumbs: { root: false as const } }, { breadcrumbs: { root: false }, foldOutline: true }],
    [
      { breadcrumbs: { root: { label: 'home', href: '/x/' } } },
      { breadcrumbs: { root: { label: 'home', href: '/x/' } }, foldOutline: true },
    ],
    [{ foldOutline: false }, { breadcrumbs: {}, foldOutline: false }],
  ])('C-025: options %j reach the runtime as %j (virtual:ocx-theme/options)', async (options, runtime) => {
    const { addIntegration, astroConfig } = await setup({}, {}, options);
    const plugin = (await injected(addIntegration, astroConfig)).vite?.plugins?.[0];
    const id = plugin?.resolveId('virtual:ocx-theme/options');
    expect(id).toBe('\0virtual:ocx-theme/options');
    expect(plugin?.resolveId('other')).toBeUndefined();
    expect(plugin?.load(id ?? '')).toBe(`export default ${JSON.stringify(runtime)};`);
  });

  /** A Sätteri processor as Astro creates it, with Starlight's plugins already added. */
  const satteri = () => ({
    name: 'satteri',
    options: {
      features: {} as Record<string, unknown>,
      mdastPlugins: [{ name: 'starlight-asides' }] as { name: string }[],
      hastPlugins: [{ name: 'starlight-heading-ids' }] as {
        name: string;
        ecKey?: string;
        version?: string;
        glossaryKey?: string;
      }[],
    },
  });
  const run = async (config: Partial<StarlightUserConfig> = {}, options?: Parameters<typeof ocxTheme>[0]) => {
    const { addIntegration, astroConfig, logger } = await setup(config, {}, options);
    const processor = satteri();
    await injected(addIntegration, { ...astroConfig, markdown: { processor } } as unknown as AstroConfig);
    return { ...processor.options, logger };
  };

  it("Astro's content cache key carries the Expressive Code config: it changes with it, and only with it", async () => {
    const key = async (config: Partial<StarlightUserConfig>) => {
      const { hastPlugins } = await run(config);
      expect(hastPlugins.map((p) => p.name)).toEqual([
        '@ocx-sh/theme/heading-ids',
        'starlight-heading-ids',
        '@ocx-sh/theme/task-labels',
        '@ocx-sh/theme/cache-key',
      ]);
      return hastPlugins.at(-1)?.ecKey;
    };
    const base = await key({});
    expect(base).toMatch(/^[0-9a-f]{16}$/);
    expect(await key({})).toBe(base);
    expect(await key({ expressiveCode: { styleOverrides: { codeFontSize: '1rem' } } })).not.toBe(base);
  });

  it('the content cache key carries the theme version, so an upgrade re-renders cached Markdown', async () => {
    expect((await run()).hastPlugins.at(-1)?.version).toBe(pkg.version);
  });

  it('the glossary option: its data keys the content cache, serves glossary.json, and a bad row fails the build', async () => {
    const row = (definition: string) => ({
      id: 'alpha',
      term: 'Alpha',
      variants: ['alpha'],
      definition,
      learnMore: 'guide/',
      category: 'core',
    });
    const glossary = (definition: string) => ({ glossary: { terms: [row(definition)], page: 'glossary/' } });
    const key = async (definition: string) => (await run({}, glossary(definition))).hastPlugins.at(-1)?.glossaryKey;
    const base = await key('First.');
    expect(base).toMatch(/^[0-9a-f]{16}$/);
    expect(await key('First.')).toBe(base);
    expect(await key('Second.')).not.toBe(base);
    expect((await run()).hastPlugins.at(-1)?.glossaryKey).toBeUndefined();
    expect((await run({}, glossary('First.'))).mdastPlugins.map((p) => p.name)).toContain('@ocx-sh/theme/glossary');

    const { addIntegration, astroConfig } = await setup({}, {}, glossary('First.'));
    const injectRoute = vi.fn<AstroSetup['injectRoute']>();
    const { vite } = await injected(addIntegration, astroConfig, injectRoute);
    expect(injectRoute.mock.calls.map(([r]) => r.pattern)).toContain('/glossary.json');
    const virtual = vite?.plugins?.find((p) => p.resolveId('virtual:ocx-theme/glossary'));
    const id = virtual?.resolveId('virtual:ocx-theme/glossary') ?? '';
    expect(virtual?.load(id)).toBe('export default {"alpha":["Alpha","First."]};');

    await expect(
      setup({}, {}, { glossary: { terms: [{ ...row('x'), id: 'Bad Id' }], page: 'glossary/' } }),
    ).rejects.toThrow(/glossary/);
  });

  it("the Markdown widgets join Sätteri around Starlight's asides, which render the directives they make", async () => {
    const { mdastPlugins, features } = await run();
    expect(mdastPlugins.map((p) => p.name)).toEqual([
      '@ocx-sh/theme/includes',
      '@ocx-sh/theme/widgets',
      'starlight-asides',
      '@ocx-sh/theme/md-links',
      '@ocx-sh/theme/math',
    ]);
    expect(features).toEqual({ headingAttributes: true, smartPunctuation: { dashes: false } });
  });

  it('math: true turns on $ parsing; a consumer feature setting wins', async () => {
    expect((await run({}, { math: true })).features).toEqual({
      headingAttributes: true,
      math: true,
      smartPunctuation: { dashes: false },
    });
    const { addIntegration, astroConfig } = await setup({}, {}, { math: true });
    const processor = satteri();
    const own = { headingAttributes: false, math: false, smartPunctuation: true };
    processor.options.features = { ...own };
    await injected(addIntegration, { ...astroConfig, markdown: { processor } } as unknown as AstroConfig);
    expect(processor.options.features).toEqual(own);
  });

  it('markdown.smartypants: false keeps punctuation untouched; the theme only stops dashes', async () => {
    const { addIntegration, astroConfig } = await setup();
    const processor = satteri();
    const markdown = { processor, smartypants: false };
    await injected(addIntegration, { ...astroConfig, markdown } as unknown as AstroConfig);
    expect(processor.options.features).toEqual({ headingAttributes: true });
  });

  it('a processor other than Sätteri gets no plugins and a warning naming it', async () => {
    const { addIntegration, astroConfig, logger } = await setup();
    const processor = { name: 'unified', options: { remarkPlugins: [] } };
    await injected(addIntegration, { ...astroConfig, markdown: { processor } } as unknown as AstroConfig);
    expect(processor.options).toEqual({ remarkPlugins: [] });
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.warn.mock.calls[0]?.[0]).toMatch(/"unified", not Sätteri/);
  });

  it('C-016: a base that is not a claim path throws, naming the base and every claim', async () => {
    const err = await setup({}, { base: '/nope/' }).then(
      () => undefined,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).toContain('/nope/');
    for (const path of CLAIMS) expect(err?.message).toContain(path);
  });

  it('C-016: a claim base without its trailing slash is accepted', async () => {
    await expect(setup({}, { base: '/docs' })).resolves.toBeDefined();
  });

  it('C-017: a foreign site throws, naming it and https://ocx.sh', async () => {
    await expect(setup({}, { site: 'https://example.com' })).rejects.toThrow(
      /https:\/\/example\.com[\s\S]*https:\/\/ocx\.sh|https:\/\/ocx\.sh[\s\S]*https:\/\/example\.com/,
    );
  });

  it('C-017: site https://ocx.sh (with or without trailing slash) is accepted', async () => {
    await expect(setup({}, { site: 'https://ocx.sh' })).resolves.toBeDefined();
    await expect(setup({}, { site: 'https://ocx.sh/' })).resolves.toBeDefined();
  });

  it("C-017: trailingSlash other than 'always' throws", async () => {
    await expect(setup({}, { trailingSlash: 'ignore' })).rejects.toThrow(/trailingSlash[\s\S]*always/);
  });

  it('only stylesheets under 750 B gzip inline (HTML_GZ_MAX), bigger sheets and the shared bundle link; non-CSS assets keep defaults; a consumer limit wins', async () => {
    const { addIntegration, astroConfig } = await setup();
    const limit = (await injected(addIntegration, astroConfig)).vite?.build?.assetsInlineLimit;
    // Random bytes do not compress, so gzip size ~ raw size; zeros would all inline.
    expect(limit?.('/a/Sidebar.css', randomBytes(600))).toBe(true);
    expect(limit?.('/a/badges.css', Buffer.alloc(3 * 1024))).toBe(true);
    expect(limit?.('/a/Select.css', randomBytes(6 * 1024))).toBe(false);
    expect(limit?.('/a/common.css', randomBytes(116 * 1024))).toBe(false);
    expect(limit?.('/a/logo.png', Buffer.alloc(100))).toBeUndefined();
    // A small rest font must never be base64-inlined into the render-blocking sheet.
    expect(limit?.('/a/plex-sans-400-rest.woff2', Buffer.alloc(100))).toBe(false);
    const own = { ...astroConfig, vite: { build: { assetsInlineLimit: 0 } } } as AstroConfig;
    expect((await injected(addIntegration, own)).vite?.build).toBeUndefined();
  });

  it('every-page chunk: the trigger layer, the preload helper and the outline elements share one client chunk; a consumer split wins', async () => {
    const { addIntegration, astroConfig } = await setup();
    const split = (await injected(addIntegration, astroConfig)).vite?.environments?.client?.build?.rolldownOptions
      ?.output?.codeSplitting;
    const [group, lib, dom] = split?.groups ?? [];
    expect(group?.name).toBe('zag');
    // The Zag foundation is two chunks, not a dozen tiny ones (each a name in every preload list): `zag-lib` is what the
    // Toc machine that runs at page load needs, `zag-dom` the rest of dom-query, fetched with the first machine that wants it.
    expect([lib?.name, dom?.name]).toEqual(['zag-lib', 'zag-dom']);
    const dq = (file: string) =>
      `/w/node_modules/.pnpm/@zag-js+dom-query@1.44.0/node_modules/@zag-js/dom-query/dist/${file}`;
    for (const id of [
      '/w/node_modules/@zag-js/core/dist/state.mjs',
      '/w/node_modules/@zag-js/utils/dist/array.mjs',
      dq('event.mjs'),
      dq('overflow.mjs'),
    ])
      expect(lib?.test.test(id), id).toBe(true);
    for (const id of [dq('raf.mjs'), dq('tabbable.mjs')]) {
      expect(lib?.test.test(id), id).toBe(false);
      expect(dom?.test.test(id), id).toBe(true);
    }
    // The runtime and the packages it imports ride with the foundation: one request fewer on the first interaction.
    for (const id of [
      '/w/packages/theme/src/components/ui/zag-runtime.mjs',
      '/w/node_modules/@zag-js/vanilla/dist/machine.mjs',
      '/w/node_modules/@zag-js/anatomy/dist/create-anatomy.mjs',
    ])
      expect(lib?.test.test(id), id).toBe(true);
    for (const id of ['/w/node_modules/@zag-js/tooltip/dist/index.mjs', '/w/src/components/tooltip.zag.mjs'])
      expect([lib?.test.test(id), dom?.test.test(id)], id).toEqual([false, false]);
    for (const id of [
      '/w/packages/theme/src/components/ui/zag.mjs',
      '/w/packages/theme/src/components/ui/lazy.mjs',
      '\0vite/preload-helper.js',
      '/w/packages/theme/src/starlight/toc-elements.mjs',
    ])
      expect(group?.test.test(id), id).toBe(true);
    for (const id of ['/w/packages/theme/src/components/ui/zag-runtime.mjs', '/w/src/components/tabs.zag.mjs'])
      expect(group?.test.test(id), id).toBe(false);
    for (const vite of [
      { environments: { client: { build: { rolldownOptions: { output: { codeSplitting: false } } } } } },
      { build: { rolldownOptions: { output: { codeSplitting: false } } } },
      { build: { rollupOptions: { output: { manualChunks: {} } } } },
      { build: { rolldownOptions: { output: [{}, {}] } } },
    ]) {
      const own = { ...astroConfig, vite } as unknown as AstroConfig;
      expect((await injected(addIntegration, own)).vite?.environments, JSON.stringify(vite)).toBeUndefined();
    }
  });

  it('dev server pre-bundles every lazy dependency (@zag-js, asciinema-player), nested under the theme (pnpm-safe)', async () => {
    const { addIntegration, astroConfig } = await setup();
    const include = (await injected(addIntegration, astroConfig)).vite?.optimizeDeps?.include;
    const lazy = Object.keys(pkg.dependencies).filter((d) => d.startsWith('@zag-js/') || d === 'asciinema-player');
    expect(lazy).toContain('@zag-js/toast');
    expect(lazy).toContain('asciinema-player');
    expect(include).toEqual(lazy.map((d) => `@ocx-sh/theme > ${d}`));
  });

  it('C-017: the injected integration sets site https://ocx.sh and the two local font families', async () => {
    const { addIntegration, astroConfig } = await setup();
    expect(addIntegration).toHaveBeenCalled();
    const update = await injected(addIntegration, astroConfig);
    expect(update.site).toBe('https://ocx.sh');
    const fonts = update.fonts ?? [];
    expect(fonts.map((f) => f.name).sort()).toEqual(['IBM Plex Mono', 'IBM Plex Sans']);
    // Local files of the generated core subsets: no build-time fetch of the latest font release.
    for (const f of fonts) expect(f.provider.name).toBe('local');
    for (const f of fonts) {
      const variants = (
        (f as { options?: unknown }).options as { variants: { unicodeRange: string[]; src: string[] }[] }
      ).variants;
      for (const v of variants) {
        expect(v.unicodeRange).toEqual([CORE_RANGE]);
        expect(v.src).toHaveLength(1);
        expect(v.src[0]).toMatch(/plex-(sans|mono)-(400|600)-core\.woff2$/);
      }
    }
    // The cssVariable is what binds the faces to the theme font tokens (and Head.astro's <Font>).
    expect(fonts.map((f) => f.cssVariable).sort()).toEqual(['--ocx-font-mono', '--ocx-font-sans']);
  });

  it('registers upright faces only: an italic face costs ~25 KB and blows the page-weight budget', async () => {
    const { addIntegration, astroConfig } = await setup();
    for (const f of (await injected(addIntegration, astroConfig)).fonts ?? []) {
      expect(f.styles).toEqual(['normal']);
    }
  });

  it('font fallbacks are the theme metric faces, not the Arial/Courier New-only Astro ones', async () => {
    const { addIntegration, astroConfig } = await setup();
    const fonts = (await injected(addIntegration, astroConfig)).fonts ?? [];
    const byVar = Object.fromEntries(fonts.map((f) => [f.cssVariable, f]));
    // The on-demand Rest family comes first: a character outside the core still renders in Plex.
    expect(byVar['--ocx-font-sans']?.fallbacks?.slice(0, 2)).toEqual(['OCX Plex Sans Rest', 'OCX Sans Fallback']);
    expect(byVar['--ocx-font-mono']?.fallbacks?.slice(0, 2)).toEqual(['OCX Plex Mono Rest', 'OCX Mono Fallback']);
    for (const f of fonts) expect(f.optimizedFallbacks).toBe(false);
    // Four faces in all (Lighthouse font budget); tokens.css maps medium/bold onto them.
    for (const f of fonts) expect(f.weights).toEqual([400, 600]);
    // Arial- and Courier-metric-compatible faces present on Windows, macOS, Linux and Android.
    const css = readFileSync(fileURLToPath(new URL('../src/base.css', import.meta.url)), 'utf8');
    for (const name of ['Arial', 'Liberation Sans', 'Arimo', 'Nimbus Sans', 'Arial Bold', 'Liberation Sans Bold'])
      expect(css).toContain(`local("${name}")`);
    for (const name of ['Courier New', 'Liberation Mono', 'Cousine', 'Nimbus Mono PS'])
      expect(css).toContain(`local("${name}")`);
    expect(css.match(/font-family: "OCX (Sans|Mono) Fallback"/g)?.length).toBe(3);
  });

  it('the logo is the default favicon when the consumer ships none', async () => {
    const { addIntegration, astroConfig } = await setup();
    const injectRoute = vi.fn<AstroSetup['injectRoute']>();
    await injected(addIntegration, astroConfig, injectRoute);
    expect(injectRoute).toHaveBeenCalledWith(expect.objectContaining({ pattern: '/favicon.svg', prerender: true }));
    const entry = String(injectRoute.mock.calls[0]?.[0].entrypoint);
    expect(isAbsolute(entry) && !entry.includes('\\')).toBe(true);
    const { GET } = (await import(entry)) as { GET: () => Response };
    const res = GET();
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(await res.text()).toBe(readFileSync(fileURLToPath(new URL('../src/logo.svg', import.meta.url)), 'utf8'));
  });

  it('a consumer favicon (config or public/favicon.svg) wins over the default', async () => {
    const own = await setup({ favicon: '/brand.png' });
    const a = vi.fn<AstroSetup['injectRoute']>();
    await injected(own.addIntegration, own.astroConfig, a);
    expect(a).not.toHaveBeenCalledWith(expect.objectContaining({ pattern: '/favicon.svg' }));
    const dir = mkdtempSync(join(tmpdir(), 'ocx-public-'));
    writeFileSync(join(dir, 'favicon.svg'), '<svg/>');
    const pub = await setup({}, { publicDir: pathToFileURL(`${dir}/`) });
    const b = vi.fn<AstroSetup['injectRoute']>();
    await injected(pub.addIntegration, pub.astroConfig, b);
    expect(b).not.toHaveBeenCalledWith(expect.objectContaining({ pattern: '/favicon.svg' }));
    rmSync(dir, { recursive: true });
  });

  it('C-018: customCss is tokens, base, starlight.css, then the consumer entries', async () => {
    const theme = ['@ocx-sh/theme/tokens.css', '@ocx-sh/theme/base.css', '@ocx-sh/theme/starlight.css'];
    expect((await setup()).resolved.customCss).toEqual(theme);
    const { resolved } = await setup({ customCss: ['./src/a.css', './src/b.css'] });
    expect(resolved.customCss).toEqual([...theme, './src/a.css', './src/b.css']);
  });

  it('C-019/C-107: components carry every override by specifier', async () => {
    const { resolved } = await setup();
    expect(resolved.components).toMatchObject(
      Object.fromEntries(OVERRIDES.map((n) => [n, `@ocx-sh/theme/starlight/${n}.astro`])),
    );
  });

  it('C-019: a consumer component key keeps the consumer value', async () => {
    const { resolved } = await setup({
      components: { Header: './src/MyHeader.astro', Sidebar: './src/MySidebar.astro', Search: './src/S.astro' },
    });
    expect(resolved.components?.Search).toBe('./src/S.astro');
    expect(resolved.components?.Header).toBe('./src/MyHeader.astro');
    expect(resolved.components?.Sidebar).toBe('./src/MySidebar.astro');
    expect(resolved.components?.Footer).toBe('@ocx-sh/theme/starlight/Footer.astro');
  });

  it('a consumer Search override warns once, naming the nav, drawer, sidebar collapsibles and toaster', async () => {
    const { logger } = await setup({ components: { Search: './src/S.astro' } });
    expect(logger.warn).toHaveBeenCalledOnce();
    const [message] = logger.warn.mock.calls[0] as [string];
    for (const part of ['nav', 'drawer', 'sidebar collapsibles', 'toaster', 'Search.astro'])
      expect(message).toContain(part);
    expect((await setup({ components: { Header: './src/H.astro' } })).logger.warn).not.toHaveBeenCalled();
  });

  it('a consumer TableOfContents override warns once: the phone outline element is defined by the theme TableOfContents script', async () => {
    const { logger } = await setup({ components: { TableOfContents: './src/Toc.astro' } });
    expect(logger.warn).toHaveBeenCalledOnce();
    const [message] = logger.warn.mock.calls[0] as [string];
    for (const part of ['TableOfContents', 'mobile-starlight-toc', 'starlight/TableOfContents.astro'])
      expect(message).toContain(part);
  });

  it('route middleware is registered by absolute forward-slash path to route-middleware.mjs', async () => {
    const { addRouteMiddleware } = await setup();
    expect(addRouteMiddleware).toHaveBeenCalledTimes(1);
    const entrypoint = addRouteMiddleware.mock.calls[0]?.[0].entrypoint ?? '';
    expect(entrypoint).toMatch(/route-middleware\.mjs$/);
    expect(entrypoint).not.toContain('\\');
    expect(isAbsolute(entrypoint)).toBe(true);
    expect(existsSync(entrypoint)).toBe(true);
  });

  it('C-020: mergeIndex is the search claims minus the own, as Pagefind bundles', async () => {
    const { resolved } = await setup();
    const pagefind = resolved.pagefind as Exclude<StarlightUserConfig['pagefind'], boolean | undefined>;
    const expected = mergeTargets(nav as Nav, '/docs/').map((t) => ({
      bundlePath: `${t.path}pagefind/`,
      mergeFilter: { section: t.label },
      indexWeight: 1,
    }));
    expect(expected.length).toBeGreaterThan(0);
    expect(pagefind.mergeIndex).toEqual(expected);
    expect(pagefind.mergeIndex?.map((m) => m.bundlePath)).not.toContain('/docs/pagefind/');
  });

  it('C-020: consumer pagefind: false is preserved', async () => {
    expect((await setup({ pagefind: false })).resolved.pagefind).toBe(false);
  });

  it('C-020: consumer mergeIndex entries are appended without duplicate bundlePath; other keys kept', async () => {
    const ranking = { termFrequency: 0.5 };
    const extra = { bundlePath: 'https://example.com/pagefind/' };
    const { resolved } = await setup({
      pagefind: { ranking, mergeIndex: [{ bundlePath: '/pagefind/', indexWeight: 9 }, extra] },
    });
    const pagefind = resolved.pagefind as Exclude<StarlightUserConfig['pagefind'], boolean | undefined>;
    const theme = mergeTargets(nav as Nav, '/docs/').map((t) => ({
      bundlePath: `${t.path}pagefind/`,
      mergeFilter: { section: t.label },
      indexWeight: 1,
    }));
    expect(pagefind.mergeIndex).toEqual([...theme, extra]);
    expect(pagefind.ranking).toEqual(ranking);
  });

  it('C-022: consumer expressiveCode: false is preserved', async () => {
    expect((await setup({ expressiveCode: false })).resolved.expressiveCode).toBe(false);
  });

  it('C-022: default is one token-mapped theme, no terminal dots, focus-token borders', async () => {
    const ec = ecOf((await setup()).resolved);
    expect(ec.themes).toHaveLength(1);
    const foregrounds = (ec.themes?.[0]?.tokenColors ?? []).map((t) => t.settings?.foreground ?? '');
    expect(foregrounds.some((f) => f.includes('var(--ocx-color-code-'))).toBe(true);
    expect(ec.styleOverrides?.frames?.terminalTitlebarDotsOpacity).toBe('0');
    expect(String(ec.styleOverrides?.focusBorder)).toContain('--ocx-color-focus');
  });

  it('C-022: a consumer styleOverrides key wins; the rest merge one level deep (incl. frames)', async () => {
    const defaults = ecOf((await setup()).resolved);
    const styleOverrides = { borderRadius: '0' };
    const ec = ecOf((await setup({ expressiveCode: { styleOverrides } })).resolved);
    expect(ec.styleOverrides?.borderRadius).toBe('0');
    expect(ec.styleOverrides?.codeBackground).toBe(defaults.styleOverrides?.codeBackground);
    expect(ec.styleOverrides?.frames?.terminalTitlebarDotsOpacity).toBe('0');
    expect(ec.themes).toEqual(defaults.themes);
  });
});

describe('expressiveCode plugins', () => {
  it('a consumer plugin adds to the theme dedent plugin, it does not replace it', async () => {
    const own = { name: 'consumer-plugin' };
    const names = (ec: EcOptions) => (ec.plugins ?? []).map((p) => p.name);
    expect(names(ecOf((await setup()).resolved))).toEqual(['ocx-dedent']);
    expect(names(ecOf((await setup({ expressiveCode: { plugins: [own] } })).resolved))).toEqual([
      'ocx-dedent',
      'consumer-plugin',
    ]);
  });
});

describe('sitemap: frag/ pages stay out', () => {
  it('adds @astrojs/sitemap, so Starlight adds none', async () => {
    const { addIntegration } = await setup();
    expect(addIntegration.mock.calls.map(([i]) => i.name)).toContain('@astrojs/sitemap');
  });

  it('a consumer that lists @astrojs/sitemap keeps the only instance and is told how to filter', async () => {
    const { addIntegration, logger } = await setup({}, { integrations: [{ name: '@astrojs/sitemap', hooks: {} }] });
    expect(addIntegration.mock.calls.map(([i]) => i.name)).not.toContain('@astrojs/sitemap');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining("withoutFragments('/docs/')"));
  });

  it('the filter drops /frag/ under the base only', () => {
    const keep = withoutFragments('/docs/');
    expect(keep('https://ocx.sh/docs/components/tabs/')).toBe(true);
    expect(keep('https://ocx.sh/docs/frag/shell-session/')).toBe(false);
    expect(keep('https://ocx.sh/frag/')).toBe(true); // another claim's path, not this site's
    expect(withoutFragments('/')('https://ocx.sh/frag/landing/')).toBe(false);
  });
});

describe('deferred sidebar: scope guards', () => {
  const sidebarModule = async (config: Partial<StarlightUserConfig>) => {
    const { addIntegration, astroConfig, logger } = await setup(config);
    const injectRoute = vi.fn<AstroSetup['injectRoute']>();
    const update = await injected(addIntegration, astroConfig, injectRoute);
    const plugin = update.vite?.plugins?.find((p) => p.resolveId('virtual:ocx-theme/sidebar'));
    return { injectRoute, logger, source: plugin?.load('\0virtual:ocx-theme/sidebar') };
  };

  it('a single-locale site injects frag/sidebar and builds the sidebar with Starlight', async () => {
    const { injectRoute, source } = await sidebarModule({});
    expect(injectRoute).toHaveBeenCalledWith(expect.objectContaining({ pattern: '/frag/sidebar/[key]' }));
    expect(source).toContain('getSidebarFromConfig');
  });

  it('a multi-locale site defers nothing: no route, an empty sidebar, one warning', async () => {
    const { injectRoute, source, logger } = await sidebarModule({
      defaultLocale: 'en',
      locales: { en: { label: 'English' }, de: { label: 'Deutsch' } },
    });
    expect(injectRoute).not.toHaveBeenCalledWith(expect.objectContaining({ pattern: '/frag/sidebar/[key]' }));
    expect(source).toBe('export const configSidebar = () => [];');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('single-locale'));
  });

  it('docs content under frag/ is refused: the prefix belongs to fragment routes', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ocx-frag-'));
    mkdirSync(join(root, 'src/content/docs/frag'), { recursive: true });
    try {
      const { addIntegration, astroConfig } = await setup({}, { srcDir: pathToFileURL(join(root, 'src/')) });
      await expect(injected(addIntegration, astroConfig)).rejects.toThrow(/frag\/ is reserved/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('C-031: package surface (declared)', () => {
  const pkgDir = fileURLToPath(new URL('../', import.meta.url));
  const exportsMap: Record<string, string | Record<string, string>> = pkg.exports;

  it('C-031: exports keys are exactly the §4.1 list', () => {
    expect(Object.keys(exportsMap).sort()).toEqual(
      [
        './tokens.css',
        './base.css',
        './fonts.css',
        './starlight.css',
        './starlight',
        './starlight/*.astro',
        './components/*.astro',
        './layouts/*.astro',
        './chrome',
        './nav.json',
        './nav',
        './vitepress',
        './logo.svg',
        './icons',
        './toast',
        './toaster',
        './copy',
        './cycle-button',
        './logo-tile',
        './command-palette',
        './prose-code.css',
        './lazy',
        './csp',
        './shell',
        './shell-rev',
        './shell-render',
        './highlight',
        './glossary',
        './glossary/schema.json',
        './markdown',
      ].sort(),
    );
  });

  it('C-031: JS exports put types first and default last, types beside the .mjs', () => {
    for (const key of [
      './starlight',
      './nav',
      './icons',
      './toast',
      './toaster',
      './copy',
      './cycle-button',
      './logo-tile',
      './command-palette',
      './lazy',
      './csp',
      './shell',
      './shell-rev',
      './shell-render',
      './highlight',
      './markdown',
    ]) {
      const cond = exportsMap[key] as Record<string, string>;
      const names = Object.keys(cond);
      expect(names[0]).toBe('types');
      expect(names.at(-1)).toBe('default');
      // A .d.mts is prepack's output, a .d.ts is hand-written; both are committed, so a consumer's file: or git install has types.
      const types = cond.types ?? '';
      expect([cond.default?.replace(/\.mjs$/, '.d.mts'), cond.default?.replace(/\.mjs$/, '.d.ts')]).toContain(types);
      expect(existsSync(join(pkgDir, types)), types).toBe(true);
    }
  });

  it('C-031: every export target exists; wildcards match at least one file', () => {
    for (const value of Object.values(exportsMap)) {
      const target = typeof value === 'string' ? value : (value.default ?? '');
      if (target.includes('*')) {
        const [dir = '', suffix = ''] = target.split('*');
        expect(readdirSync(join(pkgDir, dir)).filter((f) => f.endsWith(suffix)).length, target).toBeGreaterThan(0);
      } else {
        expect(existsSync(join(pkgDir, target)), target).toBe(true);
      }
    }
  });

  it('C-031: the dts build emits starlight/index.d.mts and nav.d.mts', () => {
    const out = mkdtempSync(join(tmpdir(), 'ocx-dts-'));
    try {
      // Via node, not the .bin shim, so it also runs on Windows.
      const tsc = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));
      execFileSync(process.execPath, [tsc, '-p', join(pkgDir, 'tsconfig.dts.json'), '--outDir', out], {
        stdio: 'pipe',
        timeout: 110_000,
        maxBuffer: 16 * 1024 * 1024,
      });
      expect(existsSync(join(out, 'starlight/index.d.mts'))).toBe(true);
      expect(existsSync(join(out, 'nav.d.mts'))).toBe(true);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 120_000);

  it('C-031: files, bin and peers', () => {
    expect(pkg.files).toEqual(['src', 'bin', 'THIRD_PARTY_NOTICES']);
    expect(existsSync(join(pkgDir, pkg.bin['ocx-site']))).toBe(true);
    expect(pkg.peerDependencies).toEqual({ '@astrojs/starlight': '>=0.42.0 <0.43', astro: '^7' });
  });
});

describe('C-107 override stubs', () => {
  type Component = Parameters<AstroContainer['renderToString']>[0];
  const t = Object.assign((key: string) => key, { all: () => ({}) });
  const locals = { t, starlightRoute: { hasSidebar: true, sidebar: [] } } as unknown as App.Locals;
  const slots = { header: '<b>h</b>', sidebar: '<i>s</i>', default: '<p>main</p>' };

  // Search (Z10), Sidebar and MobileMenuToggle (Z12) left the list: search.test.ts, sidebar.test.ts.
  // PageFrame stays Starlight's; the mobile drawer drives its pane as it stands (C-231).
  it.each(['PageFrame'])('%s renders exactly what Starlight’s default renders', async (name) => {
    const container = await AstroContainer.create();
    const load = async (spec: string) => ((await import(/* @vite-ignore */ spec)) as { default: Component }).default;
    const render = async (spec: string) =>
      container.renderToString(await load(spec), { request: new Request('https://ocx.sh/docs/x/'), locals, slots });
    const ours = await render(`../src/starlight/${name}.astro`);
    expect(ours).toBe(await render(`@astrojs/starlight/components/${name}.astro`));
    expect(ours.length).toBeGreaterThan(0);
  });
});

describe('Starlight internals read by file (the CI tripwire for a Starlight bump)', () => {
  const FILES = ['../user-components/Icon.astro', '../utils/navigation.js'];

  it.each(FILES)('%s exists in the installed Starlight', (rel) => {
    expect(existsSync(starlightInternal(rel))).toBe(true);
  });

  it('navigation.js still exports getSidebarFromConfig', () => {
    expect(readFileSync(starlightInternal('../utils/navigation.js'), 'utf8')).toMatch(/getSidebarFromConfig/);
  });

  it('a moved file fails naming the supported range', () => {
    expect(() => starlightInternal('TableOfContents/gone.js')).toThrow(/supports @astrojs\/starlight/);
  });
});
