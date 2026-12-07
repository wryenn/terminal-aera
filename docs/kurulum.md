# Kurulum

AERA Terminal, Linux, Termux, macOS ve Windows'ta kullanılabilir. Kurulum betikleri resmi `wryenn/terminal-aera` sürümündeki dosyaları indirir; Linux ve Windows'ta Node.js 20+ yoksa desteklenen platform için tek dosyalı uygulama kullanılır. macOS'ta Node.js 20+ gerekir.

## Termux (Android)

### Gereksinimler

Güncel Termux, internet bağlantısı ve `curl` gerekir. Node.js 20+ yoksa kurulum betiği Termux deposundan `nodejs-lts` yükler. İsteğe bağlı Android depolama erişimi için `termux-setup-storage`; Android araçları için Termux:API uygulaması ve `termux-api` paketi gerekir.

```sh
pkg install -y curl
```

İsteğe bağlı Android depolama veya Termux:API erişimi:

```sh
termux-setup-storage
pkg install -y termux-api
```

### Kurulum ve PATH

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

Betik `aera` başlatıcısını `$PREFIX/bin/aera` konumuna yazar. Termux bu dizini varsayılan olarak PATH'e ekler; yeni bir Termux oturumu açın. Aynı oturumda komut bulunamazsa:

```sh
export PATH="$PREFIX/bin:$PATH"
hash -r
```

### Doğrulama ve ilk kullanım

```sh
aera --version
aera models list
aera doctor
```

`aera models list` çıktısında **Aera Hybrid 1**, **Tucan Flash** ve **AERA Ultra** bulunmalıdır. `doctor`, kurulum dizinini, Termux izinlerini ve AERA sunucu bağlantısını denetler.

İlk sohbet ve hazır modeller:

```sh
aera chat --model "Aera Hybrid 1" "Sadece tamam yaz"
aera chat --model "Tucan Flash" "Sadece tamam yaz"
aera chat --model "AERA Ultra" "Sadece tamam yaz"
```

Araçlı görevlerde izin profilini açıkça seçin:

```sh
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile safe
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile standard
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile full
```

Kullanıcı API modelini eklemek için `aera models add` çalıştırın; anahtar gizli istemde girilir ve sağlayıcı/model seçimi ekranda yapılır. Anahtarı komut satırına yazmayın. Ollama kurulu ve çalışır durumdaysa:

```sh
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

Etkileşimli sohbette `/ekle` ile API veya yerel model ekleyin; `/hepsi` tüm uygun modelleri aynı anda çalıştırmayı kalıcı olarak açıp kapatır. Tek seferlik kullanım için `aera chat --all "soru"` komutunu çalıştırın.

Güncelleme:

```sh
aera update
aera update --run
```

### Tam kaldırma

Anahtar ve ayarlar `~/.aera` altında saklanır. İhtiyacınız varsa önce yedekleyin.

```sh
npm uninstall -g aera-cli
rm -f "$PREFIX/bin/aera"
rm -rf "$HOME/.aera"
```

Özel bir `AERA_HOME` ayarladıysanız, bu klasörün yalnızca AERA tarafından kullanıldığından eminseniz kendiniz silin.

Termux için npm kaldırma komutu paketi, `rm` komutu Termux başlatıcısını kaldırır. Node.js'i başka uygulama kullanmıyorsa ayrıca `pkg uninstall nodejs-lts` çalıştırabilirsiniz. Termux kurulum betiği `.profile` veya `.zshrc` dosyasına PATH satırı eklemez.

### Sorun giderme

- `aera: command not found`: Yeni Termux oturumu açın; gerekirse yukarıdaki `export PATH` ve `hash -r` komutlarını çalıştırın. `command -v aera` yolu göstermelidir.
- `EALLOWREMOTE`: `npm config get prefix` ile npm önekini kontrol edin. Termux'un kendi `pkg` ve npm ortamını kullanın; başka bir sistem npm önekini Termux'a taşımayın.
- GitHub indirmeleri proxy/kurumsal ağda engelleniyorsa ağ yöneticinizin onayladığı proxy veya release aynasını kullanın. `AERA_RELEASE_URL`, kurulum ve güncelleme betiklerinin release dosyalarını aradığı temel URL'dir.
- Sohbette `429` veya `503` görülmesi kurulum hatası değildir; canlı AERA sunucusunun hız sınırı ya da geçici sunucu yanıtıdır. Bir süre sonra tekrar deneyin.

## Linux

### Gereksinimler

`curl` ve CA sertifikaları gerekir. Node.js 20+ ve npm varsa paket npm global önekine, yazma izni yoksa `$HOME/.local` önekine kurulur. Node.js 20+ yoksa betik x86-64 veya ARM64 tek dosyalı sürümü `$HOME/.local/bin/aera` konumuna yükler.

Dağıtımınıza göre eksik indirme araçlarını kurun:

```sh
sudo apt-get update && sudo apt-get install -y curl ca-certificates
```

Fedora:

```sh
sudo dnf install -y curl ca-certificates
```

Arch Linux:

```sh
sudo pacman -Syu --needed curl ca-certificates
```

Alpine Linux:

```sh
apk add --no-cache curl ca-certificates nodejs npm
```

Alpine'de Node.js 20+ kullanın; glibc tabanlı Linux ikilisini Alpine/musl üzerinde çalıştırmaya güvenmeyin.

### Kurulum ve PATH

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

Betik PATH'e `$HOME/.local/bin` eklediyse Bash veya POSIX kabuğunda:

```sh
. "$HOME/.profile"
hash -r
```

Zsh kullanıyorsanız:

```sh
source "$HOME/.zshrc"
rehash
```

Betik `.profile` dosyasına, Zsh veya macOS algıladığında ayrıca `.zshrc` dosyasına şu iki satırı ekler; tam yol kullanıcı hesabınıza göre değişir:

```sh
PATH="/home/kullanici/.local/bin:$PATH"
export PATH
```

### Doğrulama ve ilk kullanım

```sh
aera --version
aera models list
aera doctor
```

Sürüm `0.2.5` olmalı; model listesinde **Aera Hybrid 1**, **Tucan Flash** ve **AERA Ultra** görünmelidir. `doctor`, yerel kurulum ve canlı AERA bağlantısını denetler.

İlk sohbet ve hazır modeller:

```sh
aera chat --model "Aera Hybrid 1" "Sadece tamam yaz"
aera chat --model "Tucan Flash" "Sadece tamam yaz"
aera chat --model "AERA Ultra" "Sadece tamam yaz"
```

Araçlı görevlerde izin profilini açıkça seçin:

```sh
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile safe
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile standard
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile full
```

Kullanıcı API modelini eklemek için `aera models add` çalıştırın; anahtar gizli istemde girilir. Anahtarı `--key` ile komut satırına vermek kabuk geçmişinde görünebilir. Ollama kurulu ve yerel sunucusu çalışıyorsa:

```sh
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

Etkileşimli sohbette `/ekle` ile API veya yerel model ekleyin; `/hepsi` tüm uygun modelleri aynı anda çalıştırmayı kalıcı olarak açıp kapatır. Tek seferlik kullanım için `aera chat --all "soru"` komutunu çalıştırın.

Güncelleme:

```sh
aera update
aera update --run
```

### Tam kaldırma

Kurulum yönteminiz için uygun satırı seçin; aynı anda yalnızca bir kaldırma seçeneği gerekir:

```sh
npm uninstall -g aera-cli
npm uninstall -g --prefix "$HOME/.local" aera-cli
rm -f "$HOME/.local/bin/aera"
```

İlk satır npm global öneki; ikinci satır npm'in kullanıcı öneki; üçüncü satır tek dosyalı Linux sürümü içindir. Ardından:

```sh
rm -rf "$HOME/.aera"
```

Özel bir `AERA_HOME` ayarladıysanız, bu klasörün yalnızca AERA tarafından kullanıldığından eminseniz kendiniz silin.

`AERA_HOME` özel olarak ayarlanmadıysa veriler `$HOME/.aera` içindedir. PATH'e kurulum betiğinin eklediği `PATH="/.../.local/bin:$PATH"` ve `export PATH` satırlarını `.profile` ile varsa `.zshrc` dosyalarından elle silin; diğer PATH satırlarını koruyun. Yeni bir kabuk açın.

### Sorun giderme

- `aera: command not found`: Yeni kabuk açın ve yukarıdaki PATH yeniden yükleme komutunu kullanın. `command -v aera` kurulum yolunu göstermelidir.
- `EALLOWREMOTE`: `npm config get prefix` ile npm önekini kontrol edin. Kişisel, yazılabilir bir önek kullanmak için `npm config set prefix "$HOME/.local"` çalıştırıp kurulum betiğini yeniden başlatın; `$HOME/.local/bin` PATH'te olmalıdır.
- Proxy/kurumsal ağ: GitHub release sunucusuna HTTPS erişimi gerekir. Ağınız proxy kullanıyorsa şirketinizin onaylı proxy ayarını kabuğa/`curl`'e tanıtın. Kurumun sağladığı release aynası varsa `AERA_RELEASE_URL` değişkenini o aynanın `install.sh` ve sürüm varlıklarını içeren temel adresine ayarlayın.
- `429` veya `503` sohbet yanıtı kurulum hatası değildir; canlı AERA sunucusu sınırına ya da geçici sunucu hatasına işaret eder.

## macOS (zsh)

### Gereksinimler

macOS'ta Node.js 20+ ve npm zorunludur; kurulum betiği macOS için tek dosyalı ikili yüklemez. `curl` ve sistem CA sertifikaları da gerekir. Homebrew kuruluysa Node.js'i şöyle kurabilirsiniz:

```sh
brew install node
```

`node --version` çıktısındaki ana sürüm 20 veya üstü olmalıdır.

### Kurulum ve PATH

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

PATH'e `$HOME/.local/bin` eklenmişse Zsh ayarlarını mevcut kabuğa yükleyin:

```sh
source "$HOME/.zshrc"
rehash
```

macOS'ta betik gerektiğinde hem `.profile` hem `.zshrc` dosyasına `PATH="/.../.local/bin:$PATH"` ve `export PATH` satırlarını ekler. Yeni bir Terminal penceresi de güncel PATH'i alır.

### Doğrulama ve ilk kullanım

```sh
aera --version
aera models list
aera doctor
```

Sürüm `0.2.5` olmalı; model listesinde **Aera Hybrid 1**, **Tucan Flash** ve **AERA Ultra** görünmelidir. `doctor`, kurulum dizinini ve canlı AERA bağlantısını denetler.

İlk sohbet ve hazır modeller:

```sh
aera chat --model "Aera Hybrid 1" "Sadece tamam yaz"
aera chat --model "Tucan Flash" "Sadece tamam yaz"
aera chat --model "AERA Ultra" "Sadece tamam yaz"
```

Araçlı görevlerde izin profilini açıkça seçin:

```sh
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile safe
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile standard
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile full
```

Kullanıcı API modelini eklemek için `aera models add` çalıştırın; anahtar gizli istemde girilir. Anahtarı komut satırına yazmayın. Ollama kurulu ve yerel sunucusu çalışıyorsa:

```sh
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

Etkileşimli sohbette `/ekle` ile API veya yerel model ekleyin; `/hepsi` tüm uygun modelleri aynı anda çalıştırmayı kalıcı olarak açıp kapatır. Tek seferlik kullanım için `aera chat --all "soru"` komutunu çalıştırın.

Güncelleme:

```sh
aera update
aera update --run
```

### Tam kaldırma

Kurulum npm ile yapıldıysa:

```sh
npm uninstall -g aera-cli
npm uninstall -g --prefix "$HOME/.local" aera-cli
```

Kurulum tek dosyalı yerel npm öneki kullandıysa:

```sh
rm -f "$HOME/.local/bin/aera"
```

Yalnızca kurulum türünüze uygun kaldırma komutunu seçin. Ardından AERA verilerini kaldırın:

```sh
rm -rf "$HOME/.aera"
```

Özel bir `AERA_HOME` ayarladıysanız, bu klasörün yalnızca AERA tarafından kullanıldığından eminseniz kendiniz silin.

Betik PATH'e satır eklediyse `.profile` ve `.zshrc` dosyalarındaki `PATH="/.../.local/bin:$PATH"` ile hemen altındaki `export PATH` satırlarını elle silin. Başka PATH ayarlarını koruyun.

### Sorun giderme

- `aera: command not found`: Yeni Terminal penceresi açın veya `source "$HOME/.zshrc"; rehash` çalıştırın; `command -v aera` kurulum yolunu göstermelidir.
- `EALLOWREMOTE`: `npm config get prefix` ile öneki kontrol edin. Yazma izni olmayan global önek yerine `npm config set prefix "$HOME/.local"` kullanıp betiği yeniden çalıştırın.
- Proxy/kurumsal ağ: GitHub release indirmelerine HTTPS erişimi gerekir. Kurum proxy'sini şirket yönergesine göre ayarlayın; kurum aynası kullanılıyorsa `AERA_RELEASE_URL` değerini onaylı release temel URL'sine ayarlayın.
- `429`/`503` sohbet yanıtı kurulum hatası değildir; canlı AERA sunucusunun hız sınırı veya geçici arızasıdır.

## Windows PowerShell

### Gereksinimler

Windows PowerShell 5.1 veya PowerShell 7 ve HTTPS erişimi gerekir. Node.js 20+ ile npm varsa npm global paket kurulur; yoksa betik `aera.exe` dosyasını `%LOCALAPPDATA%\aera\aera.exe` yoluna indirir ve kullanıcı PATH'ine ekler.

### Kurulum ve PATH

```powershell
irm https://github.com/wryenn/terminal-aera/releases/latest/download/install.ps1 | iex
```

Kurulumdan sonra yeni bir PowerShell penceresi açın. Mevcut pencerede tek dosyalı kurulumun PATH'ini yenilemek için:

```powershell
$env:Path = "$env:LOCALAPPDATA\aera;$env:Path"
```

### Doğrulama ve ilk kullanım

```powershell
aera --version
aera models list
aera doctor
```

Sürüm `0.2.5` olmalı; model listesinde **Aera Hybrid 1**, **Tucan Flash** ve **AERA Ultra** görünmelidir.

İlk sohbet ve hazır modeller:

```powershell
aera chat --model "Aera Hybrid 1" "Sadece tamam yaz"
aera chat --model "Tucan Flash" "Sadece tamam yaz"
aera chat --model "AERA Ultra" "Sadece tamam yaz"
```

Araçlı görevlerde izin profilini açıkça seçin:

```powershell
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile safe
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile standard
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile full
```

Kullanıcı API modelini eklemek için `aera models add` çalıştırın; anahtar gizli istemde girilir. Anahtarı komut satırına yazmayın. Ollama kurulu ve yerel sunucusu çalışıyorsa:

```powershell
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

Etkileşimli sohbette `/ekle` ile API veya yerel model ekleyin; `/hepsi` tüm uygun modelleri aynı anda çalıştırmayı kalıcı olarak açıp kapatır. Tek seferlik kullanım için `aera chat --all "soru"` komutunu çalıştırın.

Güncelleme:

```powershell
aera update
aera update --run
```

### Tam kaldırma

Kurulum npm ile yapıldıysa:

```powershell
npm uninstall -g aera-cli
```

Tek dosyalı kurulumu ve kullanıcı PATH girdisini kaldırmak için:

```powershell
$installDir = Join-Path $env:LOCALAPPDATA 'aera'
Remove-Item -LiteralPath $installDir -Recurse -Force -ErrorAction SilentlyContinue
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$parts = $userPath -split ';' | Where-Object { $_ -and $_.TrimEnd('\') -ne $installDir.TrimEnd('\') }
[Environment]::SetEnvironmentVariable('Path', ($parts -join ';'), 'User')
```

Ardından AERA ayarlarını ve anahtarlarını kaldırın:

```powershell
Remove-Item -LiteralPath (Join-Path $HOME '.aera') -Recurse -Force -ErrorAction SilentlyContinue
```

Özel bir `AERA_HOME` ayarladıysanız, bu klasörün yalnızca AERA tarafından kullanıldığından eminseniz kendiniz silin.

Yeni PowerShell penceresi açın. Npm global kurulumu kullandıysanız bu kaldırma `npm uninstall -g aera-cli` ile yapılır; `%LOCALAPPDATA%\aera` PATH girdisi npm global kurulum için eklenmez.

### Sorun giderme

- `aera` bulunamıyor: Yeni PowerShell penceresi açın. Mevcut oturum için `$env:Path = "$env:LOCALAPPDATA\aera;$env:Path"` çalıştırıp `Get-Command aera` ile doğrulayın.
- `EALLOWREMOTE`: Node.js/npm önekini `npm config get prefix` ile kontrol edin. Kullanıcıya ait bir npm öneki belirleyip npm kurulumunu yeniden deneyin; yönetici kabuğunda çalıştırmak zorunlu değildir.
- Execution Policy engeli: Yalnızca mevcut PowerShell sürecinde `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` çalıştırın ve kurulum satırını yeniden deneyin. cmd.exe için verilen kurulum satırı zaten `-ExecutionPolicy Bypass` kullanır.
- Proxy/kurumsal ağ: PowerShell'in sistem proxy ayarını ve şirketin HTTPS izinlerini kontrol edin. Release aynası kullanılıyorsa betikten önce `AERA_RELEASE_URL` ortam değişkenini kurumun verdiği gerçek release temel URL'sine ayarlayın.
- Sohbette `429` veya `503` görülmesi kurulumun bozuk olduğunu göstermez; canlı AERA sunucusunun geçici yanıtı veya hız sınırıdır.

## Windows cmd.exe

### Gereksinimler

Windows PowerShell ve HTTPS erişimi gerekir; Node.js 20+ varsa npm paketi yüklenir, yoksa kurulum betiği tek dosyalı `aera.exe` sürümünü kullanır. `cmd.exe` satırı PowerShell'i yalnızca yükleyici betiğini çalıştırmak için çağırır.

### Kurulum ve PATH

İstendiği gibi, cmd.exe için yükleyici satırı:

```cmd
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://github.com/wryenn/terminal-aera/releases/latest/download/install.ps1 | iex"
```

Yeni bir Komut İstemi açın; Windows kullanıcı PATH'i yeni süreçte yenilenir. Tek dosyalı kurulum için mevcut cmd.exe oturumunda da:

```cmd
set "PATH=%LOCALAPPDATA%\aera;%PATH%"
```

### Doğrulama ve ilk kullanım

```cmd
aera --version
aera models list
aera doctor
```

Sürüm `0.2.5` olmalı; model listesinde **Aera Hybrid 1**, **Tucan Flash** ve **AERA Ultra** görünmelidir.

İlk sohbet ve hazır modeller:

```cmd
aera chat --model "Aera Hybrid 1" "Sadece tamam yaz"
aera chat --model "Tucan Flash" "Sadece tamam yaz"
aera chat --model "AERA Ultra" "Sadece tamam yaz"
```

Araçlı görevlerde izin profilini açıkça seçin:

```cmd
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile safe
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile standard
aera agent "Yalnızca bu klasördeki dosya adlarını listele; dosya değiştirme." --profile full
```

Kullanıcı API modelini eklemek için `aera models add` çalıştırın; anahtar gizli istemde girilir. Ollama kurulu ve yerel sunucusu çalışıyorsa:

```cmd
ollama pull llama3.2
aera models add --local ollama --model llama3.2 --category text
```

Etkileşimli sohbette `/ekle` ile API veya yerel model ekleyin; `/hepsi` tüm uygun modelleri aynı anda çalıştırmayı kalıcı olarak açıp kapatır. Tek seferlik kullanım için `aera chat --all "soru"` komutunu çalıştırın.

Güncelleme:

```cmd
aera update
aera update --run
```

### Tam kaldırma

Kurulum npm ile yapıldıysa:

```cmd
npm uninstall -g aera-cli
```

Tek dosyalı kurulumu ve kullanıcı PATH girdisini PowerShell üzerinden kaldırın:

```cmd
powershell -NoProfile -Command "$installDir = Join-Path $env:LOCALAPPDATA 'aera'; Remove-Item -LiteralPath $installDir -Recurse -Force -ErrorAction SilentlyContinue; $userPath = [Environment]::GetEnvironmentVariable('Path', 'User'); $parts = $userPath -split ';' | Where-Object { $_ -and $_.TrimEnd('\') -ne $installDir.TrimEnd('\') }; [Environment]::SetEnvironmentVariable('Path', ($parts -join ';'), 'User')"
powershell -NoProfile -Command "Remove-Item -LiteralPath (Join-Path $env:USERPROFILE '.aera') -Recurse -Force -ErrorAction SilentlyContinue"
```

Özel bir `AERA_HOME` ayarladıysanız, bu klasörün yalnızca AERA tarafından kullanıldığından eminseniz kendiniz silin.

Npm global kurulumu için ilk komut `npm uninstall -g aera-cli` yeterlidir. Sonrasında yeni cmd.exe açın.

### Sorun giderme

- `aera` bulunamıyor: Yeni Komut İstemi açın; tek dosyalı kurulum için `set "PATH=%LOCALAPPDATA%\aera;%PATH%"` çalıştırın ve `where aera` ile yolu kontrol edin.
- `EALLOWREMOTE`: Npm global önekini `npm config get prefix` ile görün. Kullanıcıya ait npm öneki kullanıp npm kurulumunu yeniden deneyin; yönetici olarak çalıştırmak zorunlu değildir.
- Execution Policy: Yukarıdaki cmd.exe yükleme satırı PowerShell'e `-ExecutionPolicy Bypass` verir. Yine de engellenirse PowerShell bölümündeki süreç kapsamlı çözümü kullanın.
- Proxy/kurumsal ağ: HTTPS ile GitHub release dosyalarına erişim gerekir. Kurum proxy'si veya release aynası için ağ yöneticisinin verdiği ayarları kullanın; `AERA_RELEASE_URL` değişkeni yükleyici ve güncelleyicinin release temel adresini değiştirir.
- `429` veya `503` sohbet yanıtı kurulum hatası değildir; canlı AERA sunucusu sınırlaması veya geçici sunucu hatasıdır.
