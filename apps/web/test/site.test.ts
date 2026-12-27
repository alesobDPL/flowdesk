import { expect, it } from 'vitest';
import { SITE_ORIGIN, siteMetadata } from '../src/lib/site';

const text = {
  title: 'A title',
  description: 'A description',
  imageAlt: 'What the image shows',
};

it('uses the public domain', () => {
  expect(SITE_ORIGIN).toBe('https://flowdesk.alejandrosobarzo.cl');
});

it.each([
  { locale: 'es', ogLocale: 'es_CL' },
  { locale: 'en', ogLocale: 'en_US' },
] as const)(
  'describes the $locale home for link previews',
  ({ locale, ogLocale }) => {
    const metadata = siteMetadata(locale, text);

    expect(metadata.title).toBe(text.title);
    expect(metadata.description).toBe(text.description);
    expect(String(metadata.metadataBase)).toBe(`${SITE_ORIGIN}/`);
    expect(metadata.openGraph).toEqual({
      title: text.title,
      description: text.description,
      type: 'website',
      siteName: 'FlowDesk',
      url: `${SITE_ORIGIN}/${locale}`,
      locale: ogLocale,
      images: [
        {
          url: `/og-${locale}.png`,
          width: 1200,
          height: 630,
          alt: text.imageAlt,
        },
      ],
    });
    expect(metadata.twitter).toEqual({ card: 'summary_large_image' });
  },
);
