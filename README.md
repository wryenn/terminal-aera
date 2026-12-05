# AERA v2.0 - Terminal-First AI Framework

AERA, herhangi bir LLM API'sini terminal üzerinden yöneten modüler bir Dart framework'üdür.

## 🚀 Terminal Kurulumu

1. **Projeyi Klonla:**
```bash
   git clone https://github.com/wryenn/terminal-aera
   cd aera
```

2. **Bağımlılıkları Yükle:**
```bash
   dart pub get
```

3. **Config Dosyasını Oluştur:**
```bash
   nano config.json
   # API anahtarlarını girip Ctrl+X ile kaydet.
```

## 🛠 Terminal Kullanımı

### Sohbeti Başlat
```bash
dart run bin/aera.dart
```

### Varsayılan Ajanı Değiştir
`config.json` dosyasında `"default_agent"` değerini değiştirin:
```bash
sed -i 's/"deepseek"/"openai"/g' config.json
```

### Yeni Bir Eklenti Ekle (Terminalden)
1. Yeni dosya oluştur:
```bash
   touch lib/plugins/gemini.dart
```
2. `Agent` arayüzünü implement et ve `bin/aera.dart` içine import ekle.

## 📋 Gereksinimler
- Dart SDK >= 3.0.0
- Terminal Emulator (Termux, Bash, Zsh, PowerShell)

---
*Made for the Command Line.*
