# Google hosting

Merge one checked PR. In [Actions](https://github.com/elliottbarnes/my-website/actions/workflows/site.yml), look for **Deploy Google hosting** and both HTTPS checks on the current main commit.

| Address | What it serves |
| --- | --- |
| [elliottbarnes.ca](https://elliottbarnes.ca/) | Canonical site on Firebase Hosting. Use this link when sharing. |
| [elliottbarnes-portfolio.web.app](https://elliottbarnes-portfolio.web.app/) | Default address for the same site. Use this to isolate domain problems. |
| [Expression Lab](https://elliottbarnes.ca/emotion-detection-cnn/), [Daymark](https://elliottbarnes.ca/daymark/) and [Context Press](https://elliottbarnes.ca/context-press/) | Same Firebase release as the homepage. Each tool has its own source repository and a fixed set of public files. |
| [Ellmiott](https://elliottbarnes.github.io/ellmiott/) and the other demos | Independent GitHub Pages releases. Return links point to the canonical site. |

## Verify a release

Use Node 24 in a clean checkout of the deployed commit.

```sh
npm run check
npm run check:firebase
npm run check:live
```

The first command rebuilds the release. The second checks every Google file against the build, including lazy assets, MIME types and caching. It tests HTTP to HTTPS, the homepage and a real missing URL. A redirect to a different host fails. The last command checks the public domain, www redirects and the ten project links. None needs cloud credentials.

Only `dist/` goes online. [firebase.json](../firebase.json) defines the headers. Hashed assets can stay cached for a year. Root documents and the three application directories revalidate. The original 2 MB portfolio allowance stays intact. The tools share an additional 950 KB budget including the CNN weights, which load only when opening Expression Lab. The manifest, credentials, project notes and test reports stay outside the web root.

## Release a tool update

Use the reviewed commit from the tool’s own repository after CI passes. In a clean checkout of that source, run `npm test`. For Daymark and Context Press run `npm run build`. For the CNN run `npm run check`. From this repository, import only the affected public build and inspect the diff.

```sh
node scripts/import-tool.mjs emotion-detection-cnn ../emotion-detection-cnn/demo
node scripts/import-tool.mjs daymark ../daymark/dist
node scripts/import-tool.mjs context-press ../context-press/dist
npm run check
npm run test:browser -- tools.spec.mjs
```

The [publication list](../scripts/tool-files.mjs) is explicit. Review changes to filenames there first. The importer refuses extra files and links and runs no upstream code. Include the upstream commit ID in the portfolio PR. This release keeps the tool bytes in the reviewed tree so neither a branch move nor another repository’s credentials can change a pending deployment.

Production inference runs in a browser worker. Only the camera worker script receives the WebAssembly compilation exception. The studio graph and runtime stay on the same origin and the worker verifies their digests. The 1.75 MB increase in the tools allowance covers the new pipeline, with the original portfolio budget unchanged. Only the Expression Lab entry document may request the front camera, and only when the visitor taps Start. The other pages and the lesson deny camera access. All pages deny the microphone. After publication check both the directory URL and its index document for `camera=(self)` and the homepage for `camera=()`. Use `npm run test:browser -- camera.spec.mjs` to exercise playback, denial and track cleanup with synthetic video only. A photo never goes to the optional synthetic probe. Daymark reads only a public monthly almanac and can calculate dates locally. Context Press requests only fixed public benchmarks. No server process, database or per-inference API is needed on Google. Development servers and the optional CNN container live in the individual project repositories.

## If Google fails

1. Check the failed step and compare its commit with the current head of main. For a transient failure, use **Re-run failed jobs** on the current run. An older commit will fail its release check.
2. For authentication errors, compare the settings below. For a CLI digest mismatch, verify the Linux asset against the [official release](https://github.com/firebase/firebase-tools/releases/tag/v15.38.1) before updating the version and digest together. Never bypass the check.
3. For a bad release, choose the previous known-good version in [Hosting release history](https://console.firebase.google.com/project/elliottbarnes-portfolio/hosting) and roll back. Verify against that version's commit. Reconcile main through a revert or fix PR before the next publish.

## Access and cost

The GitHub environment `firebase` allows the branch `main`. The repository variable `FIREBASE_PROVIDER` holds the full Google provider resource name. The provider in the global `github-portfolio` pool checks repository and owner IDs, `site.yml` on main, the environment and a push or manual dispatch. Only that repository can impersonate the dedicated publisher through this pool.

The publisher role allows project lookup and Hosting site read, list and update in this project. No key file belongs in GitHub. Site deployments cannot change DNS. The `firebase` environment and the dedicated DNS project are separate.

The hosting project uses Spark. [Transfer limits](https://firebase.google.com/docs/hosting/usage-quotas-pricing) can interrupt service. [Linking billing to this project](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) changes its plan and can incur charges.

## If only the main address fails

Check the domain status and certificates in [Hosting](https://console.firebase.google.com/project/elliottbarnes-portfolio/hosting). Verify the delegated nameservers and the exact records shown by [Firebase](https://firebase.google.com/docs/hosting/custom-domain). Keep the ownership TXT values and unrelated mail records intact. A Hosting rollback changes the release. DNS changes require separate recovery from the saved records.
