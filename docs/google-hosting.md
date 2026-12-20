# Google hosting

For a normal update, merge one checked PR. In [Actions](https://github.com/elliottbarnes/my-website/actions/workflows/site.yml), look for **Deploy production** and **Deploy Google hosting** on the same commit. Each can succeed independently.

| Address | What it serves |
| --- | --- |
| [elliottbarnes.ca](https://elliottbarnes.ca/) | Canonical site on AWS. Use this link when sharing. |
| [elliottbarnes-portfolio.web.app](https://elliottbarnes-portfolio.web.app/) | The same static release on Firebase Hosting. No automatic failover. |
| [Ellmiott](https://elliottbarnes.github.io/ellmiott/) and the other demos | Independent GitHub Pages releases. Return links point to the canonical site. |

## Verify a release

Use Node 24 in a clean checkout of the deployed commit.

```sh
npm run check
npm run check:firebase
npm run check:live
```

The first command rebuilds the release. The second checks every Google file against the build, including lazy assets, MIME types and caching. It tests HTTP to HTTPS, the homepage and a real missing URL. A redirect to a different host fails. The last command checks the public domain, www redirects and the seven apps. None needs cloud credentials.

Only `dist/` goes online. [firebase.json](../firebase.json) defines the headers. Hashed assets can stay cached for a year. Root documents revalidate. The manifest, credentials, project notes and test reports stay outside the web root.

## If Google fails

1. Check the failed step and compare its commit with the current head of main. For a transient failure, use **Re-run failed jobs** on the current run. An older commit will fail its release check.
2. For authentication errors, compare the settings below. For a CLI digest mismatch, verify the Linux asset against the [official release](https://github.com/firebase/firebase-tools/releases/tag/v15.38.1) before updating the version and digest together. Never bypass the check.
3. For a bad release, choose the previous known-good version in [Hosting release history](https://console.firebase.google.com/project/elliottbarnes-portfolio/hosting) and roll back. Verify against that version's commit. Reconcile main through a revert or fix PR before the next publish. AWS has [separate recovery records](../DEPLOYMENT.md#aws-recovery).

## Access and cost

The GitHub environment `firebase` allows the branch `main`. The repository variable `FIREBASE_PROVIDER` holds the full Google provider resource name. The provider in the global `github-portfolio` pool checks repository and owner IDs, `site.yml` on main, the environment and a push or manual dispatch. Only that repository can impersonate the dedicated publisher through this pool.

The publisher role allows project lookup and Hosting site read, list and update in this project. No key file belongs in GitHub. To pause this copy, disable the Google provider and remove the Google job through a PR. Keep the AWS job intact.

Keep the dedicated hosting project on Spark. Check [usage](https://firebase.google.com/docs/hosting/usage-quotas-pricing) before moving traffic. On Spark, exhausting the transfer allowance can interrupt service. [Linking billing](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) changes the plan and can incur charges.

## Moving the main address

1. Verify DNS access, save the current web records with their targets and TTLs, and confirm the AWS recovery point. Check traffic against the Google allowance and confirm how an open tab loads older hashed assets across a release.
2. Use [advanced setup](https://firebase.google.com/docs/hosting/custom-domain) in Hosting for the apex and a www redirect. Complete the requested ownership and certificate checks while the old site serves traffic. Keep the current nameservers, mail, unrelated records and required validation records.
3. Once Google is ready, change only the web routing records to the values shown in Hosting. Recheck TLS, HTTP, www, deep links, caching, the custom 404, Studio and the apps. Run both live checks above. Verify mail records against the saved state.
4. On failure, restore the exact previous web targets, wait for DNS caches and retest. Keep AWS releases and recovery available until the transition is verified. Retiring AWS is a separate change.
