# Kurulum

## Linux ve Kali

```sh
curl -fsSL https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.sh | sh
```

Node.js 20 veya üzeri yüklüyse kurulum npm'i kullanır. Node yoksa veya eskiyse sistem mimarisine uygun GitHub Release ikilisini `~/.local/bin/aera` konumuna indirir. `~/.local/bin` PATH içinde değilse kabuk ayarınıza ekleyin.

Kaynak koddan:

```sh
git clone https://github.com/wryenn/terminal-aera.git
cd terminal-aera
npm ci
npm run build
node dist/cli/index.js
```

## Windows

PowerShell'de:

```powershell
irm https://raw.githubusercontent.com/wryenn/terminal-aera/main/scripts/install.ps1 | iex
```

Node.js 20+ npm kurulumu, daha eski/olmayan Node ise kullanıcı profilindeki release ikilisini kullanır.

## İlk model

```sh
aera models add
aera
```

Yerel Ollama örneği: `aera models add --local ollama --model llama3.2`. API anahtarları yalnızca `~/.aera/keys.json` içinde tutulur ve Unix'te `0600` izinleriyle yazılır.

`AERA_HOME` ayarlanırsa varsayılan `~/.aera` yerine bu dizin kullanılır. `aera --help`, tüm komutları ve seçenekleri gösterir.

## Ultra yanıt modu

`--ultra` seçili model için derin düşünme yönergesini ekler. TUI içinde `/ultra` ile açıp kapatın; kalıcı tercihi `aera config set ultra on|off` ile ayarlayın.

```sh
aera chat --ultra "Bu planın varsayımlarını denetle"
aera config set ultra on
```

## Şifreli sync dosyası

`aera sync export ~/aera-sync.json` parola isteyerek ayarları, botları ve belleği AES-256-GCM ile şifreler; anahtarlar varsayılan olarak dışarıda kalır. Dosyayı Syncthing ile eşitleyebilir, Drive'a yükleyebilir veya USB ile taşıyabilirsiniz. Hedef depolama hesabı ve paylaşılan cihazlar üzerinde dosyaya erişim olabileceğini varsayın; güçlü ve ayrı bir parola seçin. Diğer cihazda `aera sync import ~/aera-sync.json` ile birleştirin.
