# AERA (Advanced Extensible Runtime Assistant)

**AERA**, terminal üzerinden çalışan, kurulum gerektirmeyen ve çoklu AI servislerini (DeepSeek, NVIDIA FLUX, OpenRouter) tek bir arayüzde birleştiren Dart tabanlı bir araçtır.

> **Özellikler:**
> - 🚀 **Sıfır Kurulum:** Sadece `dart` yüklü olması yeterli.
> - 🔒 **Private & Local:** Anahtarlar senin cihazında, hiçbir veri buluta gitmez.
> - 🎨 **Görsel & Chat:** Hem sohbet edebilir hem de NVIDIA ile görsel üretebilirsin.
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

## ⚙️ Konfigürasyon (API Anahtarları)

Program ilk çalıştığında anahtarları soracaktır, ancak bunları kalıcı yapmak için `aera.dart` dosyasını düzenleyebilirsin:

1. **Dosyayı Aç:**
```bash
   nano aera.dart
```

2. **Anahtarları Gir:**
   Dosyanın en üstündeki ilgili kısımlara kendi anahtarlarını yapıştır:
```dart
   const String DEEPSEEK_KEY = 'sk-...'; 
   const String NVIDIA_KEY = 'nvapi-...'; 
   const String OPENROUTER_KEY = 'sk-or-...'; 
```

3. **Kaydet ve Çık:**
   `Ctrl + X` → `Y` → `Enter`

**Desteklenen Servisler:**
1. **DeepSeek-V3:** Profesyonel sohbet ve kodlama asistanı.
2. **NVIDIA FLUX:** Yüksek kaliteli metinden-görsele (Text-to-Image) üretimi.
3. **OpenRouter:** Llama 3.3, Qwen ve diğer açık kaynak modeller.

## 📸 Görsel Kaydı (Termux)

Eğer Termux kullanıyorsan, üretilen görsellerin otomatik olarak telefon galerisine düşmesi için şu izni vermen gerekir:

```bash
termux-setup-storage
```

## 🤝 Katkıda Bulunma

Yeni bir API eklentisi eklemek istersen `aera.dart` içindeki `SERVICES` haritasına yeni bir giriş yapman yeterlidir. Kod tamamen modüler ve tek dosya üzerine kuruludur.

---
*Made with 💚 by wryenn for the Terminal Community.*
