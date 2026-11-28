import { type Signal, signal } from '@preact/signals';
import type { Organization } from '../types/desktop';

interface OrganizationStore {
  data: Signal<Organization>;
}

export const organizationStore: OrganizationStore = {
  data: signal<Organization>({ folders: [], recordings: [] })
};
