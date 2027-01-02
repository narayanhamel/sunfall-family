#!/bin/bash
# Turns a fresh Ubuntu server into a SUNFALL server. Run it again at any time to update it.
# As the start script of a new machine (cloud-init), or by hand:
#   curl -fsSL https://raw.githubusercontent.com/narayanhamel/sunfall-family/main/server/host/install.sh | sudo bash
# There is no key or password in it, and it asks for none.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo 'Please start it with sudo.'; exit 1; }
CITIES=${CITIES:-EU001,EU002,EU003,EU004,EU005,EU006}
REPO=https://github.com/narayanhamel/sunfall-family.git
HOME_DIR=/opt/sunfall FROM=50000 TO=50999
export DEBIAN_FRONTEND=noninteractive HOME=${HOME:-/root}
# It may run by itself at the very first start of the machine, while Ubuntu is still busy with its own updates: then wait for that.
APT='apt-get -qq -o DPkg::Lock::Timeout=600'
echo '1/5 Tools'
for i in 1 2 3 4 5; do $APT update && break; sleep 15; done
$APT install -y git curl xz-utils ca-certificates iptables >/dev/null
echo '2/5 Node'
case $(uname -m) in aarch64) ARCH=arm64 ;; x86_64) ARCH=x64 ;; *) echo 'This kind of processor is not supported.'; exit 1 ;; esac
if ! [ -x $HOME_DIR/node/bin/node ] || [ "$($HOME_DIR/node/bin/node -p 'process.versions.node.split(".")[0]')" != 22 ]; then
  T=$(mktemp -d)
  cd "$T"
  curl -fsSLO https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt
  F=$(grep -o "node-v22[0-9.]*-linux-$ARCH.tar.xz" SHASUMS256.txt | head -1)
  curl -fsSLO "https://nodejs.org/dist/latest-v22.x/$F"
  grep " $F\$" SHASUMS256.txt | sha256sum -c --quiet
  mkdir -p $HOME_DIR/node
  tar -xJf "$F" -C $HOME_DIR/node --strip-components=1
  cd /
  rm -rf "$T"
fi
echo '3/5 The server itself'
id sunfall >/dev/null 2>&1 || useradd --system --home-dir /var/lib/sunfall --shell /usr/sbin/nologin sunfall
T=$(mktemp -d)
git clone -q --depth 1 "$REPO" "$T/repo"
mkdir -p $HOME_DIR/host
cp "$T"/repo/server/host/{city.cjs,index.cjs,package.json,package-lock.json} $HOME_DIR/host/
rm -rf "$T"
cd $HOME_DIR/host
PATH=$HOME_DIR/node/bin:$PATH npm ci --omit=dev --no-audit --no-fund --silent
echo '4/5 Firewall of this machine (UDP 50000 to 50999)'
iptables -C INPUT -p udp --dport $FROM:$TO -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p udp --dport $FROM:$TO -j ACCEPT
echo '5/5 Start, also after a restart of the machine'
cat >/etc/systemd/system/sunfall.service <<UNIT
[Unit]
Description=SUNFALL cities
After=network-online.target
Wants=network-online.target

[Service]
User=sunfall
StateDirectory=sunfall
WorkingDirectory=$HOME_DIR/host
Environment=CITIES=$CITIES FILES=/var/lib/sunfall/files PORTS_FROM=$FROM PORTS_TO=$TO
ExecStartPre=+/bin/sh -c 'iptables -C INPUT -p udp --dport $FROM:$TO -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p udp --dport $FROM:$TO -j ACCEPT'
ExecStart=$HOME_DIR/node/bin/node index.cjs
Restart=always
RestartSec=3
KillMode=mixed
TimeoutStopSec=10
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q sunfall
systemctl restart sunfall
sleep 12
echo
curl -s localhost:9790 || { echo 'It does not answer yet. Send Claude what this shows:'; journalctl -u sunfall -n 30 --no-pager; exit 1; }
echo
echo 'Done. The cities are open.'
