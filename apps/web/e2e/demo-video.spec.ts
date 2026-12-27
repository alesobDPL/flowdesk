import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { expect, fillNewRequest, messages, paths, test } from './fixtures';

const output = new URL('../demo-video/', import.meta.url);

const visitors = {
  employee: { name: 'Laura Méndez', home: paths.en.list },
  approver: { name: 'Diego Rojas', home: paths.en.approvals },
  it_agent: { name: 'Ana Torres', home: paths.en.queue },
};

test.use({
  viewport: { width: 1280, height: 720 },
  video: { mode: 'on', size: { width: 1280, height: 720 } },
});

test.afterEach(async ({ page, context }, testInfo) => {
  const video = page.video();
  // Closing the context flushes the recording before copying it to a stable path.
  await context.close();
  if (testInfo.status === 'passed' && video) {
    await mkdir(output, { recursive: true });
    await video.saveAs(fileURLToPath(new URL('flowdesk-tour.webm', output)));
  }
});

test('records the English guided tour', { tag: '@video' }, async ({ page }) => {
  test.setTimeout(45_000);
  const t = messages.en;
  // Deliberate reading time for the recording; assertions handle UI readiness.
  const pause = () => page.waitForTimeout(750);
  const approvalComment = 'Approved for the design team.';
  const completionNote = 'Figma access granted manually.';
  const guide = page.getByRole('region', {
    name: t.guide.label,
    exact: true,
  });
  // Brings the guide into the frame and lets it be read before using it.
  const clickInGuide = async (control: Locator) => {
    await control.scrollIntoViewIfNeeded();
    await pause();
    await control.click();
  };
  const switchWithGuide = async (identity: keyof typeof visitors) => {
    const { name, home } = visitors[identity];
    await clickInGuide(
      guide.getByRole('button', {
        name: t.guide.switchTo.replace('{name}', name),
        exact: true,
      }),
    );
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await expect(
      page.getByRole('combobox', { name: t.app.viewingAs, exact: true }),
    ).toContainText(t.app.identities[identity]);
    await expect(
      page.getByRole('link', { name: 'Open request FD-0006', exact: true }),
    ).toBeVisible();
  };
  const openWithGuide = async () => {
    await clickInGuide(
      guide.getByRole('link', {
        name: t.guide.goToRequest.replace('{code}', 'FD-0006'),
        exact: true,
      }),
    );
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'FD-0006',
    );
  };

  await page.goto('/en');
  const start = page.getByRole('button', {
    name: t.welcome.tryDemo,
    exact: true,
  });
  await expect(start).toBeEnabled();
  await pause();
  await start.click();
  await expect(page).toHaveURL(new RegExp(`${paths.en.list}$`));
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(6);
  await pause();

  await fillNewRequest(page, 'Figma', 'en');
  await pause();
  await page
    .getByRole('button', { name: t.requestForm.submit, exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'FD-0006 · Figma', exact: true }),
  ).toBeVisible();
  const status = (name: string) =>
    page.getByRole('main').getByText(name, { exact: true });
  await expect(status(t.statuses.pending_approval)).toBeVisible();

  await switchWithGuide('approver');
  await openWithGuide();
  await expect(status(t.statuses.pending_approval)).toBeVisible();
  // The approver's three buttons start below the fold at this size.
  await page
    .getByRole('region', { name: t.requestDetail.actions, exact: true })
    .scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('button', { name: t.actions.request_info, exact: true }),
  ).toBeInViewport({ ratio: 0.99 });
  await pause();
  await page
    .getByRole('button', { name: t.actions.approve, exact: true })
    .click();
  const approval = page.getByRole('dialog', {
    name: t.actions.approve,
    exact: true,
  });
  await approval
    .getByLabel(t.actionDialog.labels.approve, { exact: true })
    .fill(approvalComment);
  await pause();
  await approval
    .getByRole('button', { name: t.actions.approve, exact: true })
    .click();
  await expect(approval).toBeHidden();
  await expect(status(t.statuses.approved)).toBeVisible();

  await switchWithGuide('it_agent');
  await openWithGuide();
  await expect(status(t.statuses.approved)).toBeVisible();
  await pause();
  await page
    .getByRole('button', { name: t.actions.assign, exact: true })
    .click();
  await expect(status(t.statuses.in_progress)).toBeVisible();
  await pause();
  await page
    .getByRole('button', { name: t.actions.complete, exact: true })
    .click();
  const completion = page.getByRole('dialog', {
    name: t.actions.complete,
    exact: true,
  });
  await completion
    .getByLabel(t.actionDialog.labels.complete, { exact: true })
    .fill(completionNote);
  await pause();
  await completion
    .getByRole('button', { name: t.actions.complete, exact: true })
    .click();
  await expect(completion).toBeHidden();
  await expect(status(t.statuses.completed)).toBeVisible();

  await switchWithGuide('employee');
  await openWithGuide();
  await expect(status(t.statuses.completed)).toBeVisible();
  await pause();
  const history = page.getByRole('list', { name: t.timeline.title });
  await expect(history.getByRole('heading')).toHaveText([
    t.events.created,
    t.events.approved,
    t.events.assigned,
    t.events.completed,
  ]);
  await history.getByRole('listitem').first().scrollIntoViewIfNeeded();
  await pause();
  await history
    .getByText(approvalComment, { exact: true })
    .scrollIntoViewIfNeeded();
  await pause();
  await history.getByRole('listitem').last().scrollIntoViewIfNeeded();
  await expect(
    history.getByText(completionNote, { exact: true }),
  ).toBeInViewport();
  await pause();
});
