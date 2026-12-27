import {
  approveSchema,
  cancelSchema,
  completeSchema,
  rejectSchema,
  releaseSchema,
  requestInfoSchema,
  resubmitSchema,
} from '@flowdesk/shared';
import type { RequestAction } from '@flowdesk/shared';

export type DialogAction = Exclude<RequestAction, 'assign'>;

type ActionBody = Record<string, string | null>;

type BodySchema = {
  safeParse: (
    input: unknown,
  ) =>
    | { success: true; data: ActionBody }
    | { success: false; error: { issues: { message: string }[] } };
};

type ActionForm = {
  required: boolean;
  parse: (text: string) => { body: ActionBody } | { error: string };
};

function actionForm(
  field: string,
  required: boolean,
  schema: BodySchema,
): ActionForm {
  return {
    required,
    parse: (text) => {
      const result = schema.safeParse({ [field]: text });
      return result.success
        ? { body: result.data }
        : { error: result.error.issues[0]?.message ?? 'required' };
    },
  };
}

export const actionForms: Record<DialogAction, ActionForm> = {
  approve: actionForm('comment', false, approveSchema),
  request_info: actionForm('message', true, requestInfoSchema),
  reject: actionForm('reason', true, rejectSchema),
  release: actionForm('reason', true, releaseSchema),
  complete: actionForm('note', false, completeSchema),
  resubmit: actionForm('message', true, resubmitSchema),
  cancel: actionForm('reason', false, cancelSchema),
};
