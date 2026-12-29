#!/bin/bash
# Needs firebase-tools and playwright.
set -e
cd "$(dirname "$0")"
(cd ../cloud && [ -d node_modules ] || npm ci --no-audit --no-fund; npm run -s build)
firebase emulators:exec --only auth --project demo-maryam "node cloud.test.js"
