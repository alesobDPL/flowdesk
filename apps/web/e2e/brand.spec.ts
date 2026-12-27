import type { APIRequestContext, Page } from '@playwright/test';
import { SITE_ORIGIN } from '../src/lib/site';
import { expect, messages, test } from './fixtures';

const icons = [
  { selector: 'link[rel="icon"]', file: 'favicon.ico' },
  { selector: 'link[rel="icon"]', file: 'icon.svg' },
  { selector: 'link[rel="apple-touch-icon"]', file: 'apple-icon.png' },
];

async function expectIcons(page: Page, request: APIRequestContext) {
  for (const { selector, file } of icons) {
    const link = page.locator(`${selector}[href*="/${file}"]`);
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute('href');
    const response = await request.get(href ?? '');
    expect(response.status(), file).toBe(200);
  }
}

for (const { locale, ogLocale, expiredPath } of [
  { locale: 'es', ogLocale: 'es_CL', expiredPath: '/es/demo-caducada' },
  { locale: 'en', ogLocale: 'en_US', expiredPath: '/en/demo-expired' },
] as const) {
  test(
    `the ${locale} home has a link preview`,
    { tag: '@desktop' },
    async ({ page, request }) => {
      const t = messages[locale].metadata;
      const image = `/og-${locale}.png`;

      await page.goto(`/${locale}`);

      for (const [selector, content] of [
        ['meta[property="og:title"]', t.title],
        ['meta[property="og:description"]', t.description],
        ['meta[property="og:type"]', 'website'],
        ['meta[property="og:site_name"]', 'FlowDesk'],
        ['meta[property="og:locale"]', ogLocale],
        ['meta[property="og:url"]', `${SITE_ORIGIN}/${locale}`],
        ['meta[property="og:image"]', `${SITE_ORIGIN}${image}`],
        ['meta[property="og:image:width"]', '1200'],
        ['meta[property="og:image:height"]', '630'],
        ['meta[property="og:image:alt"]', t.imageAlt],
        ['meta[name="twitter:card"]', 'summary_large_image'],
      ] as const)
        await expect(page.locator(selector)).toHaveAttribute(
          'content',
          content,
        );

      // The tag points to production; the same path is checked locally.
      const response = await request.get(image);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('image/png');
      const png = await response.body();
      // Width and height sit at fixed offsets of the PNG header.
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    },
  );

  test(
    `the ${locale} public screens link the icons`,
    { tag: '@desktop' },
    async ({ page, request }) => {
      for (const path of [`/${locale}`, expiredPath]) {
        await page.goto(path);
        await expectIcons(page, request);
      }
    },
  );
}
