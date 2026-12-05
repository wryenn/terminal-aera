import 'dart:io';

void main() async {
  // Basit Banner
  print('\x1B[36m\x1B[1mAERA v1.0 · NVIDIA Runner\x1B[0m\n');

  // 1. API Anahtarını İste
  stdout.write('NVIDIA API Anahtarı: ');
  String? apiKey = stdin.readLineSync()?.trim();
  
  if (apiKey == null || apiKey.isEmpty) {
    print('\x1B[31mHata: Anahtar boş olamaz.\x1B[0m');
    return;
  }

  // 2. Python Dosyasını Kontrol Et
  File script = File('scripts/agent.py');
  if (!await script.exists()) {
    print('\x1B[31mHata: scripts/agent.py bulunamadı!\x1B[0m');
    return;
  }

  // 3. Kodu Oku ve Anahtarı Yerleştir
  String content = await script.readAsString();
  // api_key = "" kısmını bulup anahtarı koyuyoruz
  String readyCode = content.replaceFirst('api_key = ""', 'api_key = "$apiKey"');

  // 4. Geçici Dosyaya Yaz ve Çalıştır
  File temp = File('scripts/temp.py');
  await temp.writeAsString(readyCode);

  print('\n\x1B[32m⚙️ Sistem Başlatılıyor...\x1B[0m\n');
  
  var result = await Process.run('python', [temp.path]);
  
  // Çıktıları Göster
  stdout.write(result.stdout);
  if (result.stderr.toString().isNotEmpty) {
    print('\n\x1B[31mHata:\n${result.stderr}\x1B[0m');
  }

  // Temizlik
  await temp.delete();
}
