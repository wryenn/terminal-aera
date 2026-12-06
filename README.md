<p align="center"><img src="docs/assets/banner.svg" alt="AERA terminal" width="640"></p>

# terminal-aera

**AERA için yerel öncelikli TypeScript/Node.js terminal agent'ı.** Linux, Kali, Windows ve Termux'ta Node.js 20+ ile çalışır; runtime bağımlılığı gerektirmez. Web API ve CLI'nin paylaştığı protokol istemcisi yalnızca `fetch` kullanır.

```sh
curl -fsSL https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.sh | sh
aera models add
aera
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.ps1 | iex
aera models add
aera
```

Termux'ta önce [platform adımlarını](docs/termux.md) uygulayın. Node.js yoksa Linux/Windows kurulum betiği son GitHub Release ikilisini kullanır. Ayrıntılar: [kurulum](docs/kurulum.md), [Termux](docs/termux.md), [güvenlik](docs/guvenlik.md), [Core ve eşleştirme](docs/core-ve-eslestirme.md), [React Native](docs/react-native.md).

## Komutlar

| Komut | İşlev |
| --- | --- |
| `aera` / `aera chat` | İnteraktif terminal sohbeti |
| `aera agent <hedef>` | İzin profili ve checkpoint'lerle agent görevi |
| `aera models add/list/test/default/remove` | API, yerel model ve AERA kataloğu |
| `aera tools` | Ortama göre açık araçlar ve izinleri |
| `aera bots`, `aera memory`, `aera history`, `aera config` | Botlar, kalıcı notlar, sohbet geçmişi ve ayarlar |
| `aera core`, `aera device` | Yerel/uzak HTTP Core ve cihaz eşleştirme |
| `aera run`, `aera sync` | Run izleme, onay, rollback ve şifreli yedek |
| `aera status`, `aera doctor`, `aera update` | Durum ve teşhis |

Tam yardım: `aera --help`. `AERA_HOME` ile veri dizini değiştirilebilir; varsayılan `~/.aera`'dır.

## İzinler

| Yetenek | `safe` | `standard` | `full` |
| --- | --- | --- | --- |
| Dosya okuma, web, git durum/fark | ✓ | ✓ | ✓ |
| Çalışma klasöründe dosya yazma/düzenleme | — | ✓ | ✓ |
| Shell, kod, silme, commit | — | Her çağrıda onay | Her çağrıda onay |
| Çalışma alanı dışı dosya yolu | — | — | ✓ |
| `~/.aera/keys.json` üzerine yazma | — | — | — |

Core varsayılan olarak loopback'te dinler ve sağlık kontrolü dışındaki isteklerde Bearer token ister.

## Geliştirme

```sh
npm ci
npm run lint
npm test
npm run build
```

MIT lisansı. API anahtarlarını sohbet istemlerine veya herkese açık depolara eklemeyin.
