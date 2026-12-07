# Termux

Kurulum:

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

Betik, Node.js yoksa veya sürümü eskiyse `nodejs-lts` yükler. Aera Hybrid 1, Tucan Flash ve AERA Ultra önceden yüklüdür; API anahtarı gerekmez.

İsteğe bağlı: depolama erişimi için `termux-setup-storage`, Termux araçları için `pkg install -y termux-api` çalıştırın. Termux araçlarını kullanmak için Android'de Termux:API uygulaması da gerekir.

## Temel komutlar

| Komut | Açıklama |
| --- | --- |
| `aera` | Etkileşimli sohbeti açar |
| `aera "soru"` | Tek seferlik soru sorar |
| `aera chat --model flash "Sadece tamam yaz"` | Tucan Flash ile sohbet eder |
| `aera chat --model ultra "Sadece tamam yaz"` | AERA Ultra ile sohbet eder |
| `aera models list` | Kullanılabilir modelleri listeler |
| `aera agent "…"` | Bir ajan görevi başlatır |
| `aera doctor` | Kurulumu ve bağlantıyı denetler |
| `aera update --run` | En son sürümü yükler |
