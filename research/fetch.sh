#!/bin/sh
# Fetch deals-listing pages with curl (Node's fetch gets a 403 from this host, curl does not).
# Each page is saved under research/pages/ under a name built from its URL, with the UTC
# time of the fetch written beside it; a non-200 answer is deleted instead of kept.
set -e
cd "$(dirname "$0")"
mkdir -p pages
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
for url in "$@"; do
  name=$(echo "$url" | sed 's|https\?://||; s|[^A-Za-z0-9]|_|g' | sed 's/_*$//' | cut -c1-90).html
  code=$(curl -sS -A "$UA" -m 40 -L -o "pages/$name" -w '%{http_code}' "$url")
  if [ "$code" = "200" ]; then
    date -u +%Y-%m-%dT%H:%M:%SZ > "pages/$name.fetched"
  else
    rm -f "pages/$name" "pages/$name.fetched"
  fi
  echo "$code  $name"
done
