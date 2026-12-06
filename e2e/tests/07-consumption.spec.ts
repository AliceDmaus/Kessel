import { expect, test } from '../support/fixtures.ts';

test('the price is saved in Settings and the device page shows its history', async ({
  page,
  device,
}) => {
  await page.goto('/#/config');
  const form = page.getByTestId('consumption-settings');
  // Every appliance that runs programmes gets a meter choice; the simulated dishwasher does.
  await expect(
    form.locator(`[data-testid="consumption-meter"][data-slug="${device}"]`),
  ).toBeVisible();
  // A decimal comma is a price like any other.
  await form.getByTestId('consumption-price').fill('0,30');
  await form.getByTestId('consumption-save').click();
  await expect(form.getByText(/saved/iu)).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('consumption-price')).toHaveValue('0,30');

  // No run has ended on the simulator, so the history says so.
  await page.goto(`/#/devices/${device}`);
  await page.getByTestId('tab-info').click();
  await expect(page.getByTestId('runs')).toContainText(/no runs/iu);
});
