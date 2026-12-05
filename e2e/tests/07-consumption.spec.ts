import { expect, test } from '../support/fixtures.ts';

test('the meters are saved in Settings and the device page shows its history', async ({
  page,
  device,
}) => {
  await page.goto('/#/config');
  const form = page.getByTestId('consumption-settings');
  await form.getByTestId('consumption-price').fill('input_number.price_per_kwh');
  await form
    .locator(`[data-testid="consumption-meter"][data-slug="${device}"]`)
    .fill('sensor.dishwasher_plug_energy');
  await form.getByTestId('consumption-save').click();
  await expect(form.getByText(/saved/iu)).toBeVisible();

  // Stored: a reload shows the same entities.
  await page.reload();
  await expect(
    page.locator(`[data-testid="consumption-meter"][data-slug="${device}"]`),
  ).toHaveValue('sensor.dishwasher_plug_energy');

  // No run has ended on the simulator, so the history says so.
  await page.goto(`/#/devices/${device}`);
  await expect(page.getByTestId('runs')).toContainText(/no runs/iu);
});
