/** The preset card's own words (`presets.*` keys only). */
import { t } from './i18n.svelte';
import type { MessageKey } from './i18n/en';

export function presetText(
  key: Extract<MessageKey, `presets.${string}`>,
  params?: Record<string, string | number>,
): string {
  return t(key, params);
}
