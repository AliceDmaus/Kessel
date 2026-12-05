/**
 * The consumption routes, split out of `$lib/api` to keep that file within its line limit: each
 * appliance's recorded runs, and which Home Assistant meter and price they are measured with.
 */

import type { ConsumptionSettings, Run } from '$lib/api-types';
import { apiUrl, type AuthHeaders, type FetchLike, jsonPost, readJson } from '$lib/api-http';
import type { ApiClient } from '$lib/api';

export function consumptionRoutes(
  doFetch: FetchLike,
  authHeaders: AuthHeaders,
): Pick<ApiClient, 'runs' | 'consumption' | 'saveConsumption'> {
  return {
    runs: async (slug) =>
      readJson<Run[]>(await doFetch(apiUrl(`/devices/${encodeURIComponent(slug)}/runs`))),

    consumption: async () => readJson<ConsumptionSettings>(await doFetch(apiUrl('/consumption'))),

    saveConsumption: async (settings) =>
      readJson<ConsumptionSettings>(
        await doFetch(apiUrl('/consumption'), {
          ...jsonPost(settings, authHeaders('application/json')),
          method: 'PUT',
        }),
      ),
  };
}
