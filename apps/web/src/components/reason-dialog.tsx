'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { actionForms, type DialogAction } from '../lib/action-forms';
import { fieldErrorKey } from '../lib/error-messages';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

const appearance: Record<
  DialogAction,
  {
    dismiss: 'app.cancel' | 'actionDialog.keepRequest';
    confirm: 'default' | 'destructive';
    credentialsNotice: boolean;
  }
> = {
  approve: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: false,
  },
  request_info: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: true,
  },
  reject: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: false,
  },
  release: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: false,
  },
  complete: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: false,
  },
  resubmit: {
    dismiss: 'app.cancel',
    confirm: 'default',
    credentialsNotice: true,
  },
  // "Cancel" would be ambiguous next to "Cancel request".
  cancel: {
    dismiss: 'actionDialog.keepRequest',
    confirm: 'destructive',
    credentialsNotice: false,
  },
};

export function ReasonDialog({
  mode,
  question,
  onConfirm,
  pending,
}: {
  mode: DialogAction;
  question?: string | null;
  onConfirm: (body: Record<string, string | null>) => void;
  pending: boolean;
}) {
  const id = useId();
  const t = useTranslations();
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const { required, parse } = actionForms[mode];
  const { dismiss, confirm, credentialsNotice } = appearance[mode];
  const result = parse(text);
  const error = touched && 'error' in result ? result.error : null;
  const describedBy = [
    question ? `${id}-question` : null,
    `${id}-hint`,
    credentialsNotice ? `${id}-credentials` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <DialogContent
      // A long question must not push the buttons off a small screen.
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      showCloseButton={!pending}
      onEscapeKeyDown={(event) => {
        if (pending) event.preventDefault();
      }}
      onPointerDownOutside={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t(`actions.${mode}`)}</DialogTitle>
        <DialogDescription>
          {t(`actionDialog.descriptions.${mode}`)}
        </DialogDescription>
      </DialogHeader>
      <form
        className="min-w-0 space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending && 'body' in result) onConfirm(result.body);
        }}
      >
        {question && (
          <div
            id={`${id}-question`}
            className="space-y-1 rounded-md bg-primary-soft p-3 text-sm [overflow-wrap:anywhere] text-foreground-secondary"
          >
            <p className="font-semibold">{t('requestDetail.question')}</p>
            <p className="whitespace-pre-wrap">{question}</p>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor={id} className="font-semibold">
            {t(`actionDialog.labels.${mode}`)}
          </Label>
          <Textarea
            id={id}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setTouched(true);
            }}
            onBlur={() => setTouched(true)}
            disabled={pending}
            aria-required={required}
            aria-invalid={error !== null}
            aria-describedby={describedBy}
          />
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {t(
              required
                ? 'actionDialog.requiredHint'
                : 'actionDialog.optionalHint',
            )}
          </p>
          {credentialsNotice && (
            <p
              id={`${id}-credentials`}
              className="text-sm text-muted-foreground"
            >
              {t('requestForm.credentialsNotice')}
            </p>
          )}
          {error && (
            <p id={`${id}-error`} className="text-sm text-destructive">
              {t(fieldErrorKey(error))}
            </p>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              {t(dismiss)}
            </Button>
          </DialogClose>
          <Button
            type="submit"
            variant={confirm}
            disabled={pending || !('body' in result)}
            aria-busy={pending}
          >
            {t(pending ? 'actions.saving' : `actions.${mode}`)}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
