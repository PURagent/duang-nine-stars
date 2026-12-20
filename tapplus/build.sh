#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p build
python3 source/layout.py
kmc="${KMC:-kmc}"
"$kmc" --no-error-reporting build -w build/tap_plus.kmn -o build/tap_plus.js
"$kmc" --no-error-reporting build -w source/tap_plus.kps -o tap_plus.kmp
