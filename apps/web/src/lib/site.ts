import type { Metadata } from 'next';
import type { Locale } from '@flowdesk/shared';

export const SITE_ORIGIN = 'https://flowdesk.alejandrosobarzo.cl';

const openGraphLocales: Record<Locale, string> = { es: 'es_CL', en: 'en_US' };

export function siteMetadata(
  locale: Locale,
  text: { title: string; description: string; imageAlt: string },
): Metadata {
  const { title, description, imageAlt } = text;
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      siteName: 'FlowDesk',
      // Inner screens need a session, so every page shares the home.
      url: `${SITE_ORIGIN}/${locale}`,
      locale: openGraphLocales[locale],
      images: [
        { url: `/og-${locale}.png`, width: 1200, height: 630, alt: imageAlt },
      ],
    },
    twitter: { card: 'summary_large_image' },
  };
}
