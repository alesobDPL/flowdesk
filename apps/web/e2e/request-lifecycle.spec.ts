import type { Locator, Page } from '@playwright/test';
import type { Locale, RequestAction, RequestStatus } from '@flowdesk/shared';
import {
  createRequest,
  expect,
  messages,
  openRequest,
  paths,
  startDemo,
  switchIdentity,
  test,
} from './fixtures';

const viewports = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
];

const names = {
  employee: 'Laura Méndez',
  approver: 'Diego Rojas',
};

type DialogAction = Exclude<RequestAction, 'assign' | 'release'>;

const requestLink = (page: Page, locale: Locale, code: string) =>
  page.getByRole('link', {
    name: messages[locale].requests.open.replace('{code}', code),
    exact: true,
  });

const guideOf = (page: Page, locale: Locale) =>
  page.getByRole('region', {
    name: messages[locale].guide.label,
    exact: true,
  });

const history = (page: Page, locale: Locale) =>
  page.getByRole('list', {
    name: messages[locale].timeline.title,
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

async function expectStatus(page: Page, locale: Locale, status: RequestStatus) {
  await expect(
    page
      .getByRole('main')
      .getByText(messages[locale].statuses[status], { exact: true }),
  ).toBeVisible();
}

async function expectStep(page: Page, locale: Locale, step: number) {
  await expect(guideOf(page, locale)).toContainText(
    messages[locale].guide.progress.replace('{step}', String(step)),
  );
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

// The dialog is named like the button that opens it.
async function openDialog(page: Page, locale: Locale, action: DialogAction) {
  const name = messages[locale].actions[action];
  await page.getByRole('button', { name, exact: true }).click();
  const dialog = page.getByRole('dialog', { name, exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function submitDialog(
  dialog: Locator,
  locale: Locale,
  action: DialogAction,
  text?: string,
) {
  const t = messages[locale];
  if (text)
    await dialog
      .getByLabel(t.actionDialog.labels[action], { exact: true })
      .fill(text);
  await dialog
    .getByRole('button', { name: t.actions[action], exact: true })
    .click();
  await expect(dialog).toBeHidden();
}

for (const locale of ['es', 'en'] as const)
  for (const viewport of viewports) {
    test(
      `asks, replies and approves in ${locale} at ${viewport.width} px`,
      { tag: '@desktop' },
      async ({ page }) => {
        const t = messages[locale];
        const question = 'Which project will you use it for, and until when?';
        const answer = 'For the spring campaign, until the end of June.';
        const card = page.getByRole('region', {
          name: t.requestDetail.question,
          exact: true,
        });
        await page.setViewportSize(viewport);
        await startDemo(page, locale);
        await expectNoSidewaysScroll(page);
        await createRequest(page, 'Lifecycle software', locale);
        await expectStatus(page, locale, 'pending_approval');
        await expectNoSidewaysScroll(page);

        await test.step('the approver asks for information', async () => {
          await switchWithGuide(page, locale, 'approver');
          await expect(requestLink(page, locale, 'FD-0006')).toBeVisible();
          await expectNoSidewaysScroll(page);
          await openRequest(page, 'FD-0006', locale);
          await expectNoSidewaysScroll(page);
          const dialog = await openDialog(page, locale, 'request_info');
          await expectNoSidewaysScroll(page);
          await submitDialog(dialog, locale, 'request_info', question);
          await expectStatus(page, locale, 'needs_info');

          await expectStep(page, locale, 5);
          await expect(guideOf(page, locale)).toContainText(
            t.guide.messages.toRequester.replace('{code}', 'FD-0006'),
          );
          await expect(
            guideOf(page, locale).getByRole('button', {
              name: t.guide.switchTo.replace('{name}', names.employee),
              exact: true,
            }),
          ).toBeVisible();
          await expectNoSidewaysScroll(page);
        });

        await test.step('the request waits in its own tab', async () => {
          await page
            .getByRole('link', { name: t.app.backTo.approver, exact: true })
            .click();
          await expect(page).toHaveURL(
            new RegExp(`${paths[locale].approvals}$`),
          );
          await expect(requestLink(page, locale, 'FD-0005')).toBeVisible();
          await expect(requestLink(page, locale, 'FD-0006')).toHaveCount(0);
          await page
            .getByRole('tab', { name: t.inbox.waiting, exact: true })
            .click();
          await expect(requestLink(page, locale, 'FD-0006')).toBeVisible();
          await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
          await expectNoSidewaysScroll(page);
        });

        await test.step('the employee replies', async () => {
          await switchWithGuide(page, locale, 'employee');
          await expectStep(page, locale, 5);
          await expect(requestLink(page, locale, 'FD-0006')).toBeVisible();
          await expectNoSidewaysScroll(page);
          await openWithGuide(page, locale);
          await expect(card.getByText(question, { exact: true })).toBeVisible();
          await expectNoSidewaysScroll(page);
          const dialog = await openDialog(page, locale, 'resubmit');
          await expect(
            dialog.getByText(question, { exact: true }),
          ).toBeVisible();
          await expectNoSidewaysScroll(page);
          await submitDialog(dialog, locale, 'resubmit', answer);
          await expectStatus(page, locale, 'pending_approval');
          await expectStep(page, locale, 4);
          await expectNoSidewaysScroll(page);
        });

        await test.step('the approver reads the reply and approves', async () => {
          await switchWithGuide(page, locale, 'approver');
          await expectStep(page, locale, 5);
          await openWithGuide(page, locale);
          await expect(card.getByText(question, { exact: true })).toBeVisible();
          await expect(card.getByText(answer, { exact: true })).toBeVisible();
          await expectNoSidewaysScroll(page);
          const dialog = await openDialog(page, locale, 'approve');
          await submitDialog(dialog, locale, 'approve');
          await expectStatus(page, locale, 'approved');

          const events = history(page, locale);
          await expect(events.getByRole('listitem')).toHaveCount(4);
          await expect(events.getByRole('heading')).toHaveText([
            t.events.created,
            t.events.info_requested,
            t.events.resubmitted,
            t.events.approved,
          ]);
          await expect(
            events.getByText(question, { exact: true }),
          ).toBeVisible();
          await expect(events.getByText(answer, { exact: true })).toBeVisible();
          await expectNoSidewaysScroll(page);
        });
      },
    );

    test(
      `cancels a pending request in ${locale} at ${viewport.width} px`,
      { tag: '@desktop' },
      async ({ page }) => {
        const t = messages[locale];
        const reason = 'The team already has a shared license.';
        await page.setViewportSize(viewport);
        await startDemo(page, locale);
        await createRequest(page, 'Cancelled software', locale);
        // The dialog's confirm button has the same name as this one.
        const trigger = page
          .getByRole('region', { name: t.requestDetail.data, exact: true })
          .getByRole('button', { name: t.actions.cancel, exact: true });

        const kept = await openDialog(page, locale, 'cancel');
        await expectNoSidewaysScroll(page);
        await kept
          .getByRole('button', {
            name: t.actionDialog.keepRequest,
            exact: true,
          })
          .click();
        await expect(kept).toBeHidden();
        await expect(trigger).toBeVisible();
        await expectStatus(page, locale, 'pending_approval');

        const dialog = await openDialog(page, locale, 'cancel');
        await submitDialog(dialog, locale, 'cancel', reason);
        await expectStatus(page, locale, 'cancelled');
        const events = history(page, locale);
        await expect(events.getByRole('listitem')).toHaveCount(2);
        await expect(events.getByRole('heading')).toHaveText([
          t.events.created,
          t.events.cancelled,
        ]);
        await expect(events.getByText(reason, { exact: true })).toBeVisible();
        await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
        await expectNoSidewaysScroll(page);

        await expectStep(page, locale, 2);
        await expect(guideOf(page, locale)).toContainText(
          t.guide.messages.cancelled.replace('{code}', 'FD-0006'),
        );
        await guideOf(page, locale)
          .getByRole('link', { name: t.guide.goToForm, exact: true })
          .click();
        await expect(page).toHaveURL(new RegExp(`${paths[locale].form}$`));
        await expect(
          page.getByRole('textbox', {
            name: t.requestForm.softwareName,
            exact: true,
          }),
        ).toBeVisible();
        await expectNoSidewaysScroll(page);
      },
    );
  }

test(
  'cancelling an approved request empties the IT queue',
  { tag: '@desktop' },
  async ({ page }) => {
    const t = messages.es;
    await startDemo(page);
    await switchIdentity(page, 'it_agent');
    await expect(requestLink(page, 'es', 'FD-0004')).toBeVisible();

    await switchIdentity(page, 'employee');
    await openRequest(page, 'FD-0004');
    const dialog = await openDialog(page, 'es', 'cancel');
    await submitDialog(dialog, 'es', 'cancel');
    await expectStatus(page, 'es', 'cancelled');
    // Leave the detail first: the technician cannot see a cancelled request.
    await page
      .getByRole('link', { name: t.app.backTo.employee, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${paths.es.list}$`));

    await switchIdentity(page, 'it_agent');
    await expect(
      page.getByText(t.queue.emptyAvailable, { exact: true }),
    ).toBeVisible();
    await expect(requestLink(page, 'es', 'FD-0004')).toHaveCount(0);

    await switchIdentity(page, 'employee');
    await page
      .getByRole('combobox', { name: t.requests.statusFilter, exact: true })
      .click();
    await page
      .getByRole('option', { name: t.statuses.cancelled, exact: true })
      .click();
    // The header row and FD-0004.
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
    await expect(requestLink(page, 'es', 'FD-0004')).toBeVisible();
  },
);

test('the inbox tabs fit at 320 px', { tag: '@desktop' }, async ({ page }) => {
  const t = messages.es;
  const width = 320;
  await page.setViewportSize({ width, height: 700 });
  await startDemo(page);
  await switchIdentity(page, 'approver');
  await expect(requestLink(page, 'es', 'FD-0005')).toBeVisible();

  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveText([
    t.inbox.pending,
    t.inbox.waiting,
    t.inbox.decided,
  ]);
  for (const tab of await tabs.all()) {
    await expect(tab).toBeVisible();
    const box = (await tab.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
  await expectNoSidewaysScroll(page);
});
