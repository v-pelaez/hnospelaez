#!/usr/bin/env bash
# Checks what is INSIDE a built image (not just the folder it was built from) before it is tagged.
# Usage: verify-image-contents.sh <image.tar> <commit-sha> [analytics-id]
#   image.tar     output of `docker save`
#   commit-sha    full commit the image must say it was built from (site/version.json)
#   analytics-id  optional; when set, the home page must carry it
# It needs bash, GNU tar and jq (all present on GitHub's ubuntu runners).
set -euo pipefail

if [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
  echo "Usage: $0 <image.tar> <commit-sha> [analytics-id]" >&2
  exit 2
fi
image_tar=$1
commit=$2
gtag_id=${3:-}

# `::error::` is shown as an annotation in GitHub Actions and reads fine in a terminal too
fail() {
  echo "::error::$*" >&2
  exit 1
}

workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT

# `docker save` writes a tar holding manifest.json, which lists the layer files (each one a tar).
# The image is a single COPY on top of `scratch`, so it must have exactly one layer.
layers=$(tar -xOf "$image_tar" manifest.json | jq -r '.[0].Layers[]')
[ -n "$layers" ] || fail "No layers found in $image_tar"
[ "$(printf '%s\n' "$layers" | wc -l)" -eq 1 ] || fail "Expected exactly one layer, found: $(printf '%s ' $layers)"

layer="$workdir/layer.tar"
tar -xOf "$image_tar" "$layers" > "$layer"

# Two listings of the same layer: names alone (easy to match) and the verbose one, whose first
# character is the entry type (- file, d directory, l symlink, h hard link).
tar -tf "$layer" | sed -e 's|^\./||' -e 's|/$||' > "$workdir/names"
tar -tvf "$layer" > "$workdir/verbose"
[ -s "$workdir/names" ] || fail "The image layer is empty"

# 1. Links. A symlink in the image could point outside /site/ when the server unpacks it;
#    a hard link could make two paths share one file. A static site needs neither.
if links=$(grep -E '^[lh]' "$workdir/verbose"); then
  fail "The image contains symlinks or hard links:"$'\n'"$links"
fi

# 2. Everything must live under site/ (the only thing the Dockerfile copies)
if stray=$(grep -vE '^site(/|$)' "$workdir/names"); then
  fail "The image has entries outside /site/:"$'\n'"$stray"
fi

# 3. Secrets and git metadata: any path component called .git or starting with .env.
#    (.gitignore or .gitattributes would be fine, so .git must be a whole component.)
if secrets=$(grep -E '(^|/)(\.git|\.env[^/]*)(/|$)' "$workdir/names"); then
  fail "The image contains .env* or .git entries:"$'\n'"$secrets"
fi

# 4. version.json must name the commit the image was built from
grep -qx 'site/version.json' "$workdir/names" || fail "site/version.json is missing from the image"
tar -xOf "$layer" site/version.json > "$workdir/version.json" 2>/dev/null \
  || tar -xOf "$layer" ./site/version.json > "$workdir/version.json"
found=$(jq -r '.commit // empty' "$workdir/version.json") || fail "site/version.json is not valid JSON"
[ "$found" = "$commit" ] || fail "site/version.json says commit '$found', expected '$commit'"

# 5. The home page carries the Google Analytics ID (the same check the live smoke test does)
grep -qx 'site/index.html' "$workdir/names" || fail "site/index.html is missing from the image"
if [ -n "$gtag_id" ]; then
  tar -xOf "$layer" site/index.html > "$workdir/index.html" 2>/dev/null \
    || tar -xOf "$layer" ./site/index.html > "$workdir/index.html"
  grep -qF "id:\"$gtag_id\"" "$workdir/index.html" || fail "The home page in the image does not carry the Google Analytics ID"
  echo "Google Analytics ID present"
else
  echo "::warning::NUXT_PUBLIC_GTAG_ID is not set: the image carries no Google Analytics ID"
fi

echo "Image contents OK: $(wc -l < "$workdir/names") entries, commit $commit"
