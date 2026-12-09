# This image only carries files; nothing ever runs from it (no CMD, no shell, no OS).
# The server pulls it, unpacks /site/ and serves those files, so `scratch` (the empty
# base image) keeps the image as small as the site itself and leaves no packages to patch.
FROM scratch

# `site/` is the build context's only content: the generated site plus version.json.
# COPY includes dotfiles (.nojekyll, .well-known/...), which the site needs.
COPY site/ /site/
