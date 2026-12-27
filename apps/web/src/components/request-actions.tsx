'use client';

import { useEffect, useRef, useState } from 'react';
import type { RequestAction, RequestDetail } from '@flowdesk/shared';
import { notifyManager } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRequestAction } from '../lib/queries';
import { ApiClientError } from '../lib/api-client';
import type { DialogAction } from '../lib/action-forms';
import { errorMessageKey } from '../lib/error-messages';
import { latestQuestion } from '../lib/question';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { ReasonDialog } from './reason-dialog';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

type Props = { request: RequestDetail; onTriggerGone?: () => void };

const variants: Record<
  RequestAction,
  'default' | 'outline' | 'destructive' | 'ghost'
> = {
  approve: 'default',
  request_info: 'outline',
  reject: 'destructive',
  assign: 'default',
  release: 'default',
  complete: 'default',
  resubmit: 'default',
  cancel: 'ghost',
};

// Sending, dialog and focus handling shared by both groups of buttons.
function useActionControl({ request, onTriggerGone }: Props) {
  const t = useTranslations();
  const mutation = useRequestAction(request.id);
  const [mode, setMode] = useState<DialogAction | null>(null);
  // Counts the moments after which the focus has to be placed again.
  const [focusDue, setFocusDue] = useState(0);
  const focusDone = useRef(0);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const running = useRef(false);

  useEffect(() => {
    if (focusDue === focusDone.current) return;
    focusDone.current = focusDue;
    if (trigger.current?.isConnected) trigger.current.focus();
    else onTriggerGone?.();
  }, [focusDue, onTriggerGone]);

  const close = () => {
    setMode(null);
    setFocusDue((due) => due + 1);
  };

  const perform = async (
    action: RequestAction,
    body: Record<string, string | null>,
  ) => {
    if (running.current) return;
    running.current = true;
    try {
      await mutation.mutateAsync({ action, body });
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.status === 409)
        toast.info(t('actions.changed'));
    }
    // The mutation settles before React Query has told the page about the
    // reload. Queue behind that notice, so the buttons on screen are current.
    await new Promise<void>((resolve) => notifyManager.schedule(resolve));
    running.current = false;
    close();
  };

  const start = (action: RequestAction, button: HTMLButtonElement) => {
    trigger.current = button;
    if (action === 'assign') {
      void perform('assign', {});
      return;
    }
    mutation.reset();
    setMode(action);
  };

  const error =
    mutation.isError && mutation.error.status !== 409 ? (
      <p role="alert" className="text-sm text-destructive">
        {t(errorMessageKey(mutation.error.code ?? 'INTERNAL_ERROR'))}
      </p>
    ) : null;

  const dialog = (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) close();
      }}
    >
      {mode && (
        <ReasonDialog
          key={mode}
          mode={mode}
          question={
            mode === 'resubmit'
              ? latestQuestion(request.events)?.question.note
              : null
          }
          pending={mutation.isPending}
          onConfirm={(body) => {
            void perform(mode, body);
          }}
        />
      )}
    </Dialog>
  );

  return {
    pending: mutation.isPending,
    open: mode !== null,
    start,
    error,
    dialog,
  };
}

export function RequestActions(props: Props) {
  const t = useTranslations();
  const { pending, open, start, error, dialog } = useActionControl(props);
  // Cancelling lives apart, in CancelRequest.
  const actions = props.request.allowedActions.filter(
    (action) => action !== 'cancel',
  );
  const showActions = actions.length > 0 || error !== null;
  if (!showActions && !open) return null;

  return (
    <>
      {showActions && (
        <Card
          role="region"
          aria-labelledby="request-actions"
          className="order-1 min-w-0"
        >
          <CardHeader>
            <CardTitle id="request-actions">
              {t('requestDetail.actions')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-3">
              {actions.map((action) => (
                <Button
                  key={action}
                  variant={variants[action]}
                  disabled={pending}
                  aria-busy={pending}
                  onClick={(event) => start(action, event.currentTarget)}
                >
                  {t(`actions.${action}`)}
                </Button>
              ))}
            </div>
            {error}
          </CardContent>
        </Card>
      )}
      {dialog}
    </>
  );
}

export function CancelRequest(props: Props) {
  const t = useTranslations();
  const { pending, open, start, error, dialog } = useActionControl(props);
  const allowed = props.request.allowedActions.includes('cancel');
  const visible = allowed || error !== null;
  if (!visible && !open) return null;

  return (
    <>
      {visible && (
        <div className="mt-5 flex flex-col items-start gap-2">
          {allowed && (
            <Button
              variant={variants.cancel}
              disabled={pending}
              aria-busy={pending}
              onClick={(event) => start('cancel', event.currentTarget)}
            >
              {t('actions.cancel')}
            </Button>
          )}
          {error}
        </div>
      )}
      {dialog}
    </>
  );
}
