# AERA Terminal

Yerel öncelikli terminal sohbeti ve ajanı. Node.js 20+ gerekir; Linux'ta Node.js yoksa kurulum betiği hazır ikiliyi yükler. Windows'ta da Node.js yoksa hazır ikili yüklenir.

Aera Hybrid 1, Tucan Flash ve AERA Ultra önceden yüklüdür; kullanmak için API anahtarı gerekmez.

## Kurulum

Linux, Kali, Termux ve macOS:

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

macOS'ta önce Node.js 20+ kurun. Termux'ta betik Node.js yoksa veya sürümü eskiyse yükler. İsteğe bağlı Android izinleri için `termux-setup-storage`, Termux araçları için `pkg install -y termux-api` çalıştırın.

Windows PowerShell:

```powershell
irm https://github.com/wryenn/terminal-aera/releases/latest/download/install.ps1 | iex
```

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

Daha fazla seçenek için `aera --help` komutunu çalıştırın.
