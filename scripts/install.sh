#!/bin/sh
set -eu

release_url="https://github.com/wryenn/terminal-aera/releases/latest/download"

is_termux=0
if [ -n "${TERMUX_VERSION:-}" ] || printf '%s' "${PREFIX:-}" | grep -q 'com.termux'; then
  is_termux=1
fi
if [ "$is_termux" -eq 1 ]; then
  if command -v pkg >/dev/null 2>&1; then
    pkg install -y nodejs-lts git
  fi
  npm i -g "$release_url/aera-cli.tgz"
  exit 0
fi

if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
  prefix="$(npm config get prefix)"
  if [ "$(id -u)" -eq 0 ] || [ -w "$prefix" ]; then
    npm i -g "$release_url/aera-cli.tgz"
  else
    mkdir -p "$HOME/.local"
    npm i -g --prefix "$HOME/.local" "$release_url/aera-cli.tgz"
    case ":${PATH}:" in
      *":$HOME/.local/bin:"*) ;;
      *) printf '\nPATH="$HOME/.local/bin:$PATH"\nexport PATH\n' >> "$HOME/.profile" ;;
    esac
    printf 'PATH notuna eklendi: %s/.local/bin\n' "$HOME"
  fi
  exit 0
fi

arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) asset="aera-linux-x64" ;;
  aarch64|arm64) asset="aera-linux-arm64" ;;
  *) printf 'Desteklenmeyen mimari: %s\n' "$arch" >&2; exit 1 ;;
esac
install_dir="$HOME/.local/bin"
mkdir -p "$install_dir"
curl -fsSL "$release_url/$asset" -o "$install_dir/aera"
chmod +x "$install_dir/aera"
case ":${PATH}:" in
  *":$install_dir:"*) ;;
  *) printf '\nPATH="$HOME/.local/bin:$PATH"\nexport PATH\n' >> "$HOME/.profile"; printf 'PATH notuna eklendi: %s\n' "$install_dir" ;;
esac
printf 'Kurulum tamamlandı: %s/aera\n' "$install_dir"
