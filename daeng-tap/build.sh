#!/bin/sh
set -eu
cd "$(dirname "$0")"
KMC="${KMC:-kmc}"
mkdir -p build
"$KMC" --no-error-reporting build -w source/daeng_tap.kmn -o build/daeng_tap.js
"$KMC" --no-error-reporting build -w source/daeng_tap.kps -o daeng_tap.kmp
