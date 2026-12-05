# AERA (Advanced Extensible Runtime Assistant)

**AERA**, terminal üzerinden çalışan, kurulum gerektirmeyen ve çoklu AI servislerini (NVIDIA, OpenRouter, DeepSeek) tek bir arayüzde birleştiren Dart tabanlı bir araçtır.

> **Özellikler:**
> - 🚀 **Sıfır Kurulum:** Sadece `dart` yüklü olması yeterli.
> - 🔒 **Private & Local:** Anahtarlar senin cihazında, hiçbir veri buluta gitmez.
> - 💬 **Çoklu Model:** NVIDIA NIM, OpenRouter ve DeepSeek desteği.
> - 📱 **Termux Uyumlu:** Android telefonunda galeriye otomatik kayıt özelliği.

## 🛠️ Termux Kurulumu

1. **Dart SDK'yı Yükle:**
```bash
   pkg install dart -y
```

2. **Projeyi İndir:**
```bash
   git clone https://github.com/wryenn/terminal-aera.git
   cd terminal-aera
```

3. **Çalıştır:**
```bash
   dart aera.dart
```

## ⚙️ Konfigürasyon

Program çalıştığında seni bir menü karşılar:
1. **NVIDIA NIM** (Llama/Mistral/FLUX)
2. **OpenRouter** (Llama/Qwen)
3. **DeepSeek-V3**

Seçtiğin servise göre program senden ilgili API anahtarını isteyecektir. Anahtarları kalıcı yapmak için `aera.dart` dosyasındaki ilgili satırları düzenleyebilirsin.

## 🤝 Katkıda Bulunma

Yeni bir API eklentisi eklemek istersen `aera.dart` içindeki `SERVICES` haritasına yeni bir giriş yapman yeterlidir.

---
*Made for the Terminal Community.*
