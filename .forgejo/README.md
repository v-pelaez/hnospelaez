# Forgejo workflows

These workflows run on a self-hosted Forgejo instance. Forgejo reads `.forgejo/workflows/`
and then ignores `.github/workflows/`; GitHub ignores `.forgejo/`. So the two sets never run
twice, and the GitHub ones are untouched.

## What each workflow does

| File | Runs on | What it does |
| --- | --- | --- |
| `workflows/ci.yml` | pull requests | Runs `npm run check`, `npm run test:scripts`, and `npm run generate`, then builds the site image and checks its contents. Publishes nothing. |
| `workflows/publish-image.yml` | push to `main`, manual run | Job `verify`: runs `npm run check`, `npm run test:scripts`, and `npm run generate` (with `NUXT_PUBLIC_GTAG_ID` and `NUXT_PUBLIC_UMAMI_WEBSITE_ID` on `main`) and saves the generated site. Job `publish-image`: builds the image from that site, checks it (including the Analytics and Umami IDs when configured), and only as the last step pushes `<REGISTRY_HOST>/<owner>/hnospelaez:sha-<commit>`. It prints `digest=sha256:...`; the owner signs `image=<REGISTRY_HOST>/<owner>/hnospelaez@<that digest>` in the tag message (the deploy tools find it themselves). The full `image=` line is not printed because Forgejo hides in the logs every value equal to a secret, and `REGISTRY_USER` (`<owner>`) is part of the image name, so it would come out as `image=<REGISTRY_HOST>/***/hnospelaez@...` and could not be copied. |
| `workflows/deploy.yml` | tags `deploy-hermanospelaez-*` | Copies the signed tag and the image it names to the VPS drop-off over SFTP. The server picks it up from there. |

There are two jobs in `publish-image.yml` on purpose: the token that can write packages is
never in a container where npm packages have run.

## Default merge messages

`default_merge_message/` replaces the message Forgejo proposes when it merges a pull request.
Forgejo's own default adds a `Reviewed-on:` line with the pull request URL, which would put
the server's address in the history, and this repository is public. The templates keep the
usual subject and leave that line out. There is one file per merge style that needs it:
`MERGE_TEMPLATE.md`, `SQUASH_TEMPLATE.md` and `REBASE-MERGE_TEMPLATE.md`. The plain rebase
style needs none: it adds no such line, and a template would make Forgejo rewrite the commit.

- Forgejo reads them from the default branch only, so a change applies once it is there.
- Keep some text after the subject (`${ClosingIssues}`, often empty once expanded): with no
  body at all, Forgejo falls back to its own, `Reviewed-on:` included.
- Do not add `${ReviewedOn}`, or `${ReviewedBy}`, which carries the reviewers' email addresses.
- They change the message only, not the author and committer emails of the commit.

## Why skopeo and tar, not Docker, crane or umoci

The runner has no Docker and no privileges, so `docker build` is not possible.

- The layer is a plain `tar` of the `site/` folder, and the image description (platform
  and labels) is a small JSON file written by `scripts/build-site-image.sh`.
- `skopeo` copies an image between formats and registries. We use it to turn that into an
  OCI image on disk, to make a `docker save` style archive (so
  `scripts/verify-site-image.sh` can check it unchanged) and to push the exact same files.
- `crane` was not chosen: `crane append` leaves the OS and architecture empty, and
  `crane mutate` needs the image to be in a registry first, so something would be
  published before it is checked.
- `umoci` was tried: its layers have no tar end-of-archive marker, so GNU tar (and so the
  verify script) reports an error on them.

`skopeo` comes from `apt`; `tar`, `node` and `sha256sum` are already on the runner.

## Variables

All connection and host settings come from Forgejo Actions variables (`${{ vars.* }}`),
passed to steps exclusively via `env:` and validated before use (never interpolated inside
`run:` blocks).

### User-level variables

Define these once in the owner's Forgejo account settings (**User Settings > Actions >
Variables**) so all repositories under `<owner>` share them without repeating infrastructure
details in repository files:

| Variable | Purpose | Used by |
| --- | --- | --- |
| `REGISTRY_HOST` | Hostname (and optional `:port`) of the Forgejo container registry, used to form `<REGISTRY_HOST>/<owner>/hnospelaez` | `publish-image.yml`, `deploy.yml` |
| `VPS_HOST` | Hostname or IP address of the target VPS receiving SFTP deliveries | `deploy.yml` |
| `VPS_PORT` | SSH/SFTP port of the target VPS (`1`–`65535`) | `deploy.yml` |
| `DROPOFF_USER` | Dedicated SFTP drop-off username on the target VPS | `deploy.yml` |
| `VPS_HOST_KEY` | Pinned OpenSSH `known_hosts` entry for the target VPS (`[<VPS_HOST>]:<VPS_PORT> <key-type> <public-key>` on a custom port, or `<VPS_HOST> <key-type> <public-key>` on port 22); checked with `StrictHostKeyChecking=yes` | `deploy.yml` |

### Repository-level variables

Define these in the repository settings on Forgejo (**Settings > Actions > Variables**):

| Variable | Purpose | Used by |
| --- | --- | --- |
| `NUXT_PUBLIC_GTAG_ID` | Public Google Analytics ID embedded in the generated HTML on `main` | `publish-image.yml` (`verify` and `publish-image` jobs) |
| `NUXT_PUBLIC_UMAMI_WEBSITE_ID` | Public Umami website ID embedded in the generated HTML on `main`; unset means no Umami script | `publish-image.yml` (`verify` and `publish-image` jobs) |

## Secrets

Set them in Forgejo Actions secrets (user-level or repository-level **Settings > Actions >
Secrets**).

| Secret | Permission | Used by |
| --- | --- | --- |
| `REGISTRY_USER` | the Forgejo user (`<owner>`) that owns the tokens | `publish-image.yml`, `deploy.yml` |
| `REGISTRY_PUBLISH_TOKEN` | token with `write:package` | `publish-image.yml` |
| `REGISTRY_TOKEN` | token with `read:package` only | `deploy.yml` |
| `DROPOFF_SSH_KEY` | private SSH key of `DROPOFF_USER` on the VPS | `deploy.yml` |

The publish token is separate from the read token on purpose: delivering a tag never
needs to write anything.

## Protect branches and tags (required)

This is a required setup step. In the Forgejo repository settings, allow only the repository
owner (`<owner>`) to push, with three rules:

- **Settings > Branches**: a rule for `main` and a rule for `**` (every other branch), each
  with the push whitelist limited to the owner.
- **Settings > Tags**: a protected tag rule `*`, limited to the owner.

Why: Forgejo has no `permissions:` block, so the automatic token of a job can write to the
repository. The `verify` jobs run npm packages, and a compromised package could use that
token. It was tested on a disposable Forgejo 17.0.3 with runner 13.3.0. With only `main`
protected, the job token could push another branch or a tag holding a new workflow, start
it through the workflow dispatch API, and that workflow read the repository secrets. With
the three rules, all those pushes (also `refs/for/main`) were refused and the dispatch had
nothing to run. The token also could not open or merge a pull request, nor change the
protection.

This reduces the risk, it does not remove it. What stops a deploy is still the owner's
signature on the deploy tag.

## Guard test for private values

`scripts/build-site-image.test.mjs` reads every file under `.forgejo/` and fails on the
shape of private settings (literal SSH ports, `user@host` targets, SSH host keys, internal
domains, redaction markers) and on `${{ ... }}` pasted into a `run:` script. It holds no
private value itself. To also reject exact private values, list them (one per line, `#`
comments allowed) in the ignored file `.private-literals` at the repository root, or set the
`PRIVATE_LITERALS` environment variable (newline or comma separated). Without either, that
one test is skipped. Run it with `npm run test:scripts`.
