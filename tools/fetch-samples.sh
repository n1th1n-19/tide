#!/bin/bash
# Download the CC0 recordings that tools/samples.py cuts up.
# Usage: tools/fetch-samples.sh <new folder>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
grep -v '^#' "$here/recordings.txt" | while read -r id path _; do
  curl -fsSL -A 'tide-samples' -o "$1/$id.mp3" "https://cdn.freesound.org/previews/$path-hq.mp3"
done
ls -l "$1"
