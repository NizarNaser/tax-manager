#!/usr/bin/env bash
# Download the KoSIT validator and the XRechnung configuration (once) and validate the
# XRechnung samples of tests/xrechnung.kosit.test.js. Needs Java 11+ and curl/unzip.
# Usage: scripts/kosit-validate.sh            (uses ./.kosit as cache folder)
set -euo pipefail
VALIDATOR_VERSION="${VALIDATOR_VERSION:-1.6.3}"
CONFIG_TAG="${CONFIG_TAG:-v2026-08-31}"
CONFIG_ZIP="${CONFIG_ZIP:-xrechnung-3.0.2-validator-configuration-2026-08-31.zip}"
DIR="${KOSIT_DIR:-$(pwd)/.kosit}"

mkdir -p "$DIR"
JAR="$DIR/validator-${VALIDATOR_VERSION}-standalone.jar"
if [ ! -f "$JAR" ]; then
  echo "Downloading KoSIT validator ${VALIDATOR_VERSION}"
  curl -fsSL -o "$JAR" "https://github.com/itplr-kosit/validator/releases/download/v${VALIDATOR_VERSION}/validator-${VALIDATOR_VERSION}-standalone.jar"
fi
if [ ! -f "$DIR/scenarios.xml" ]; then
  echo "Downloading XRechnung configuration ${CONFIG_TAG}"
  curl -fsSL -o "$DIR/config.zip" "https://github.com/itplr-kosit/validator-configuration-xrechnung/releases/download/${CONFIG_TAG}/${CONFIG_ZIP}"
  unzip -q -o "$DIR/config.zip" -d "$DIR"
  rm "$DIR/config.zip"
fi

KOSIT_DIR="$DIR" npx vitest run tests/xrechnung.kosit.test.js
