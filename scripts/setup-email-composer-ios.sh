#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PLUGIN_DIR="$ROOT_DIR/node_modules/capacitor-email-composer"
PATCH_DIR="$ROOT_DIR/scripts/ios-email-composer-patch"

if [ ! -d "$PLUGIN_DIR" ]; then
  echo "capacitor-email-composer not installed, skipping iOS patch"
  exit 0
fi

cp "$PATCH_DIR/Package.swift" "$PLUGIN_DIR/Package.swift"
cp "$PATCH_DIR/EmailComposerPlugin.swift" "$PLUGIN_DIR/ios/Plugin/EmailComposerPlugin.swift"

echo "Applied capacitor-email-composer iOS SPM patch"
