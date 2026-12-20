# Portfolio

Start with `git status -sb`. Keep existing edits intact. Use Node 24.
Change project facts in `data/projects.mjs`, then run `node scripts/generate-projects.mjs`.
The homepage is plain HTML. Studio loads separately. Each demo has its own repository.

Run `npm run check` and the relevant tests. Summarize failures without pasting full logs.
Open only the needed guide from README. Keep private data, service credentials and build output out of Git.
Release through a reviewed PR. Verify the deployed commit before `npm run check:live`.
