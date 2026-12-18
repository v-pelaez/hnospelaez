#!/usr/bin/env bash
# Builds the site image without Docker, for CI runners that have none. Usage:
#
#   scripts/build-site-image.sh <context-dir> <commit> <out-dir>
#
# <context-dir> is the staging directory made by scripts/stage-site-image.sh (it holds
# a `site/` folder). It writes two things to <out-dir>:
#
#   oci/        the image as plain files (an OCI layout, tag `site`), ready to be pushed
#   image.tar   the same image as a `docker save` style archive, which
#               scripts/verify-site-image.sh checks as it is
#
# The layer is made with `tar` and the image description with node, then `skopeo`
# (copies an image between formats and registries, from apt) turns them into the image.
# Nothing needs a daemon or root. Nothing is pushed here: publishing is a separate
# step, after the verification.
#
# Why not umoci: its layers end without the tar end-of-archive marker, which GNU tar
# reports as an error, so verify-site-image.sh could not read them. A layer made by tar
# is a normal tar file.
set -euo pipefail

# The only lines a site needs to change when it copies this script.
# Keep the labels in step with .github/image/Dockerfile.
TITLE="Hermanos Peláez site"
DESCRIPTION="Static build of the Hermanos Peláez site, packaged to be unpacked, not run"
LICENSE="MIT"
DEFAULT_REPO_URL="https://github.com/v-pelaez/hnospelaez"

if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <context-dir> <commit> <out-dir>" >&2
  exit 2
fi

context_dir=$1
commit=$2
out_dir=$3

if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "The commit must be a full 40-character lowercase hex sha, got: $commit" >&2
  exit 2
fi

if [ ! -d "$context_dir/site" ]; then
  echo "The context directory has no site/ folder: $context_dir" >&2
  exit 1
fi

# Checked after the arguments, so a wrong call is reported as such even on a machine
# without the tools
for tool in skopeo tar node sha256sum; do
  if ! command -v "$tool" > /dev/null 2>&1; then
    echo "$tool is not installed (on Debian: apt-get install skopeo)" >&2
    exit 1
  fi
done

# Same as the Dockerfile's REPO_URL: the server and repository the runner reports,
# or the default when run by hand
if [ -n "${GITHUB_SERVER_URL:-}" ] && [ -n "${GITHUB_REPOSITORY:-}" ]; then
  repo_url="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
else
  repo_url=$DEFAULT_REPO_URL
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# One layer with the site under /site/, like `COPY site/ /site/` in the Dockerfile.
# Sorted names and a fixed owner and date, so the same site gives the same layer
tar -C "$context_dir" --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 \
  -cf "$work/layer.tar" site
diff_id=$(sha256sum "$work/layer.tar" | cut -d' ' -f1)

# The image description. The platform is written here, so it is checked below rather than
# left empty. The labels match .github/image/Dockerfile
node -e '
  const fs = require("fs")
  const [dir, diffId, title, description, source, revision, licenses] = process.argv.slice(1)
  const config = {
    architecture: "amd64",
    os: "linux",
    config: {
      Labels: {
        "org.opencontainers.image.title": title,
        "org.opencontainers.image.description": description,
        "org.opencontainers.image.source": source,
        "org.opencontainers.image.revision": revision,
        "org.opencontainers.image.licenses": licenses,
      },
    },
    rootfs: { type: "layers", diff_ids: ["sha256:" + diffId] },
  }
  fs.writeFileSync(dir + "/config.json", JSON.stringify(config))
  fs.writeFileSync(dir + "/manifest.json", JSON.stringify([{ Config: "config.json", RepoTags: [], Layers: ["layer.tar"] }]))
' "$work" "$diff_id" "$TITLE" "$DESCRIPTION" "$repo_url" "$commit" "$LICENSE"
tar -C "$work" -cf "$work/input.tar" manifest.json config.json layer.tar

# Only the two things this script makes are removed, never the whole out-dir
mkdir -p "$out_dir"
rm -rf "$out_dir/oci" "$out_dir/image.tar"

skopeo copy "docker-archive:$work/input.tar" "oci:$out_dir/oci:site"
skopeo copy "oci:$out_dir/oci:site" "docker-archive:$out_dir/image.tar"

# Fail here, not on the server, if the platform is wrong
platform=$(skopeo inspect --config "oci:$out_dir/oci:site" |
  node -e '
    let text = ""
    process.stdin.on("data", (chunk) => { text += chunk })
    process.stdin.on("end", () => {
      const config = JSON.parse(text)
      console.log(config.os + "/" + config.architecture)
    })')
if [ "$platform" != "linux/amd64" ]; then
  echo "The image platform is $platform, expected linux/amd64" >&2
  exit 1
fi

echo "Built $out_dir/oci and $out_dir/image.tar for commit $commit ($platform)"
