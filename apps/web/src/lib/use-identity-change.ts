'use client';

import {
  useIsMutating,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query';
import type { DemoIdentity } from '@flowdesk/shared';
import { useRouter } from '../i18n/navigation';
import type { ApiClientError } from './api-client';
import { homePathFor } from './app-routing';
import { useSwitchIdentity } from './queries';

const filters = { mutationKey: ['switch-identity'] };

// Shared by every control that changes identity, so they lock together.
export function useIdentityChange(): {
  change: (identity: DemoIdentity) => void;
  switching: boolean;
  error: ApiClientError | null;
} {
  const router = useRouter();
  const client = useQueryClient();
  const mutation = useSwitchIdentity();
  const switching = useIsMutating(filters) > 0;
  // Errors of every change, oldest first: only the latest one is still current.
  const latest = useMutationState({
    filters,
    select: ({ state }) => state.error,
  }).at(-1);
  return {
    change: (identity) => {
      // Read the cache, not the render: a second click can beat the re-render.
      if (client.isMutating(filters) > 0) return;
      mutation.mutate(identity, {
        onSuccess: () => router.replace(homePathFor(identity)),
      });
    },
    switching,
    // A later change from another control makes this control's error stale.
    error: mutation.error === latest ? mutation.error : null,
  };
}
