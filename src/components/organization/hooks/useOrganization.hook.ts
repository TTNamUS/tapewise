import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { listOrganization } from '../../../services/desktop/organization.service';
import { organizationStore } from '../../../stores/organization.store';
import type { Organization } from '../../../types/desktop';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

/** Shared folders/tags data (loaded on mount) plus a runner that applies a mutation's result. */
export const useOrganization = () => {
  const busy = useSignal(false);
  const error = useSignal<string | null>(null);

  useEffect(() => {
    listOrganization()
      .then((organization) => {
        organizationStore.data.value = organization;
      })
      .catch(() => {
        organizationStore.data.value = { folders: [], recordings: [] };
      });
  }, []);

  const run = async (task: () => Promise<Organization>): Promise<boolean> => {
    busy.value = true;
    error.value = null;

    try {
      organizationStore.data.value = await task();

      return true;
    } catch (failure) {
      error.value = errorMessage(failure, 'Unable to update folders and tags');

      return false;
    } finally {
      busy.value = false;
    }
  };

  return { data: organizationStore.data.value, busy: busy.value, error: error.value, run };
};

export type OrganizationModel = ReturnType<typeof useOrganization>;
