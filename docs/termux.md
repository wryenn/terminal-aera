# Termux

Termux uygulamasında:

```sh
pkg update && pkg install -y nodejs-lts git
termux-setup-storage
# Termux API araçları isteğe bağlı:
pkg install -y termux-api
```

Termux API araçlarını kullanacaksanız Android'de Termux:API uygulamasını da yükleyin. Ardından:

```sh
curl -fsSL https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.sh | sh
aera models add
aera
```

Uzun görevlerde Android'in uygulamayı uyutmasını önlemek için `termux-wake-lock`, iş bitince `termux-wake-unlock` kullanın. `termux-camera-photo` ve `termux_location` gibi hassas araçlar her çağrıda onay ister. Storage erişimi için `termux-setup-storage` çalıştırın ve Android izinlerini onaylayın.

Sohbetlerde Ultra yanıt modunu `aera chat --ultra "..."` ile kullanabilir veya TUI içinde `/ultra` ile değiştirebilirsiniz. Kalıcı tercih için `aera config set ultra on|off` çalıştırın.

Termux içindeki AERA terminali bağımsız çalışır. Core kullanılırsa aynı telefonda `127.0.0.1` üzerinden erişilir.
