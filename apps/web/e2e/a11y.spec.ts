import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  expect,
  messages,
  openRequest,
  paths,
  startDemo,
  switchIdentity,
  test,
} from './fixtures';

test.use({ reducedMotion: 'reduce' });

const expiredPaths = {
  es: '/es/demo-caducada',
  en: '/en/demo-expired',
} as const;

async function checkAccessibility(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter(
      ({ impact }) => impact === 'serious' || impact === 'critical',
    ),
  ).toEqual([]);
}

for (const locale of ['es', 'en'] as const)
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 812 },
  ])
    test(`has no serious or critical axe violations on the main screens in ${locale} at ${viewport.width} px`, async ({
      page,
    }) => {
      const t = messages[locale];
      const openLink = (code: string) =>
        page.getByRole('link', {
          name: t.requests.open.replace('{code}', code),
          exact: true,
        });
      await page.setViewportSize(viewport);

      await test.step('welcome', async () => {
        await page.goto(`/${locale}`);
        await expect(
          page.getByRole('button', { name: t.welcome.tryDemo, exact: true }),
        ).toBeEnabled();
        await checkAccessibility(page);
      });
      await startDemo(page, locale);
      await test.step('list', async () => {
        await checkAccessibility(page);
      });
      await test.step('form', async () => {
        await page
          .getByRole('link', { name: t.requests.new, exact: true })
          .click();
        await expect(
          page.getByRole('textbox', {
            name: t.requestForm.softwareName,
            exact: true,
          }),
        ).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('detail', async () => {
        await page.goto(paths[locale].list);
        await openRequest(page, 'FD-0001', locale);
        await expect(
          page.getByRole('list', { name: t.timeline.title, exact: true }),
        ).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('inbox', async () => {
        await switchIdentity(page, 'approver', locale);
        await expect(openLink('FD-0005')).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('waiting tab', async () => {
        await openRequest(page, 'FD-0005', locale);
        await page
          .getByRole('button', { name: t.actions.request_info, exact: true })
          .click();
        const question = page.getByRole('dialog', {
          name: t.actions.request_info,
          exact: true,
        });
        await question
          .getByLabel(t.actionDialog.labels.request_info, { exact: true })
          .fill('Which project will you use it for?');
        await question
          .getByRole('button', { name: t.actions.request_info, exact: true })
          .click();
        await expect(question).toBeHidden();
        await page
          .getByRole('link', { name: t.app.backTo.approver, exact: true })
          .click();
        await page
          .getByRole('tab', { name: t.inbox.waiting, exact: true })
          .click();
        await expect(openLink('FD-0005')).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('detail waiting for information', async () => {
        await switchIdentity(page, 'employee', locale);
        await openRequest(page, 'FD-0005', locale);
        await expect(
          page.getByRole('region', {
            name: t.requestDetail.question,
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          page.getByRole('button', { name: t.actions.resubmit, exact: true }),
        ).toBeEnabled();
        await checkAccessibility(page);
      });
      await test.step('reply dialog', async () => {
        await page
          .getByRole('button', { name: t.actions.resubmit, exact: true })
          .click();
        const reply = page.getByRole('dialog', {
          name: t.actions.resubmit,
          exact: true,
        });
        await expect(reply).toBeVisible();
        await checkAccessibility(page);
        await page.keyboard.press('Escape');
        await expect(reply).toBeHidden();
        // The technician cannot see this request, so leave its detail first.
        await page
          .getByRole('link', { name: t.app.backTo.employee, exact: true })
          .click();
        await expect(page).toHaveURL(new RegExp(`${paths[locale].list}$`));
      });
      await test.step('queue', async () => {
        await switchIdentity(page, 'it_agent', locale);
        await expect(openLink('FD-0004')).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('not found', async () => {
        await page.goto(`/${locale}/no-existe`);
        await expect(
          page.getByRole('heading', {
            level: 1,
            name: t.notFound.title,
            exact: true,
          }),
        ).toBeVisible();
        await checkAccessibility(page);
      });
      await test.step('expired demo', async () => {
        await page.goto(expiredPaths[locale]);
        await expect(
          page.getByRole('button', { name: t.expired.start, exact: true }),
        ).toBeEnabled();
        await checkAccessibility(page);
      });
    });
