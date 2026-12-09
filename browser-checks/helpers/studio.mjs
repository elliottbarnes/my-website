// Follow the release-specific studio URL from the index, including in historical previews.
export async function openStudio(page, hash = '', base = '/') {
  await page.goto(base);
  const link = page.locator('[data-studio]');
  if (await link.count()) {
    await page.goto(new URL(await link.getAttribute('href'), page.url()).href + hash);
  } else if (hash) {
    await page.goto(new URL(hash, page.url()).href);
  }
}
