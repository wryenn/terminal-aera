#!/bin/sh
set -eu

release_url="${AERA_RELEASE_URL:-https://github.com/wryenn/terminal-aera/releases/latest/download}"
case "$release_url" in
  */) release_url=${release_url%/} ;;
esac

is_termux=0
if [ -n "${TERMUX_VERSION:-}" ] || printf '%s' "${PREFIX:-}" | grep -q 'com.termux'; then
  is_termux=1
fi

node_present=0
has_node_20=0
if command -v node >/dev/null 2>&1; then
  node_present=1
fi
if [ "$node_present" -eq 1 ] && node --version >/dev/null 2>&1 \
  && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' >/dev/null 2>&1; then
  has_node_20=1
fi

path_added=0

add_path_hint() {
  path_dir="$1"
  printf '\nPATH="%s:$PATH"\nexport PATH\n' "$path_dir" >> "$HOME/.profile"
  zsh_path=0
  case "${SHELL:-}" in
    *zsh) zsh_path=1 ;;
  esac
  if [ "$(uname -s)" = Darwin ]; then
    zsh_path=1
  fi
  if [ "$zsh_path" -eq 1 ]; then
    printf '\nPATH="%s:$PATH"\nexport PATH\n' "$path_dir" >> "$HOME/.zshrc"
  fi
  path_added=1
}

download_tgz() {
  if ! command -v curl >/dev/null 2>&1; then
    printf 'curl gerekli\n' >&2
    return 1
  fi
  tmpdir=$(mktemp -d "${TMPDIR:-/tmp}/aera.XXXXXX" 2>/dev/null || mktemp -d "$HOME/aera.XXXXXX")
  tgz="$tmpdir/aera-cli.tgz"
  trap 'rm -rf "$tmpdir"' EXIT HUP INT TERM
  curl -fsSL "$release_url/aera-cli.tgz" -o "$tgz"
}

if [ "$is_termux" -eq 1 ]; then
  prefix="${PREFIX:-}"
  if [ -z "$prefix" ]; then
    printf 'Termux PREFIX bulunamadı.\n' >&2
    exit 1
  fi
  if [ "$has_node_20" -eq 0 ]; then
    if ! command -v pkg >/dev/null 2>&1; then
      printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
      exit 1
    fi
    if [ "$node_present" -eq 1 ]; then
      if ! pkg update -y || ! pkg upgrade -y || ! pkg install -y libicu; then
        printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
        exit 1
      fi
      node_package=""
      if command -v dpkg-query >/dev/null 2>&1; then
        if dpkg-query -W -f='${Status}' nodejs 2>/dev/null | grep -q '^install ok installed$'; then
          node_package="nodejs"
        elif dpkg-query -W -f='${Status}' nodejs-lts 2>/dev/null | grep -q '^install ok installed$'; then
          node_package="nodejs-lts"
        fi
      fi
      if [ -n "$node_package" ]; then
        if ! pkg install -y --reinstall "$node_package"; then
          printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
          exit 1
        fi
      elif ! pkg install -y nodejs-lts; then
        printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
        exit 1
      fi
    elif ! pkg install -y nodejs-lts; then
      printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
      exit 1
    fi
    if ! command -v node >/dev/null 2>&1 || ! node --version >/dev/null 2>&1 \
      || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' >/dev/null 2>&1; then
      printf 'Node.js düzeltilemedi. Elle çalıştırın: pkg update -y && pkg upgrade -y && pkg install -y libicu nodejs-lts\n' >&2
      exit 1
    fi
  fi
  if ! command -v npm >/dev/null 2>&1; then
    printf 'Node.js 20+ kurun, sonra komutu tekrar çalıştırın: https://nodejs.org\n' >&2
    exit 1
  fi
  download_tgz
  npm i -g "$tgz"
  root="$(npm root -g)"
  bin="$prefix/bin/aera"
  rm -f "$bin"
  cat > "$bin" <<EOF
#!$prefix/bin/sh
exec "$prefix/bin/node" "$root/aera-cli/dist/cli/index.js" "\$@"
EOF
  chmod 755 "$bin"
  printf 'Kurulum tamamlandı. Başlatmak için: aera\n'
  exit 0
fi

if [ "$has_node_20" -eq 1 ] && command -v npm >/dev/null 2>&1; then
  prefix="$(npm config get prefix)"
  if [ "$(id -u)" -eq 0 ] || [ -w "$prefix" ]; then
    download_tgz
    npm i -g "$tgz"
  else
    install_bin="$HOME/.local/bin"
    mkdir -p "$HOME/.local"
    download_tgz
    npm i -g --prefix "$HOME/.local" "$tgz"
    case ":${PATH:-}:" in
      *":$install_bin:"*) ;;
      *)
        add_path_hint "$install_bin"
        ;;
    esac
  fi
  if [ "$path_added" -eq 1 ]; then
    printf 'PATH notuna eklendi: %s\n' "$install_bin"
  fi
  printf 'Kurulum tamamlandı. Başlatmak için: aera\n'
  exit 0
fi

if [ "$(uname -s)" != Linux ]; then
  printf 'Node.js 20+ kurun, sonra komutu tekrar çalıştırın: https://nodejs.org\n' >&2
  exit 1
fi

arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) asset="aera-linux-x64" ;;
  aarch64|arm64) asset="aera-linux-arm64" ;;
  *) printf 'Desteklenmeyen mimari: %s\n' "$arch" >&2; exit 1 ;;
esac
install_dir="$HOME/.local/bin"
mkdir -p "$install_dir"
binary_tmp="$install_dir/.aera.new.$$"
curl -fsSL "$release_url/$asset" -o "$binary_tmp"
chmod +x "$binary_tmp"
mv -f "$binary_tmp" "$install_dir/aera"
case ":${PATH:-}:" in
  *":$install_dir:"*) ;;
  *)
    add_path_hint "$install_dir"
    ;;
esac
if [ "$path_added" -eq 1 ]; then
  printf 'PATH notuna eklendi: %s\n' "$install_dir"
fi
printf 'Kurulum tamamlandı. Başlatmak için: aera\n'
