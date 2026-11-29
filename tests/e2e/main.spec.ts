import { expect, test } from '@playwright/test';

test('подбирает, сохраняет, пересчитывает и возвращается к шагу после перезагрузки', async ({ page }) => {
  const externalRequests: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') return route.continue();
    externalRequests.push(url.href);
    return route.abort();
  });

  await page.goto('/start');
  await page.getByRole('button', { name: 'Старт' }).click();
  await page.getByRole('textbox', { name: 'Другие продукты' }).fill('Безглютеновая смесь King Arthur All-Purpose, растительное масло');
  await page.getByRole('button', { name: 'Подобрать рецепт' }).click();
  await expect(page.getByRole('heading', { name: /безглютеновые блины King Arthur/i })).toBeInViewport();
  await expect(page.getByText('Не испытано приготовлением командой приложения', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gluten-Free Pancakes or Waffles' })).toHaveAttribute(
    'href', 'https://www.kingarthurbaking.com/recipes/gluten-free-pancakes-or-waffles-recipe'
  );
  await page.getByRole('button', { name: 'Сохранить рецепт' }).click();
  await expect(page.getByRole('status')).toHaveText('Рецепт сохранён.');

  await page.getByRole('button', { name: 'Пересчитать' }).click();
  await page.getByRole('textbox', { name: 'Новый выход, порции' }).fill('8');
  await page.getByRole('button', { name: 'Рассчитать' }).click();
  await expect(page.getByText('182 г', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Сохранить пересчёт' }).click();

  await page.getByRole('button', { name: 'Готовить по шагам' }).click();
  await expect(page.getByRole('heading', { name: 'Смешать тесто' })).toBeVisible();
  await expect(page.getByText('182 г', { exact: true })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Разрыхлитель' })).toContainText('0,75 ч. л.');
  await expect(page.getByRole('listitem').filter({ hasText: 'Соль' })).toContainText('0,38 ч. л.');
  await page.getByRole('button', { name: 'Шаг готов, дальше' }).click();
  await expect(page.getByRole('heading', { name: 'Испечь блины' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Испечь блины' })).toBeVisible();
  await page.getByRole('button', { name: 'Предыдущий шаг' }).click();
  await expect(page.getByRole('heading', { name: 'Смешать тесто' })).toBeVisible();
  await page.getByRole('button', { name: 'Начало', exact: true }).click();
  await page.reload();
  const recent = page.getByRole('button', { name: /Последний сохранённый рецепт/ });
  await expect(recent).toContainText('8 порц.');
  await recent.click();
  await expect(page.getByRole('heading', { name: /безглютеновые блины King Arthur/i })).toBeInViewport();
  await expect(page.getByText('182 г', { exact: true })).toBeVisible();
  expect(externalRequests).toEqual([]);
});

test('ведёт с клавиатуры на узком экране в тёмной теме с увеличенным шрифтом', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Перейти к содержимому' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const start = page.getByRole('button', { name: 'Старт' });
  await expect(start).toBeFocused();
  const target = await start.boundingBox();
  expect(target?.width).toBeGreaterThanOrEqual(24);
  expect(target?.height).toBeGreaterThanOrEqual(24);
  const focusStyle = await start.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(focusStyle).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Подбор рецепта' })).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const contrast = await page.evaluate(() => {
    function luminance(color: string) {
      const channels = color.match(/\d+/g)?.slice(0, 3).map((value) => {
        const normalized = Number(value) / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      }) ?? [0, 0, 0];
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }
    const style = getComputedStyle(document.body);
    const foreground = luminance(style.color);
    const background = luminance(style.backgroundColor);
    return { background, ratio: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05) };
  });
  expect(contrast.background).toBeLessThan(0.1);
  expect(contrast.ratio).toBeGreaterThanOrEqual(4.5);
});

test('восстанавливает состояние отдельно от версий и удаляет только после подтверждения', async ({ page }) => {
  await page.goto('/start');
  await page.getByRole('button', { name: 'Старт' }).click();
  await page.getByRole('textbox', { name: 'Другие продукты' }).fill('Безглютеновая смесь King Arthur All-Purpose, растительное масло');
  await page.getByRole('button', { name: 'Подобрать рецепт' }).click();
  await page.getByRole('button', { name: 'Сохранить рецепт' }).click();
  await page.evaluate(() => localStorage.setItem('gf-demo:app-view:v1', '{'));
  await page.reload();
  await expect(page.getByRole('alert')).toHaveText(/не удалось прочитать состояние приложения/i);
  await page.getByRole('button', { name: 'Восстановить состояние приложения' }).click();
  const recipesTab = page.getByRole('button', { name: 'Рецепты', exact: true });
  await recipesTab.click();
  await expect(recipesTab).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Сохранённые рецепты', exact: true })).toBeVisible();
  const remove = page.getByRole('button', { name: 'Удалить', exact: true });
  await remove.click();
  const confirm = page.getByRole('alertdialog', { name: 'Удалить рецепт?' });
  await expect(confirm).toHaveText(/безглютеновые блины King Arthur/i);
  await confirm.getByRole('button', { name: 'Отмена' }).click();
  await expect(remove).toBeFocused({ timeout: 2000 });
  await expect(page.getByRole('heading', { name: /безглютеновые блины King Arthur/i })).toBeVisible();
  await remove.click();
  await confirm.getByRole('button', { name: 'Удалить рецепт' }).click();
  await expect(page.getByRole('heading', { name: 'Здесь появятся твои рецепты' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Здесь появятся твои рецепты' })).toBeVisible();
  await page.getByRole('button', { name: 'Начало', exact: true }).click();
  await expect(page.getByRole('button', { name: /Последний сохранённый рецепт/ })).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Подрумяненная фугасса/ })).toBeVisible();
});
