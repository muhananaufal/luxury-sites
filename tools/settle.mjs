// Brings a freshly loaded page to a measurable state: the reference registers some font faces
// (its script face) only from a stylesheet that arrives after the first scroll, so measuring
// right after load silently uses fallback fonts. Scrolls down and back, then waits for fonts.
export const settle = async (page) => {
  await page.waitForTimeout(2500);
  const { width, height } = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(50); }
  await page.waitForTimeout(1500);
  await page.mouse.wheel(0, -100000);
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].filter((f) => f.status === 'loading').map((f) => f.loaded.catch(() => null)));
  });
  await page.waitForTimeout(500);
};
