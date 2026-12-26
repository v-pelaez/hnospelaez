#!/usr/bin/env bash
# Checks what the site image really contains, without ever running it. Usage:
#
#   scripts/verify-site-image.sh <image-or-tar> <commit> [analytics-id] [umami-website-id]
#
# <image-or-tar> is a local image reference (read with `docker save`) or the path of a
# tar file: either a `docker save` archive or a plain tar of the filesystem (such as
# `docker build --output type=tar`). <commit> is the full sha the image must have been
# built from. [analytics-id] is optional; when non-empty, site/index.html must contain
# `id:"<analytics-id>"`. [umami-website-id] is optional too (pass "" as the 3rd argument to
# give only this one); when non-empty, site/index.html must contain
# `data-website-id="<umami-website-id>"`. The script prints the listing and exits non-zero
# when it finds:
#
#   - anything that is not a regular file or a directory (symlinks, hard links, devices),
#     because a link can point outside /site/ once the files are unpacked on a server
#   - any path outside /site/, or an absolute path or `..`, which could escape it
#   - environment files: any path component starting with `.env`
#   - git metadata: a `.git` or `.gitmodules` component. `.gitignore`, `.gitattributes`
#     and `.github` are harmless files and are allowed, as is `.well-known`
#   - a missing or invalid site/version.json, or one whose commit differs from <commit>
#   - a missing site/index.html, or a missing ID in it when [analytics-id] or
#     [umami-website-id] is non-empty
#
# Every layer is checked on its own, so a bad file is caught even if a later layer
# would delete it. Needs bash, tar and node (and docker only for an image reference).
set -euo pipefail

if [ "$#" -lt 2 ] || [ "$#" -gt 4 ]; then
  echo "Usage: $0 <image-or-tar> <commit> [analytics-id] [umami-website-id]" >&2
  exit 2
fi

target=$1
commit=$2
analytics_id=${3:-}
umami_website_id=${4:-}

if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "The expected commit must be a full 40-character lowercase hex sha, got: $commit" >&2
  exit 2
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

failed=0
problem() {
  echo "FAIL: $*" >&2
  failed=1
}

# 1. Get hold of the layers as tar files
if [ -f "$target" ]; then
  archive=$target
else
  # `docker save` rather than `docker create` + `docker export`: an exported container
  # also holds files the engine adds itself (/etc/hosts, /dev, a symlink /etc/mtab),
  # which are not part of the image. A saved image has exactly its own layers.
  echo "Saving image $target"
  docker save "$target" -o "$work/image.tar"
  archive=$work/image.tar
fi

layers=()
if tar -tf "$archive" manifest.json > /dev/null 2>&1; then
  i=0
  while IFS= read -r member; do
    i=$((i + 1))
    tar -xOf "$archive" "$member" > "$work/layer-$i.tar"
    layers+=("$work/layer-$i.tar")
  done < <(
    tar -xOf "$archive" manifest.json | node -e '
      let text = ""
      process.stdin.on("data", (chunk) => { text += chunk })
      process.stdin.on("end", () => {
        for (const image of JSON.parse(text)) for (const layer of image.Layers) console.log(layer)
      })'
  )
else
  layers+=("$archive")
fi

if [ "${#layers[@]}" -eq 0 ]; then
  echo "FAIL: no layers found in $target" >&2
  exit 1
fi

# 2. List every layer and check it. The verbose listing is printed (and used for the
# entry type, its first character); the names alone are read from a plain listing,
# because names can contain spaces
n=0
for layer in "${layers[@]}"; do
  n=$((n + 1))
  echo "Layer $n of ${#layers[@]}"
  listing=$(tar -tvf "$layer")
  echo "$listing"

  while IFS= read -r line; do
    case ${line:0:1} in
      - | d) ;;
      *) problem "layer $n has an entry that is neither a file nor a directory: $line" ;;
    esac
  done <<< "$listing"

  while IFS= read -r name; do
    path=${name#./}
    path=${path%/}
    if [ -z "$path" ] || [ "$path" = "." ]; then
      continue
    fi
    if [[ $path == /* ]] || [[ $path =~ (^|/)\.\.(/|$) ]]; then
      problem "unsafe path: $name"
    elif [ "$path" != "site" ] && [[ $path != site/* ]]; then
      problem "path outside /site/: $name"
    fi
    if [[ $path =~ (^|/)\.env ]]; then
      problem "environment file: $name"
    fi
    if [[ $path =~ (^|/)\.git(/|$) ]] || [[ $path =~ (^|/)\.gitmodules(/|$) ]]; then
      problem "git metadata: $name"
    fi
  done < <(tar -tf "$layer")
done

if [ "$failed" -ne 0 ]; then
  echo "The image did not pass the content checks" >&2
  exit 1
fi

# 3. The files are safe to unpack here (no links, nothing outside /site/): read version.json and index.html
mkdir "$work/root"
for layer in "${layers[@]}"; do
  tar -xf "$layer" -C "$work/root"
done

if [ ! -f "$work/root/site/version.json" ]; then
  echo "FAIL: site/version.json is missing" >&2
  exit 1
fi

node -e '
  const fs = require("fs")
  const [file, expected] = process.argv.slice(1)
  let data
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (error) {
    console.error("FAIL: version.json is not valid JSON: " + error.message)
    process.exit(1)
  }
  if (typeof data !== "object" || data === null || typeof data.commit !== "string" || !/^[0-9a-f]{40}$/.test(data.commit)) {
    console.error("FAIL: version.json has no 40-character commit")
    process.exit(1)
  }
  if (data.commit !== expected) {
    console.error("FAIL: version.json holds commit " + data.commit + ", expected " + expected)
    process.exit(1)
  }
' "$work/root/site/version.json" "$commit"

if [ ! -f "$work/root/site/index.html" ]; then
  echo "FAIL: site/index.html is missing" >&2
  exit 1
fi

if [ -n "$analytics_id" ]; then
  if ! grep -qF "id:\"$analytics_id\"" "$work/root/site/index.html"; then
    echo "FAIL: site/index.html does not carry the Google Analytics ID ($analytics_id)" >&2
    exit 1
  fi
  echo "Google Analytics ID present"
fi

if [ -n "$umami_website_id" ]; then
  if ! grep -qF "data-website-id=\"$umami_website_id\"" "$work/root/site/index.html"; then
    echo "FAIL: site/index.html does not carry the Umami website ID ($umami_website_id)" >&2
    exit 1
  fi
  echo "Umami website ID present"
fi

echo "OK: $target holds only regular files under /site/ and version.json names $commit"
