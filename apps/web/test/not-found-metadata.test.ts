import { createTranslator } from 'next-intl';
import { expect, it, vi } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';
import { generateMetadata } from '../src/app/[locale]/[...rest]/page';

vi.mock('next-intl/server', () => ({
  getTranslations: ({ locale }: { locale: 'en' | 'es' }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: locale === 'es' ? es : en,
        namespace: 'notFound',
      }),
    ),
}));

it.each([
  { locale: 'es', title: es.notFound.metaTitle },
  { locale: 'en', title: en.notFound.metaTitle },
  { locale: 'x.png', title: en.notFound.metaTitle },
])(
  'titles the 404 from the $locale path segment',
  async ({ locale, title }) => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale }),
    });
    expect(metadata.title).toBe(title);
  },
);
