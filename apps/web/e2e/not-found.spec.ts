import { expect, messages, test } from './fixtures';

for (const { path, locale } of [
  { path: '/es/no-existe', locale: 'es' },
  { path: '/en/nope', locale: 'en' },
  { path: '/es/app/no-existe', locale: 'es' },
  { path: '/es/app/solicitudes/x/y', locale: 'es' },
] as const) {
  test(
    `${path} shows a localized 404`,
    { tag: '@desktop' },
    async ({ page }) => {
      const t = messages[locale].notFound;

      const response = await page.goto(path);

      expect(response?.status()).toBe(404);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page).toHaveTitle(t.metaTitle);
      await expect(
        page.getByRole('heading', { level: 1, name: t.title, exact: true }),
      ).toBeVisible();
      await page.getByRole('link', { name: t.home, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
    },
  );
}

test(
  'language selector leaves the 404 for the home page',
  { tag: '@desktop' },
  async ({ page }) => {
    await page.goto('/es/no-existe');
    await page
      .getByRole('combobox', {
        name: messages.es.common.language,
        exact: true,
      })
      .click();
    await page
      .getByRole('option', { name: messages.es.common.english, exact: true })
      .click();

    await expect(page).toHaveURL(/\/en$/);
    await expect(
      page.getByRole('button', {
        name: messages.en.welcome.tryDemo,
        exact: true,
      }),
    ).toBeVisible();
  },
);
