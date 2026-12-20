# Deployment

The portfolio runs on Firebase Hosting at [elliottbarnes.ca](https://elliottbarnes.ca/). No application server runs for the portfolio or its games. See [hosting checks and rollback](docs/google-hosting.md).

## Build and preview

Use Node.js 24:

```bash
node --test
node build.mjs
node scripts/verify-site.mjs dist --source .
node server.mjs --dir dist
```

`scripts/public-files.mjs` is the source publication allowlist. Build reads only those public files, generates project markup from `data/projects.mjs`, and rejects public-file symlinks. It writes:

- `dist/`: the exact public artifact.
- `dist.manifest.json`: a private mapping from source filenames to published paths and SHA-256 hashes. This sits outside the website and stays off the public server.

`index.html`, `404.html`, `robots.txt`, `sitemap.xml`, and `site.webmanifest` keep their root URLs. The optional studio document, CSS, JavaScript, fonts, images, and asset notices receive content-hashed names under `assets/`. Source files retain readable fixed names. A hash is calculated from the final published bytes, after rewriting dependencies, so changing a game updates its loader's filename and the HTML reference automatically. There is no manual `?v=` update step.

Resource paths in HTML, CSS, and JavaScript use complete, root-relative literal URLs (or explicit `./` and `../` paths). Optional loaders list each script/style URL explicitly. Use explicit arrays for numbered images rather than constructing URLs with string interpolation. The build rejects dynamic asset templates and dependency cycles. It preserves external URLs and descriptive strings.

The verifier checks exact file membership, hashes, source-derived output, metadata, local links, project destinations, deferred eager scripts, and references to code loaded on demand. Rebuilding removes only obsolete local output paths from the validated preceding artifact; unexpected files stop the build before changes. The preview serves only source allowlisted files or the current built manifest, with a genuine custom 404. It refreshes the manifest after rebuilds.

## GitHub Actions

`.github/workflows/site.yml` runs read-only checks on pull requests. Each run builds once. Chromium and WebKit download the same artifact while the source tests run independently. **Verify public artifact** requires a successful build, both browsers and the source tests. A skipped, failed or cancelled dependency cannot pass that gate. A newer commit cancels superseded checks on that PR.

A successful check on `main` starts **Deploy Google hosting**. The job checks the CLI digest, compares the downloaded artifact with the source and confirms main still points to that commit. The `firebase` environment permits only main. A short-lived identity publishes `dist/`. The job verifies the exact files, redirects and custom 404 on both addresses. See the [hosting guide](docs/google-hosting.md) for access and rollback.

## Check the complete portfolio

Run `npm run check && npm run check:live` from a clean checkout of the published commit. This adds the seven independent GitHub Pages apps. To isolate a DNS or routing issue, check the same build with `npm run check:firebase`.

## AWS recovery

Automatic publication to AWS has stopped. The last dual deployment was [0577966](https://github.com/elliottbarnes/my-website/actions/runs/50690193322). Its [workflow](https://github.com/elliottbarnes/my-website/blob/05779667f9f5c4c85cf138535adcbe7cd607b5da/.github/workflows/site.yml), [original procedure](https://github.com/elliottbarnes/my-website/blob/05779667f9f5c4c85cf138535adcbe7cd607b5da/DEPLOYMENT.md#aws-recovery) and the [read-only recovery tool](docs/aws-operations.md) document that release. Verify any retained copy before using it. The AWS copy can become stale after the next website change.
