# AERA Terminal

Yerel öncelikli terminal sohbeti ve ajanı. Node.js 20+ gerekir; Linux'ta Node.js yoksa kurulum betiği hazır ikiliyi yükler. Windows'ta da Node.js yoksa hazır ikili yüklenir.

Aera Hybrid 1, Tucan Flash ve AERA Ultra önceden yüklüdür; kullanmak için API anahtarı gerekmez.

## Sürüm 0.3.1

- **Hibrit modeller:** Aera Hybrid 1 (varsayılan, kısa muhakeme), Tucan Flash (muhakemesiz, en hızlı) ve AERA Ultra (en derin muhakeme). Üçü de Tucan 4.1 Flash üzerinde çalışır; `/ultra` her modelde en derin muhakemeyi açar.

- **Tek ekran:** `aera` ortada AERA logosu ve altında yazma kutusuyla açılır. Ayrı sayfa ve yan panel yoktur.
- **Kısayollar:** `shift+tab` ajan ve sohbet modu arasında geçer. `ctrl+p` komut paletini açar. Model adına dokunmak model seçiciyi açar.
- **Kullanım:** Ekranda oturumun token sayısı, AERA modelleri için tahmini dolar ve günlük limit görünür. `/kullanim` ayrıntıyı yazar.
- **Ajan:** Planlayıcı işi Geliştirici, Araştırma, Hata Ayıklayıcı, Dosya, Test ve Sistem rollerine böler. Kritik işlemler onay ister. `/geri` değişiklikleri onayla geri alır.
- Dokunmatik/fare desteğini kapatmak için `AERA_MOUSE=0`, animasyonları kapatmak için `AERA_TUI_ANIM=0` kullanın. `aera --line` satır modunu açar.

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
| `/ekle` | Etkileşimli sohbette API veya yerel model ekler |
| `/kullanim` | Oturumun token ve tahmini maliyetini gösterir |
| `aera models list` | Kullanılabilir modelleri listeler |
| `aera agent "…"` | Bir ajan görevi başlatır |
| `aera doctor` | Kurulumu ve bağlantıyı denetler |
| `aera update --run` | En son sürümü yükler |

Daha fazla seçenek için `aera --help` komutunu çalıştırın.
