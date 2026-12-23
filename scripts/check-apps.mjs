// Read-only post-release check. Pages deploys independently from the homepage.
import { readFile } from 'node:fs/promises';
import { PROJECTS, TOOLS } from '../data/projects.mjs';
import { tags } from './verify-site.mjs';

const sharedCSS = await readFile(new URL('../assets/portfolio-system.css', import.meta.url));
async function download(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (response.status !== 200) throw new Error(`${url} returned ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const apps = [...TOOLS, ...PROJECTS];
async function check(app) {
  const { id, demo, source } = app;
  const firebase = TOOLS.includes(app);
  const root = new URL(demo.url);
  const host = firebase ? 'elliottbarnes.ca' : 'elliottbarnes.github.io';
  if (root.href !== `https://${host}/${id}/`) throw new Error('Unexpected demo URL');
  const body = await download(root);
  const elements = tags(body.toString());
  const links = elements.filter(t => t.name === 'a').map(t => t.attrs.get('href'));
  for (const href of [source, `https://elliottbarnes.ca/#${id}`]) {
    if (!links.includes(href)) throw new Error(`Missing link to ${href}`);
  }
  const canonical = elements.find(t => t.name === 'link' && t.attrs.get('rel') === 'canonical');
  if (canonical?.attrs.get('href') !== demo.url) throw new Error('Missing or incorrect canonical URL');
  if (firebase) {
    const bytes = await readFile(new URL(`../${id}/index.html`, import.meta.url));
    if (!body.equals(bytes)) throw new Error('Directory URL does not match the reviewed application');
    return;
  }
  for (const [tag, attribute, file, bytes] of [
    ['link', 'href', 'portfolio-system.css', sharedCSS],
    ['img', 'src', 'stamp.png', await readFile(new URL(`../assets/stamps/${id}.png`, import.meta.url))],
  ]) {
    const url = elements.filter(t => t.name === tag && t.attrs.has(attribute))
      .map(t => new URL(t.attrs.get(attribute), root))
      .find(url => url.href.startsWith(root.href) && url.pathname.endsWith('/' + file));
    if (!url || !(await download(url)).equals(bytes)) throw new Error(`Missing or stale ${file}`);
  }
}

const results = await Promise.allSettled(apps.map(check));
for (const [i, result] of results.entries()) {
  const failed = result.status === 'rejected';
  console.log(apps[i].id, failed ? result.reason.message : 'OK');
  if (failed) process.exitCode = 1;
}
