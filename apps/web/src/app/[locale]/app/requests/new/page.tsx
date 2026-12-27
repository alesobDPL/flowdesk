'use client';

import { useTranslations } from 'next-intl';
import { RequestForm } from '../../../../../components/request-form';
import { PageHeader } from '../../../../../components/page-header';
import { BackLink } from '../../../../../components/back-link';
import { Button } from '../../../../../components/ui/button';
import { Card, CardContent } from '../../../../../components/ui/card';
import { useSession } from '../../../../../lib/queries';
import { Link } from '../../../../../i18n/navigation';
import { homePathFor } from '../../../../../lib/app-routing';

export default function NewRequestPage() {
  const t = useTranslations();
  const session = useSession();
  if (!session.data) return <p role="status">{t('common.loading')}</p>;
  if (
    session.data.activeIdentity !== 'employee' ||
    !session.data.roles.includes('requester')
  )
    return (
      <Card className="max-w-2xl">
        <CardContent className="space-y-4 pt-6">
          <p role="alert">{t('errors.FORBIDDEN')}</p>
          <Button asChild>
            <Link href={homePathFor(session.data.activeIdentity)}>
              {t(`app.goTo.${session.data.activeIdentity}`)}
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink />
        <PageHeader
          title={t('requestForm.title')}
          description={t('app.subtitles.newRequest')}
        />
      </div>
      <RequestForm />
    </div>
  );
}
