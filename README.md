<p align="center"><img src="docs/assets/banner.svg" alt="AERA terminal" width="640"></p>

# terminal-aera

**AERA için yerel öncelikli TypeScript/Node.js terminal agent'ı.** CLI, Node.js 20+ ile Linux, Kali, Windows ve Termux'ta çalışır. npm kurulumu gerekli çalışma zamanı bağımlılıklarını yükler; yayınlanan tek dosyalı ikililer Node.js kurulumu gerektirmez.

## Hızlı kurulum

### Linux ve Kali

```sh
curl -fsSL https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.sh | sh
```

Node.js 20+ varsa betik npm paketini yükler; yoksa veya sürüm eskiyse desteklenen Linux mimarisi için son GitHub Release ikilisini `~/.local/bin/aera` konumuna indirir. `~/.local/bin` PATH içinde değilse terminali yeniden açın veya dizini PATH'e ekleyin.

### Windows

PowerShell:

```powershell
irm https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.ps1 | iex
```

Komut İstemi (`cmd.exe`):

```cmd
powershell -c "irm https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.ps1 | iex"
```

Node.js 20+ varsa npm paketi yüklenir; yoksa veya sürüm eskiyse ikili `%LOCALAPPDATA%\aera\aera.exe` konumuna indirilir.

### Termux

```sh
pkg update && pkg install -y nodejs-lts git
termux-setup-storage
# Termux araçları gerekiyorsa isteğe bağlı:
pkg install -y termux-api
curl -fsSL https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.sh | sh
```

`termux-api` araçları için Android'de Termux:API uygulamasını da yükleyin. API araçlarına ihtiyacınız yoksa bu adımı atlayabilirsiniz.

### npm ile doğrudan kurulum

```sh
npm i -g github:wryenn/terminal-aera
```

### Kaynak koddan kurulum

```sh
git clone https://github.com/wryenn/terminal-aera.git
cd terminal-aera
npm ci
npm run build
npm link
```

### Tek dosyalı ikili derleme

Depo kökünde Bun ile derleyin:

```sh
bun build --compile --target=bun-linux-x64 src/cli/index.ts --outfile aera-linux-x64
bun build --compile --target=bun-linux-arm64 src/cli/index.ts --outfile aera-linux-arm64
bun build --compile --target=bun-windows-x64 src/cli/index.ts --outfile aera-win-x64.exe
```

## İlk çalıştırma

Önce bir model ekleyin. API anahtarı isteyen sağlayıcılar için `aera models add` anahtarı gizli olarak ister; anahtar `~/.aera/keys.json` içinde saklanır. Örneğin OpenAI anahtarını gizli isteme yapıştırın ve `gpt-4o` modelini seçin:

```sh
aera models add
aera models list
aera models test gpt-4o
aera models default openai:gpt-4o
```

Otomasyon için sağlayıcı, model ve kategori de belirtilebilir. Komut satırı argümanları yerel süreç listesinde görünebileceğinden mümkünse gizli istemi tercih edin:

```sh
aera models add --provider openai --key "$OPENAI_API_KEY" --model gpt-4o --category text
```

Yerel Ollama örneği:

```sh
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

AERA kataloğunu kullanmak için `AERA_API_URL` değişkenine AERA API'sinin temel adresini verin:

```sh
export AERA_API_URL="https://aera.example"
aera models add --provider aera --model model-id --category text
aera models list
```

`--category` değeri `text`, `image` veya `audio` olabilir. Ekleme sırasında sağlayıcıdan erişilebilen modeller taranır; model adı elle de verilebilir. `aera models default <ad>` varsayılan modeli değiştirir, `aera models remove <ad>` kayıtlı bir modeli kaldırır.

## Günlük kullanım

### Sohbet

`aera` veya `aera chat` etkileşimli terminal sohbetini açar. Tek seferlik sorular:

```sh
aera chat "Git çalışma ağacımı özetle"
aera "Bu klasördeki notları özetle"
```

Standart girdiyi bağlam olarak aktarabilirsiniz:

```sh
printf '%s\n' "Buraya özetlenecek metin gelir." | aera chat "Bu metni üç maddede özetle"
```

Etkileşimli TUI'de `/model`, `/agent`, `/profile`, `/tools`, `/bot`, `/memory`, `/history`, `/clear`, `/help` ve `/exit` komutları bulunur. `--model <ad>` ile model, `--bot <ad>` ile bot seçilebilir. `--json` makine tarafından okunabilir çıktı verir; `--no-color` renkleri kapatır.

### Agent görevi

```sh
aera agent "testleri çalıştır ve başarısızlıkları açıkla" --profile safe --cwd ./proje
aera agent "logları incele" --profile standard --max-steps 12
```

`--profile` değeri `safe`, `standard` veya `full` olabilir. Atlanırsa yapılandırılmış varsayılan profil kullanılır. `--cwd` çalışma klasörünü belirtir. `--max-steps` adım sayısını sınırlar.

> **Dikkat:** `--yes`, kritik araç çağrılarını otomatik onaylar. Yalnızca görevin ve çalışma alanının güvenilir olduğundan eminseniz kullanın; bu seçenek varsayılan değildir.

### Run yönetimi

```sh
aera run list
aera run show <run-id>
aera run watch <run-id>
aera run rollback <run-id>
aera run cancel <run-id>
aera run approve <run-id>
aera run deny <run-id>
```

`approve`, `deny` ve `cancel` için Core bağlantısı gerekir. `rollback`, kaydedilmiş checkpoint'leri kullanarak dosya değişikliklerini geri alır.

### Araçlar, botlar, bellek ve ayarlar

```sh
aera tools list
aera tools info web_fetch
aera bots list
aera bots create planlayici "Önce kısa bir plan çıkar, sonra uygula."
aera bots use planlayici
aera memory add "Projede test komutu npm test."
aera memory list
aera memory forget 1
aera history list
aera history show <session-id>
aera config get permissions.profile
aera config set permissions.profile '"safe"'
aera config path
```

`aera tools` bulunduğunuz ortam ve izin profiline göre kullanılabilir araçları gösterir; `info` tek bir aracın ayrıntısını verir. `aera bots remove <ad>` botu siler. `aera memory export` belleği dışa aktarır. `aera config edit` yapılandırma dosyasını varsayılan editörle açar.

## Core ve cihazlar

Core varsayılan olarak `127.0.0.1:7788` üzerinde dinler. Temel yönetim:

```sh
aera core start
aera core status
aera core logs
aera core stop
```

LAN erişimi ve özel port için:

```sh
aera core start --lan --port 7788
```

`aera core serve --lan --port 7788` Core'u ön planda çalıştırır. Durdurmak için `Ctrl+C` kullanın. LAN erişimini yalnızca güvenilir ağlarda açın.

### PC ile telefonu LAN üzerinden eşleştirme

1. PC'de Core'u LAN arayüzünde başlatın: `aera core start --lan`.
2. PC'de tek seferlik cihaz kimlik bilgisini üretin: `aera device pair --name pc`.
3. PC'nin verdiği LAN adresini ve token'ı telefonda kullanın:

   ```sh
   aera device connect 192.168.1.20:7788 --token <PC'de-verilen-token> --name telefon
   ```

4. `aera device list` ile eşleşen cihazları, `aera device revoke <ad>` ile erişimi yönetebilirsiniz.

Tailscale kullanıyorsanız `host:port` yerine PC'nin Tailscale IP adresini verin; iki cihazın da aynı tailnet'te olduğundan emin olun. SSH tüneli için telefonda/istemcide tüneli açık tutun, ardından yerel uca bağlanın:

```sh
ssh -N -L 7788:127.0.0.1:7788 user@pc
aera device connect 127.0.0.1:7788 --token <PC'de-verilen-token> --name telefon
```

## Şifreli sync

Sync dışa aktarımı parola ile AES-256-GCM kullanarak şifreler. Anahtarlar varsayılan olarak dışarıda bırakılır:

```sh
aera sync export ~/aera-sync.json
aera sync status
aera sync import ~/aera-sync.json
```

API anahtarlarını da yedeğe eklemek için dışa aktarımda açıkça `--include-keys` kullanın; dosya daha hassas hale gelir. Güçlü ve ayrı bir parola seçin, dosyayı güvenli bir yerde saklayın.

## Bakım ve kaldırma

```sh
aera status
aera doctor
aera update
aera update --run
```

`status` ortamı, profili, Core'u ve modelleri özetler. `doctor` kurulum, izinler, sağlayıcı bağlantısı ve Core'u denetler. `update` güncelleme komutunu gösterir; `--run` npm paketini GitHub'dan yüklemeyi dener. Release ikilisiyle kurulum yaptıysanız yeni ikiliyi [GitHub Releases](https://github.com/wryenn/terminal-aera/releases/latest) sayfasından indirin.

Ayrı bir `aera uninstall` komutu yoktur. npm ile kurulduysa Linux, Windows veya Termux'ta:

```sh
npm uninstall -g aera-cli
```

Linux kurulum betiği npm'i kullanıcı önekiyle kurduysa:

```sh
npm uninstall -g --prefix "$HOME/.local" aera-cli
```

Linux release ikilisi için:

```sh
rm -f "$HOME/.local/bin/aera"
```

Windows release ikilisini PowerShell'den kaldırın; ardından gerekirse kullanıcı PATH'indeki `%LOCALAPPDATA%\aera` girdisini de silin:

```powershell
Remove-Item "$env:LOCALAPPDATA\aera\aera.exe"
```

## İzin profilleri

| Yetenek | `safe` | `standard` | `full` |
| --- | --- | --- | --- |
| Dosya okuma, web, git durum/fark | ✓ | ✓ | ✓ |
| Çalışma klasöründe dosya yazma/düzenleme | — | ✓ | ✓ |
| Shell, kod, silme, commit | — | Her çağrıda onay | Her çağrıda onay |
| Çalışma alanı dışı dosya yolu | — | — | ✓ |
| `~/.aera/keys.json` üzerine yazma | — | — | — |

Core varsayılan olarak loopback'te dinler ve sağlık kontrolü dışındaki isteklerde Bearer token ister. API anahtarlarını sohbet istemlerine veya herkese açık depolara eklemeyin. `AERA_HOME` ile veri dizinini değiştirebilirsiniz; varsayılan Unix yolu `~/.aera`'dır.

## Ayrıntılı belgeler

- [Kurulum](docs/kurulum.md)
- [Termux](docs/termux.md)
- [Güvenlik modeli](docs/guvenlik.md)
- [Core ve eşleştirme](docs/core-ve-eslestirme.md)
- [React Native](docs/react-native.md)

## Geliştirme

```sh
npm ci
npm run lint
npm test
npm run build
```

MIT lisansı.
