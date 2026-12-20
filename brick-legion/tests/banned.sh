#!/bin/sh
# Prints any banned brand / character word found in the project. Empty output = pass.
cd "$(dirname "$0")/.." && grep -rniE "l[e]go|m[a]rvel|a[v]engers|spider-?m[a]n|ir[o]n ?m[a]n|th[o]r\b|h[u]lk|w[o]lverine|capt[a]in am|bl[a]ck widow|h[a]wkeye|d[o]ctor str|vis[i]on\b|sc[a]rlet|gr[o]ot|r[o]cket racc|st[a]r-?lord|bl[a]ck pan|ant-?m[a]n" --include=*.js --include=*.html --include=*.md --include=*.json --include=*.webmanifest . --exclude-dir=node_modules
exit 0
