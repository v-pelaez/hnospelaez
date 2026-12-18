#!/usr/bin/env bash
# Prepares the build context of the site image: <out-dir>/site/ holding a copy of the
# generated site plus version.json. Usage:
#
#   scripts/stage-site-image.sh <site-dir> <commit> <out-dir>
#
# The image is built from this directory only, so nothing else from the repository
# can reach it. version.json tells which commit a deployed site was built from; it is
# served at the site root.
set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <site-dir> <commit> <out-dir>" >&2
  exit 2
fi

site_dir=$1
commit=$2
out_dir=$3

if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "The commit must be a full 40-character lowercase hex sha, got: $commit" >&2
  exit 2
fi

if [ ! -d "$site_dir" ] || [ -z "$(ls -A "$site_dir")" ]; then
  echo "The site directory is missing or empty: $site_dir" >&2
  exit 1
fi

rm -rf "$out_dir/site"
mkdir -p "$out_dir/site"

# `/.` copies hidden files too (a future `.well-known`), and cp without -L keeps any
# symlink as a symlink, so that verify-site-image.sh can reject it instead of the copy
# silently following it
cp -R "$site_dir/." "$out_dir/site/"

printf '{"commit":"%s"}\n' "$commit" > "$out_dir/site/version.json"
echo "Staged $(find "$out_dir/site" | wc -l) entries in $out_dir/site for commit $commit"
