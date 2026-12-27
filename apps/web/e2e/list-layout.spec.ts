import type { Page } from '@playwright/test';
import {
  createRequest,
  expect,
  messages,
  openRequest,
  startDemo,
  switchIdentity,
  test,
} from './fixtures';

const t = messages.es;
const software = 'S'.repeat(100);
const desktop = { width: 1280, height: 812 };
const phone = { width: 375, height: 812 };

function requestLink(page: Page, code: string) {
  return page.getByRole('link', {
    name: t.requests.open.replace('{code}', code),
    exact: true,
  });
}

function requestRow(page: Page, code: string) {
  return page.getByRole('row').filter({ has: requestLink(page, code) });
}

// Creates FD-0006 with a very long name and returns to the employee list.
async function openListWithLongName(page: Page) {
  await page.setViewportSize(desktop);
  await startDemo(page);
  await createRequest(page, software);
  await page
    .getByRole('link', { name: t.app.nav.requests, exact: true })
    .click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(7);
}

async function expectNoSidewaysScroll(page: Page) {
  const region = page.getByRole('region', {
    name: t.requests.caption,
    exact: true,
  });
  const table = region.getByRole('table');
  await expect(table).toBeVisible();
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    for (const target of [page.locator('html'), region, table]) {
      await expect
        .poll(
          () =>
            target.evaluate(
              (element) => element.scrollWidth <= element.clientWidth,
            ),
          { message: `no sideways scroll at ${width} px` },
        )
        .toBe(true);
    }
    // The region may clip its corners, so also compare the boxes themselves.
    await expect
      .poll(() =>
        region.evaluate((element) => {
          const inner = element.querySelector('table')!;
          return (
            inner.getBoundingClientRect().right <=
            element.getBoundingClientRect().right + 0.5
          );
        }),
      )
      .toBe(true);
  }
  await page.setViewportSize(desktop);
}

test('lists never scroll sideways', { tag: '@desktop' }, async ({ page }) => {
  await openListWithLongName(page);
  await expectNoSidewaysScroll(page);

  await switchIdentity(page, 'approver');
  await expect(requestLink(page, 'FD-0006')).toBeVisible();
  await expectNoSidewaysScroll(page);

  // Approving moves the long name into the technician's queue.
  await openRequest(page, 'FD-0006');
  await page
    .getByRole('button', { name: t.actions.approve, exact: true })
    .click();
  const approval = page.getByRole('dialog', {
    name: t.actions.approve,
    exact: true,
  });
  await approval
    .getByRole('button', { name: t.actions.approve, exact: true })
    .click();
  await expect(approval).toBeHidden();

  await switchIdentity(page, 'it_agent');
  await expect(requestLink(page, 'FD-0006')).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test(
  'cards show the whole software name',
  { tag: '@desktop' },
  async ({ page }) => {
    await openListWithLongName(page);
    await page.setViewportSize(phone);

    const table = page.getByRole('table');
    const cell = table.getByRole('cell', { name: software, exact: true });
    await expect(cell).toHaveAttribute('title', software);
    await expect
      .poll(() =>
        cell.evaluate((element) => element.scrollWidth <= element.clientWidth),
      )
      .toBe(true);
    expect(
      await cell.evaluate(
        (element) =>
          element.getBoundingClientRect().height >
          Number.parseFloat(getComputedStyle(element).lineHeight) * 1.5,
      ),
    ).toBe(true);
    await expect(table.getByRole('row')).toHaveCount(7);
  },
);

test(
  'the card edge opens the request',
  { tag: '@desktop' },
  async ({ page }) => {
    await openListWithLongName(page);
    await page.setViewportSize(phone);

    const card = requestRow(page, 'FD-0006');
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    await card.click({ position: { x: 4, y: box!.height - 4 } });

    await expect(page).toHaveURL(/\/es\/app\/solicitudes\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'FD-0006',
    );
  },
);

test(
  'each card is one visible tab stop',
  { tag: '@desktop' },
  async ({ page }) => {
    await openListWithLongName(page);
    await page.setViewportSize(phone);

    await requestLink(page, 'FD-0005').focus();
    await page.keyboard.press('Tab');
    await expect(requestLink(page, 'FD-0004')).toBeFocused();

    const ring = (code: string) =>
      requestRow(page, code).evaluate((element) => {
        const style = getComputedStyle(element);
        return `${style.outlineStyle} ${style.outlineWidth} ${style.boxShadow}`;
      });
    await expect
      .poll(async () => (await ring('FD-0004')) !== (await ring('FD-0003')))
      .toBe(true);
  },
);

test(
  'the table header is visible when it fits',
  { tag: '@desktop' },
  async ({ page }) => {
    await openListWithLongName(page);

    const headers = page.getByRole('table').getByRole('columnheader');
    await expect(headers).toHaveCount(6);
    for (const header of await headers.all()) {
      await expect(header).toBeVisible();
      // A visually hidden header would still count as visible at 1 px.
      expect((await header.boundingBox())!.width).toBeGreaterThan(40);
    }
    expect(
      (await requestRow(page, 'FD-0006').boundingBox())!.height,
    ).toBeLessThan(90);
  },
);
