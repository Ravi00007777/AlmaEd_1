#!/bin/sh
# Runs gowa (the WhatsApp side) on this Mac for local testing. On first run it
# downloads the checksum-verified macOS binary into ./gowa.
#
# gowa holds both relay WhatsApp accounts logged in and posts every incoming
# message to AlmaEd's webhook. In production it runs on an always-on server
# instead — Vercel cannot keep a WhatsApp session alive.
#
#   npm run gowa      # this script
#
# Settings come from .env.local: GOWA_BASE_URL, GOWA_BASIC_AUTH,
# WHATSAPP_WEBHOOK_SECRET, and WHATSAPP_WEBHOOK_URL (where AlmaEd is running).
set -e
cd "$(dirname "$0")/.."
set -a; . ./.env.local; set +a

VERSION=9.3.1
ARCH=$(uname -m | sed 's/x86_64/amd64/')
BIN=gowa/darwin-$ARCH
PORT_GOWA=$(echo "${GOWA_BASE_URL:-http://localhost:3002}" | sed -E 's|.*:([0-9]+).*|\1|')
WEBHOOK=${WHATSAPP_WEBHOOK_URL:-http://localhost:3000/api/whatsapp/webhook}

if [ -z "$WHATSAPP_WEBHOOK_SECRET" ]; then
  echo "WHATSAPP_WEBHOOK_SECRET is empty in .env.local — generate one with: openssl rand -hex 32" >&2
  exit 1
fi

if [ ! -x "$BIN" ]; then
  mkdir -p gowa && cd gowa
  BASE=https://github.com/aldinokemal/go-whatsapp-web-multidevice/releases/download/v$VERSION
  ZIP=whatsapp_${VERSION}_darwin_$ARCH.zip
  curl -fsSLO "$BASE/$ZIP" && curl -fsSLO "$BASE/checksums-macos.txt"
  grep "$ZIP" checksums-macos.txt | shasum -a 256 -c -
  unzip -oq "$ZIP" && rm "$ZIP" checksums-macos.txt
  xattr -dr com.apple.quarantine . 2>/dev/null || true
  cd ..
fi

cd gowa # gowa keeps storages/ (WhatsApp sessions) and statics/ in its working directory
exec "./darwin-$ARCH" rest \
  --port="$PORT_GOWA" --os=Chrome \
  --basic-auth="$GOWA_BASIC_AUTH" \
  --webhook="$WEBHOOK" \
  --webhook-secret="$WHATSAPP_WEBHOOK_SECRET" \
  --webhook-events=message \
  --webhook-ignore-jids=@g.us \
  --auto-download-media=true
