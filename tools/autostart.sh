#!/bin/sh
# Starts malkuth at login, as a systemd user service, so it's up after a reboot when the sleeping agents' banner
# is most useful, and comes back if it crashes.
#
#   tools/autostart.sh install [--watch]   write ~/.config/systemd/user/malkuth.service, enable it, start it if the
#                                          port's free (--watch: node --watch, restarting on edits; but then a crash
#                                          waits for an edit instead of restarting)
#   tools/autostart.sh uninstall           stop it, disable it, remove the unit
#   tools/autostart.sh status              systemctl's word on it (logs: journalctl --user -u malkuth -f)
#   tools/autostart.sh unit [--watch]      print the unit it would write, and change nothing
#
# It runs in the graphical session (after uwsm/Hyprland have put WAYLAND_DISPLAY and HYPRLAND_INSTANCE_SIGNATURE in
# systemd's environment, which Focus terminal and opening terminals need), or at login with no desktop (an outpost).
# The PATH is the one you install it from, so the agents it launches find claude, omp, pi and hermes as your shell does.
# Its port and other settings come from malkuth's .env (MALKUTH_PORT and the rest), as when you run it by hand.
set -eu

here=$(cd "$(dirname "$0")/.." && pwd)
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
unit="$units/malkuth.service"
cmd=${1:-status}
watch=
[ "${2:-}" = "--watch" ] && watch="--watch "

port() {
  p=${MALKUTH_PORT:-}
  [ -z "$p" ] && [ -f "$here/.env" ] && p=$(sed -n 's/^[[:space:]]*MALKUTH_PORT[[:space:]]*=[[:space:]]*//p' "$here/.env" | tr -d "\"' " | tail -n 1)
  echo "${p:-4747}"
}

unit_text() {
  node=$(command -v node || true)
  [ -n "$node" ] || { echo "autostart: no node on your PATH" >&2; exit 1; }
  if systemctl --user is-active --quiet graphical-session.target 2>/dev/null; then
    after="After=graphical-session.target
PartOf=graphical-session.target"
    wanted=graphical-session.target
  else
    after=
    wanted=default.target
  fi
  cat <<EOF
# Written by malkuth's tools/autostart.sh; tools/autostart.sh uninstall removes it.
[Unit]
Description=malkuth, the map of your coding agents (http://127.0.0.1:$(port))
$after
StartLimitIntervalSec=60
StartLimitBurst=5

[Service]
Type=simple
WorkingDirectory=$here
Environment="PATH=$(printf '%s' "$PATH" | sed 's/%/%%/g')"
ExecStart="$node" ${watch}"$here/server.js"
Restart=on-failure
RestartSec=5

[Install]
WantedBy=$wanted
EOF
}

case "$cmd" in
  unit)
    unit_text
    ;;
  install)
    text=$(unit_text)
    mkdir -p "$units"
    printf '%s\n' "$text" > "$unit"
    systemctl --user daemon-reload
    systemctl --user enable malkuth.service
    echo "autostart: wrote $unit; malkuth now starts at login"
    p=$(port)
    if command -v ss >/dev/null && ss -Hltn "sport = :$p" 2>/dev/null | grep -q .; then
      echo "autostart: something already listens on port $p (a malkuth you started by hand?): stop it, then"
      echo "           systemctl --user start malkuth   (or it starts at your next login)"
    else
      systemctl --user start malkuth.service
      echo "autostart: started: http://127.0.0.1:$p  (logs: journalctl --user -u malkuth -f)"
    fi
    ;;
  uninstall)
    systemctl --user disable --now malkuth.service 2>/dev/null || true
    rm -f "$unit"
    systemctl --user daemon-reload
    echo "autostart: removed; malkuth no longer starts at login"
    ;;
  status)
    if [ -f "$unit" ]; then systemctl --user status malkuth.service --no-pager || true; else echo "autostart: not installed (tools/autostart.sh install)"; fi
    ;;
  *)
    sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
