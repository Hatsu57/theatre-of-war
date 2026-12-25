#!/bin/bash
# Checks, builds and publishes the website from this repository: source/ -> app/, then main and gh-pages.
#   bash scripts/publish.sh "What changed"
# GitHub needs a minute or two; the website then shows the new version by itself.
set -e
[ -n "$1" ] || { echo 'Say what changed: bash scripts/publish.sh "What changed"'; exit 1; }
cd "$(dirname "$0")/.."
npm run check
npm run build:folder
cd ..
cp source/dist-single/assets/index-*.js app/app.js; cp source/dist-single/assets/style-*.css app/app.css
cat app/app.js app/app.css | git hash-object --stdin | cut -c1-12 > app/version.txt
git add -A app data source tools TOOLS.md README.md
git commit -q -m "$1"
git push origin HEAD:main HEAD:gh-pages
echo "published version $(cat app/version.txt)"
