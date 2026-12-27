import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import type { Locale } from '@flowdesk/shared';
import { SITE_ORIGIN } from '../src/lib/site';
import {
  expect,
  fillNewRequest,
  messages,
  openRequest,
  paths,
  startDemo,
  switchIdentity,
  test,
} from './fixtures';

test.use({ reducedMotion: 'reduce' });

const assets = new URL('../../../docs/assets/', import.meta.url);

async function capture(page: Page, filename: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: fileURLToPath(new URL(filename, assets)),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
}

test(
  'captures the English documentation screens',
  { tag: '@screenshots' },
  async ({ page, isMobile }) => {
    await mkdir(assets, { recursive: true });
    if (isMobile) {
      await startDemo(page, 'en');
      await capture(page, 'mobile-requester-list-en.png');
      await fillNewRequest(page, 'Figma', 'en');
      await capture(page, 'mobile-new-request-en.png');
      return;
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    await expect(
      page.getByRole('button', { name: 'Try the demo', exact: true }),
    ).toBeEnabled();
    await capture(page, 'welcome-en.png');

    await startDemo(page, 'en');
    await capture(page, 'requester-list-en.png');
    await fillNewRequest(page, 'Figma', 'en');
    await capture(page, 'new-request-en.png');

    await page.goto(paths.en.list);
    await openRequest(page, 'FD-0001', 'en');
    await expect(
      page
        .getByRole('list', { name: 'History', exact: true })
        .getByRole('listitem'),
    ).toHaveCount(4);
    await capture(page, 'request-detail-en.png');

    await switchIdentity(page, 'approver', 'en');
    await expect(
      page.getByRole('link', { name: 'Open request FD-0005', exact: true }),
    ).toBeVisible();
    await capture(page, 'approvals-inbox-en.png');

    await switchIdentity(page, 'it_agent', 'en');
    await expect(
      page.getByRole('link', { name: 'Open request FD-0004', exact: true }),
    ).toBeVisible();
    await capture(page, 'it-queue-en.png');
  },
);

const appDirectory = new URL('../src/app/', import.meta.url);
const publicDirectory = new URL('../public/', import.meta.url);

// Width and height sit at fixed offsets of the PNG header.
const pngSize = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

async function drawIcon(
  page: Page,
  svg: string,
  size: number,
  transparent: boolean,
) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`,
  );
  const png = await page.screenshot({ omitBackground: transparent });
  expect(pngSize(png)).toEqual([size, size]);
  return png;
}

// An ICO file holding one 32 px PNG: a 6-byte ICONDIR and a 16-byte entry.
function toIco(png: Buffer) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // number of images
  header.writeUInt8(32, 6); // width
  header.writeUInt8(32, 7); // height
  header.writeUInt8(0, 8); // no palette
  header.writeUInt8(0, 9); // reserved
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18); // offset of the PNG
  return Buffer.concat([header, png]);
}

async function drawLinkPreview(page: Page, locale: Locale, icon: string) {
  const t = messages[locale];
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(`/${locale}`);
  // Hydrated and settled, so React no longer touches the body we replace.
  await expect(
    page.getByRole('button', { name: t.welcome.tryDemo, exact: true }),
  ).toBeEnabled();
  await page.evaluate(
    async ({ icon, title, stages, domain }) => {
      await document.fonts.ready;
      const [first, ...rest] = title.split('\n');
      const stageItems = stages
        .map(
          (stage, index) =>
            `<li style="flex:1;display:flex;align-items:center;gap:12px;padding:20px;border:1px solid var(--color-border);border-radius:12px;background:var(--card);font-size:26px;font-weight:600">
              <span style="display:flex;flex:none;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:var(--color-primary-soft);color:var(--color-primary-strong);font-size:20px">${index + 1}</span>
              ${stage}
            </li>`,
        )
        .join('');
      document.body.innerHTML = `
        <div style="box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;width:1200px;height:630px;padding:64px 72px;overflow:hidden;background:var(--background);color:var(--foreground)">
          <div style="width:88px;height:88px">${icon}</div>
          <h1 style="margin:0;font-size:76px;line-height:84px;font-weight:800;letter-spacing:-0.03em">
            <span style="display:block">${first}</span>
            <span style="display:block;color:var(--color-primary)">${rest.join(' ')}</span>
          </h1>
          <ol style="display:flex;gap:16px;margin:0;padding:0;list-style:none">${stageItems}</ol>
          <p style="margin:0;font-size:24px;font-weight:600;color:var(--color-primary-strong)">${domain}</p>
        </div>`;
      const symbol = document.body.querySelector('svg');
      symbol?.setAttribute('width', '100%');
      symbol?.setAttribute('height', '100%');
      await document.fonts.ready;
    },
    {
      icon,
      title: t.welcome.title,
      stages: Object.values(t.stages.names),
      domain: new URL(SITE_ORIGIN).host,
    },
  );
  const png = await page.screenshot({ animations: 'disabled' });
  expect(pngSize(png)).toEqual([1200, 630]);
  expect(png.length).toBeLessThan(300 * 1024);
  return png;
}

test(
  'draws the brand pieces',
  { tag: ['@screenshots', '@desktop'] },
  async ({ page }) => {
    const icon = await readFile(new URL('icon.svg', appDirectory), 'utf8');

    // iOS rounds the corners itself, so the touch icon is square and opaque.
    const square = icon.replace('rx="7"', 'rx="0"');
    expect(square).not.toBe(icon);
    await writeFile(
      new URL('apple-icon.png', appDirectory),
      await drawIcon(page, square, 180, false),
    );
    await writeFile(
      new URL('favicon.ico', appDirectory),
      toIco(await drawIcon(page, icon, 32, true)),
    );

    await mkdir(publicDirectory, { recursive: true });
    for (const locale of ['es', 'en'] as const)
      await writeFile(
        new URL(`og-${locale}.png`, publicDirectory),
        await drawLinkPreview(page, locale, icon),
      );
  },
);
