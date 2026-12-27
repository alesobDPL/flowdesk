import type { Page } from '@playwright/test';
import type { Locale, RequestAction } from '@flowdesk/shared';
import {
  createRequest,
  expect,
  fillNewRequest,
  messages,
  paths,
  startDemo,
  test,
} from './fixtures';

const names = {
  employee: 'Laura Méndez',
  approver: 'Diego Rojas',
  it_agent: 'Ana Torres',
};

const guideOf = (page: Page, locale: Locale) =>
  page.getByRole('region', {
    name: messages[locale].guide.label,
    exact: true,
  });

async function expectNoSidewaysScroll(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    )
    .toBe(true);
}

async function expectStep(page: Page, locale: Locale, step: number) {
  await expect(guideOf(page, locale)).toContainText(
    messages[locale].guide.progress.replace('{step}', String(step)),
  );
  await expectNoSidewaysScroll(page);
}

// At the destination only the collapse toggle is left.
async function expectArrived(page: Page, locale: Locale, step: number) {
  await expectStep(page, locale, step);
  const guide = guideOf(page, locale);
  await expect(guide.getByRole('link')).toHaveCount(0);
  await expect(guide.getByRole('button')).toHaveCount(1);
}

async function switchWithGuide(
  page: Page,
  locale: Locale,
  identity: keyof typeof names,
) {
  await guideOf(page, locale)
    .getByRole('button', {
      name: messages[locale].guide.switchTo.replace('{name}', names[identity]),
      exact: true,
    })
    .click();
  const destination = {
    employee: paths[locale].list,
    approver: paths[locale].approvals,
    it_agent: paths[locale].queue,
  };
  await expect(page).toHaveURL(new RegExp(`${destination[identity]}$`));
}

async function openWithGuide(page: Page, locale: Locale) {
  await guideOf(page, locale)
    .getByRole('link', {
      name: messages[locale].guide.goToRequest.replace('{code}', 'FD-0006'),
      exact: true,
    })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'FD-0006',
  );
}

async function confirmAction(
  page: Page,
  locale: Locale,
  action: Exclude<RequestAction, 'assign' | 'release'>,
  text?: string,
) {
  const t = messages[locale];
  const name = t.actions[action];
  await page.getByRole('button', { name, exact: true }).click();
  const dialog = page.getByRole('dialog', { name, exact: true });
  if (text)
    await dialog
      .getByLabel(t.actionDialog.labels[action], { exact: true })
      .fill(text);
  await dialog.getByRole('button', { name, exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function completeTourWithGuide(page: Page, locale: Locale) {
  const t = messages[locale];
  await startDemo(page, locale);

  await expectStep(page, locale, 2);
  await guideOf(page, locale)
    .getByRole('link', { name: t.guide.goToForm, exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${paths[locale].form}$`));
  await expectArrived(page, locale, 2);
  await page
    .getByLabel(t.requestForm.softwareName, { exact: true })
    .fill('Guided software');
  await page
    .getByLabel(t.requestForm.justification, { exact: true })
    .fill('Access required to prepare the weekly team report.');
  await page
    .getByRole('button', { name: t.requestForm.submit, exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'FD-0006 · Guided software',
      exact: true,
    }),
  ).toBeVisible();

  await expectStep(page, locale, 4);
  await switchWithGuide(page, locale, 'approver');
  await expectStep(page, locale, 5);
  await openWithGuide(page, locale);
  await expectArrived(page, locale, 5);
  await confirmAction(page, locale, 'approve');

  await expectStep(page, locale, 6);
  await switchWithGuide(page, locale, 'it_agent');
  await expectStep(page, locale, 7);
  await openWithGuide(page, locale);
  await expectArrived(page, locale, 7);
  await page
    .getByRole('button', { name: t.actions.assign, exact: true })
    .click();
  await expectArrived(page, locale, 8);
  await confirmAction(page, locale, 'complete', 'Access granted manually.');

  await expectStep(page, locale, 9);
  await switchWithGuide(page, locale, 'employee');
  await expectStep(page, locale, 9);
  await openWithGuide(page, locale);
  await expectArrived(page, locale, 9);
  await expect(guideOf(page, locale)).toContainText(
    t.guide.messages.finished.replace('{code}', 'FD-0006'),
  );
}

for (const locale of ['es', 'en'] as const) {
  test(`completes the tour with the guide buttons in ${locale}`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Phone-width tour.');
    await page.setViewportSize({ width: 375, height: 812 });
    await completeTourWithGuide(page, locale);
  });
}

test('returns to the start after a rejection', async ({ page }) => {
  const t = messages.es;
  await startDemo(page);
  await createRequest(page, 'Rejected software');
  await switchWithGuide(page, 'es', 'approver');
  await openWithGuide(page, 'es');
  await confirmAction(page, 'es', 'reject', 'No license is available.');

  await expectStep(page, 'es', 1);
  await expect(guideOf(page, 'es')).toContainText(
    t.guide.messages.rejected.replace('{code}', 'FD-0006'),
  );
  await switchWithGuide(page, 'es', 'employee');
  await expectStep(page, 'es', 2);
});

test('starts over after a reset', async ({ page }) => {
  const t = messages.es;
  await completeTourWithGuide(page, 'es');

  await page.getByRole('button', { name: t.app.reset, exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t.app.confirmReset, exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${paths.es.list}$`));

  await expectStep(page, 'es', 2);
  const guide = guideOf(page, 'es');
  await expect(
    guide.getByRole('link', { name: t.guide.goToForm, exact: true }),
  ).toBeVisible();
  await expect(guide).not.toContainText('FD-0006');
});

test('the header fits at 320 px', { tag: '@desktop' }, async ({ page }) => {
  const t = messages.es;
  await page.setViewportSize({ width: 320, height: 700 });
  await startDemo(page);
  const brand = page
    .getByRole('banner')
    .getByRole('link', { name: t.common.brand, exact: true });
  await expect(brand).toBeVisible();
  await expectNoSidewaysScroll(page);

  await fillNewRequest(page, 'Narrow software');
  await expect(brand).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page
    .getByRole('button', { name: t.requestForm.submit, exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'FD-0006 · Narrow software',
      exact: true,
    }),
  ).toBeVisible();
  await expect(brand).toBeVisible();
  await expectNoSidewaysScroll(page);
});
