#!/usr/bin/env bash
# Sets up the always-on WhatsApp server for AlmaEd on a fresh Debian/Ubuntu box.
#
# It installs gowa as a systemd service and Caddy in front of it for automatic
# HTTPS, because AlmaEd on Vercel must reach gowa over a public HTTPS address
# and gowa itself speaks plain HTTP.
#
# Run it as root on the server (a 1 GB VPS is enough):
#
#   curl -fsSLO https://raw.githubusercontent.com/Ravi00007777/AlmaEd_1/main/scripts/setup-gowa-server.sh
#   DOMAIN=wa.example.com bash setup-gowa-server.sh
#
# Point DOMAIN's DNS A record at this server BEFORE running, or Caddy cannot
# get a certificate. Re-running is safe: it updates and restarts the service.
set -euo pipefail

VERSION=${GOWA_VERSION:-9.3.1}
DOMAIN=${DOMAIN:-}
INSTALL_DIR=/opt/gowa
ENV_FILE=/etc/gowa.env

die() { echo "Error: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "run this as root (sudo bash $0)"
[ -n "$DOMAIN" ] || die "set DOMAIN, e.g. DOMAIN=wa.example.com bash $0"

case "$(uname -m)" in
  x86_64) ARCH=amd64 ;;
  aarch64 | arm64) ARCH=arm64 ;;
  armv7l) ARCH=armv7 ;;
  *) die "unsupported CPU $(uname -m)" ;;
esac

echo "==> Installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl unzip ca-certificates debian-keyring debian-archive-keyring apt-transport-https gnupg

if ! command -v caddy >/dev/null; then
  echo "==> Installing Caddy (HTTPS)"
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt |
    tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  apt-get update -qq
  apt-get install -y -qq caddy
fi

echo "==> Downloading gowa v$VERSION ($ARCH)"
id -u gowa >/dev/null 2>&1 || useradd --system --home "$INSTALL_DIR" --shell /usr/sbin/nologin gowa
mkdir -p "$INSTALL_DIR"
tmp=$(mktemp -d)
base="https://github.com/aldinokemal/go-whatsapp-web-multidevice/releases/download/v$VERSION"
zip="whatsapp_${VERSION}_linux_${ARCH}.zip"
curl -fsSL -o "$tmp/$zip" "$base/$zip"
curl -fsSL -o "$tmp/checksums.txt" "$base/checksums.txt"
(cd "$tmp" && grep " $zip\$" checksums.txt | sha256sum -c -) || die "checksum mismatch — download not trusted"
unzip -oq "$tmp/$zip" -d "$tmp"
install -m 755 "$tmp"/whatsapp "$INSTALL_DIR/gowa"
rm -rf "$tmp"

# storages/ holds the WhatsApp sessions: lose it and both numbers must be
# paired again by scanning QR codes.
mkdir -p "$INSTALL_DIR/storages" "$INSTALL_DIR/statics"
chown -R gowa:gowa "$INSTALL_DIR"

if [ ! -f "$ENV_FILE" ]; then
  echo "==> Writing $ENV_FILE with generated secrets"
  cat >"$ENV_FILE" <<EOF
# Settings for the gowa service. Keep these in step with AlmaEd's .env.local.
GOWA_BASIC_AUTH=admin:$(openssl rand -hex 16)
WHATSAPP_WEBHOOK_SECRET=$(openssl rand -hex 32)
# Where AlmaEd receives messages. Change this to your deployed URL.
WHATSAPP_WEBHOOK_URL=https://CHANGE-ME.vercel.app/api/whatsapp/webhook
EOF
  chmod 600 "$ENV_FILE"
fi
# shellcheck disable=SC1090
. "$ENV_FILE"

echo "==> Installing the gowa service"
cat >/etc/systemd/system/gowa.service <<EOF
[Unit]
Description=gowa (WhatsApp relay for AlmaEd)
After=network-online.target
Wants=network-online.target

[Service]
User=gowa
WorkingDirectory=$INSTALL_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$INSTALL_DIR/gowa rest \\
  --port=3002 --os=Chrome \\
  --basic-auth=\${GOWA_BASIC_AUTH} \\
  --webhook=\${WHATSAPP_WEBHOOK_URL} \\
  --webhook-secret=\${WHATSAPP_WEBHOOK_SECRET} \\
  --webhook-events=message \\
  --webhook-ignore-jids=@g.us \\
  --auto-download-media=true
Restart=always
RestartSec=5
# Only this service's own directory is writable.
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
ReadWritePaths=$INSTALL_DIR

[Install]
WantedBy=multi-user.target
EOF

echo "==> Pointing $DOMAIN at gowa"
cat >/etc/caddy/Caddyfile <<EOF
# Caddy gets and renews the certificate for $DOMAIN automatically.
$DOMAIN {
	reverse_proxy 127.0.0.1:3002
}
EOF

systemctl daemon-reload
systemctl enable --now gowa >/dev/null
systemctl restart caddy
sleep 3
systemctl is-active --quiet gowa || die "gowa did not start: journalctl -u gowa -n 50"

cat <<EOF

Done. gowa is running behind https://$DOMAIN

1. Put these in AlmaEd's .env.local (and in Vercel's environment variables):

   GOWA_BASE_URL="https://$DOMAIN"
   GOWA_BASIC_AUTH="$GOWA_BASIC_AUTH"
   WHATSAPP_WEBHOOK_SECRET="$WHATSAPP_WEBHOOK_SECRET"
   WHATSAPP_ALLOWED_PHONES="<your own number, while testing>"

2. Set the webhook to your deployed AlmaEd, then restart gowa:

   nano $ENV_FILE          # WHATSAPP_WEBHOOK_URL=https://<your-app>/api/whatsapp/webhook
   systemctl restart gowa

3. Pair the two WhatsApp numbers (each QR code lasts about 30 seconds):

   AUTH='$GOWA_BASIC_AUTH'
   curl -u "\$AUTH" -X POST https://$DOMAIN/devices -H 'Content-Type: application/json' -d '{"device_id":"teacher"}'
   curl -u "\$AUTH" -X POST https://$DOMAIN/devices -H 'Content-Type: application/json' -d '{"device_id":"student"}'
   curl -u "\$AUTH" https://$DOMAIN/devices/teacher/login    # open qr_link, scan from the teacher-facing phone
   curl -u "\$AUTH" https://$DOMAIN/devices/student/login    # scan from the parent-facing phone
   curl -u "\$AUTH" https://$DOMAIN/devices                  # both should say "logged_in"

Logs: journalctl -u gowa -f
Back up $INSTALL_DIR/storages — losing it means pairing both phones again.
EOF
