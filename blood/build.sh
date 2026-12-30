#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/land"
blood check .
blood test .
mkdir -p ../../public/blood
blood build telescope.land.land_light -o ../../public/blood/land.wasm --emit cdylib --target wasm32-unknown-unknown
