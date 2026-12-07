# AERA Terminal

Yerel öncelikli terminal sohbeti ve ajanı. Node.js 20+ gerekir; Linux'ta Node.js yoksa kurulum betiği hazır ikiliyi yükler. Windows'ta da Node.js yoksa hazır ikili yüklenir.

Aera Hybrid 1, Tucan Flash ve AERA Ultra önceden yüklüdür; kullanmak için API anahtarı gerekmez.

## Kurulum

Platformunuza uygun kurulum, PATH yenileme, doğrulama ve kaldırma adımları:

| Ortam | Ayrıntılı kurulum |
| --- | --- |
| Termux (Android) | [Termux kurulum kılavuzu](docs/kurulum.md#termux-android) |
| Linux | [Debian/Ubuntu, Fedora, Arch ve Alpine](docs/kurulum.md#linux) |
| macOS (zsh) | [macOS kurulum kılavuzu](docs/kurulum.md#macos-zsh) |
| Windows PowerShell | [PowerShell kurulum kılavuzu](docs/kurulum.md#windows-powershell) |
| Windows cmd.exe | [Komut İstemi kurulum kılavuzu](docs/kurulum.md#windows-cmdexe) |

## Temel komutlar

| Komut | Açıklama |
| --- | --- |
| `aera` | Etkileşimli sohbeti açar |
| `aera "soru"` | Tek seferlik soru sorar |
| `aera chat --model flash "Sadece tamam yaz"` | Tucan Flash ile sohbet eder |
| `aera chat --model ultra "Sadece tamam yaz"` | AERA Ultra ile sohbet eder |
| `aera chat --all "soru"` | Tüm uygun modellerden aynı anda yanıt alır |
| `/ekle` | Etkileşimli sohbette API veya yerel model ekler |
| `/hepsi` | Etkileşimli sohbette tüm modeller modunu açıp kapatır |
| `aera models list` | Kullanılabilir modelleri listeler |
| `aera agent "…"` | Bir ajan görevi başlatır |
| `aera doctor` | Kurulumu ve bağlantıyı denetler |
| `aera update --run` | En son sürümü yükler |

Daha fazla seçenek için `aera --help` komutunu çalıştırın.
