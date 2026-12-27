import type { Metadata } from 'next';
import { SearchXIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { PublicHeader } from '../../components/public-header';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Link } from '../../i18n/navigation';

// not-found files get no params. Without an explicit locale, next-intl uses the
// one set by the layout or, on a real 404, the header added by the proxy.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFound');
  return { title: t('metaTitle') };
}

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <div className="flex min-h-svh flex-col">
      <PublicHeader href="/" />
      <main
        id="main"
        tabIndex={-1}
        className="relative isolate flex flex-1 items-center justify-center px-6 py-16 outline-none sm:px-10"
      >
        <div
          aria-hidden="true"
          className="public-dot-grid pointer-events-none absolute inset-0 -z-10"
        />
        <Card className="w-full max-w-xl rounded-xl p-6 shadow-hero sm:p-10">
          <section aria-labelledby="not-found-title">
            <span className="mb-8 flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
              <SearchXIcon className="size-7" aria-hidden="true" />
            </span>
            <h1
              id="not-found-title"
              className="text-2xl leading-8 font-bold tracking-[-0.01em]"
            >
              {t('title')}
            </h1>
            <p className="mt-6 mb-8 text-lg leading-relaxed text-muted-foreground">
              {t('description')}
            </p>
            <Button asChild size="lg">
              <Link href="/">{t('home')}</Link>
            </Button>
          </section>
        </Card>
      </main>
    </div>
  );
}
