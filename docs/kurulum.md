# Kurulum

Linux, Kali, Termux ve macOS:

```sh
curl -fsSL https://github.com/wryenn/terminal-aera/releases/latest/download/install.sh | sh
```

Linux'ta Node.js 20+ yoksa betik uygun hazır ikiliyi yükler. Termux'ta Node.js yoksa veya sürümü eskiyse betik `nodejs-lts` yükler. macOS'ta önce Node.js 20+ kurun.

Windows PowerShell:

```powershell
irm https://github.com/wryenn/terminal-aera/releases/latest/download/install.ps1 | iex
```

Node.js 20+ varsa npm paketi, yoksa Windows ikilisi yüklenir.

Aera Hybrid 1, Tucan Flash ve AERA Ultra önceden yüklüdür; API anahtarı gerekmez.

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
