import { expect, it } from 'vitest';
import {
  approveSchema,
  buildCreateRequestSchema,
  cancelSchema,
  completeSchema,
  listQuerySchema,
  rejectSchema,
  releaseSchema,
  requestInfoSchema,
  resubmitSchema,
} from '../src/schemas.js';

const createSchema = buildCreateRequestSchema('2026-11-22');
const createInput = {
  softwareName: 'Figma',
  accessLevel: 'other',
  accessDetail: 'Design access',
  justification: 'I need to edit the team designs.',
};

const cases = [
  {
    name: 'create softwareName',
    schema: createSchema,
    input: createInput,
    field: 'softwareName',
  },
  {
    name: 'create justification',
    schema: createSchema,
    input: createInput,
    field: 'justification',
  },
  {
    name: 'create comments',
    schema: createSchema,
    input: createInput,
    field: 'comments',
  },
  {
    name: 'create accessDetail',
    schema: createSchema,
    input: createInput,
    field: 'accessDetail',
  },
  {
    name: 'approve comment',
    schema: approveSchema,
    input: {},
    field: 'comment',
  },
  { name: 'reject reason', schema: rejectSchema, input: {}, field: 'reason' },
  { name: 'release reason', schema: releaseSchema, input: {}, field: 'reason' },
  { name: 'complete note', schema: completeSchema, input: {}, field: 'note' },
  {
    name: 'request_info message',
    schema: requestInfoSchema,
    input: {},
    field: 'message',
  },
  {
    name: 'resubmit message',
    schema: resubmitSchema,
    input: {},
    field: 'message',
  },
  { name: 'cancel reason', schema: cancelSchema, input: {}, field: 'reason' },
  {
    name: 'list q',
    schema: listQuerySchema,
    input: { view: 'mine' },
    field: 'q',
  },
];

it.each(cases)('rejects U+0000 in $name', ({ schema, input, field }) => {
  expect(
    schema.safeParse({ ...input, [field]: 'Team\u0000design access' }).success,
  ).toBe(false);
});

it.each(cases)(
  'accepts a newline, tab, and emoji in $name',
  ({ schema, input, field }) => {
    expect(
      schema.safeParse({ ...input, [field]: 'Team\n\t🎨design access' })
        .success,
    ).toBe(true);
  },
);

it('accepts null in optional text fields', () => {
  expect(
    createSchema.safeParse({
      ...createInput,
      accessLevel: 'edit',
      accessDetail: null,
      comments: null,
    }).success,
  ).toBe(true);
  expect(approveSchema.safeParse({ comment: null }).success).toBe(true);
  expect(completeSchema.safeParse({ note: null }).success).toBe(true);
  expect(cancelSchema.safeParse({ reason: null }).success).toBe(true);
});
