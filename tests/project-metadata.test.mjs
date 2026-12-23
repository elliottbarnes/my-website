import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { HOME_PROJECTS, PROJECTS, FEATURED_PROJECT_ID, TOOLS } from "../data/projects.mjs";
import { renderIndex, renderProjects } from "../scripts/generate-projects.mjs";

const html = await readFile(new URL("../studio.html", import.meta.url), "utf8");

test("checked-in project HTML matches the manifest and generation is idempotent", () => {
  const generated = renderProjects(html);
  assert.equal(generated, html, "run node scripts/generate-projects.mjs after changing project metadata");
  assert.equal(renderProjects(generated), generated);
  assert.ok(generated.includes(`data-enter href="#${FEATURED_PROJECT_ID}"`));
  assert.doesNotMatch(generated, /github-stat|Public GitHub snapshot/);
  const title = generated.match(/<h1 id="entrance-title">(.+?)<\/h1>/)?.[1];
  assert.equal(title?.replace(/<[^>]+>/g, ""), "Interactive Studio");
  assert.match(generated, /Type a little code\. Follow a signal\. See what happens inside\./);
});

test("each static project has one panel, selector, radar signal, command and valid outbound actions", () => {
  for (const project of PROJECTS) {
    for (const attribute of ["data-panel", "data-select", "data-radar-route", "data-command", "data-demo", "data-source"]) {
      assert.equal(html.split(`${attribute}="${project.id}"`).length - 1, 1, `${attribute}: ${project.id}`);
    }
    assert.ok(html.includes(`href="#${project.id}"`));
    assert.ok(html.includes(`href="${project.demo.url}"`));
    assert.ok(html.includes(`href="${project.source}"`));
    assert.ok(html.includes(`data-project-search="${project.search}"`));
  }
});

test("a metadata edit reaches every generated surface while preserving handwritten content", () => {
  const projects = structuredClone(PROJECTS);
  const glassbox = projects.find(project => project.id === "glassbox");
  glassbox.title = "compiler & inspector";
  glassbox.displayName = "Compiler & Inspector";
  glassbox.label = "inspector";
  glassbox.search = "new compiler keywords";
  glassbox.description = "Inspect <each> step.";
  const changed = renderProjects(html, projects);
  assert.match(changed, /<span>inspector<\/span>/);
  assert.match(changed, /<span class="radar-tooltip">Compiler &amp; Inspector<\/span>/);
  assert.match(changed, /<h2 id="glassbox-title">compiler &amp; inspector<\/h2>/);
  assert.match(changed, /data-command="glassbox">compiler &amp; inspector<\/button>/);
  assert.match(changed, /data-project-search="new compiler keywords"/);
  assert.match(changed, /Inspect &lt;each&gt; step\./);
  const arcade = '<dialog id="arcade-dialog"';
  assert.ok(html.includes(arcade));
  assert.equal(changed.slice(changed.indexOf(arcade)), html.slice(html.indexOf(arcade)));
});

test("generation refuses ambiguous IDs or missing regions instead of silently dropping content", () => {
  const duplicate = [...PROJECTS]; duplicate[1] = PROJECTS[0];
  assert.throws(() => renderProjects(html, duplicate), /unique safe IDs/);
  assert.throws(() => renderProjects(html, PROJECTS, "missing"), /Featured project/);
  assert.throws(() => renderProjects(html.replace("<!-- projects:panels -->", "")), /projects:panels region/);
});

test("the homepage offers exactly three demos and their sources without JavaScript", async () => {
  const index = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(renderIndex(index), index, "refresh both documents after editing the catalog");
  assert.deepEqual(HOME_PROJECTS.map(p => p.id), ["emotion-detection-cnn", "daymark", "pixel-press"]);
  assert.equal(index.match(/ data-demo=/g)?.length, 3);
  assert.equal(index.match(/ data-source=/g)?.length, 3);
  for (const project of HOME_PROJECTS) {
    assert.ok(index.includes('id="' + project.id + '"'));
    assert.ok(index.includes(`data-demo="${project.id}" href="${project.demo.url}"`));
    assert.ok(index.includes(`data-source="${project.id}" href="${project.source}"`));
  }
});

test("each featured tool has a canonical HTTPS address, an explicit build and a way back", async () => {
  const { TOOL_FILES } = await import("../scripts/tool-files.mjs");
  const index = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(new Set(TOOL_FILES).size, TOOL_FILES.length);
  for (const {id, demo, source} of TOOLS) {
    assert.equal(demo.url, "https://elliottbarnes.ca/" + id + "/");
    assert.ok(index.includes('id="' + id + '"'));
    const destination = 'href="' + demo.url + '"';
    if (id === "context-press") {
      assert.equal(index.includes(destination), false);
      assert.ok(html.includes('class="context-link" ' + destination));
      assert.equal(html.split(destination).length - 1, 1);
    } else {
      assert.ok(index.includes(destination));
    }
    assert.ok(TOOL_FILES.includes(id + "/index.html"));
    const page = await readFile(new URL("../" + id + "/index.html", import.meta.url), "utf8");
    for (const href of [demo.url, source, "https://elliottbarnes.ca/#" + id]) {
      assert.ok(page.includes('href="' + href + '"'), href);
    }
  }
});
