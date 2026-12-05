import 'dart:convert';
import 'dart:io';

// ================= UI & RENKLER =================
const String reset = '\x1B[0m';
const String bold = '\x1B[1m';
const String cyan = '\x1B[36m';
const String green = '\x1B[32m';
const String red = '\x1B[31m';
const String yellow = '\x1B[33m';

void printBanner() {
  stdout.writeln('''
${cyan}${bold}
   ___    ____  _________  __  ______  ____ 
  /   |  / __ \\/ ____/ _ \\/  |/  / _ \\/ __ \\
 / /| | / /_/ / __/ / , _/ /|_/ / , _/ / / /
/ ___ |/ _, _/ /___/ /|__/ /  / /|__/ /_/ / 
/_/  |_/_/ |_/_____/_/  /_/  /_/ (_)____/  
${reset}${green}v3.0 · Universal AI Terminal${reset}
''');
}

// ================= SERVİS & MODEL TANIMLARI =================
// 'type': 'chat' veya 'image' olarak belirlenir.
final Map<String, Map<String, dynamic>> MODELS = {
  // --- NVIDIA NIM Modelleri ---
  '1': {
    'name': 'NVIDIA | Llama-3.1-70B',
    'provider': 'nvidia',
    'url': 'https://integrate.api.nvidia.com/v1/chat/completions',
    'model_id': 'meta/llama-3.1-70b-instruct',
    'type': 'chat'
  },
  '2': {
    'name': 'NVIDIA | Mistral-Large',
    'provider': 'nvidia',
    'url': 'https://integrate.api.nvidia.com/v1/chat/completions',
    'model_id': 'mistralai/mistral-large-2407',
    'type': 'chat'
  },
  '3': {
    'name': 'NVIDIA | FLUX.1-dev (Görsel)',
    'provider': 'nvidia',
    'url': 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev',
    'model_id': 'base',
    'type': 'image'
  },
  
  // --- Diğer Sağlayıcılar ---
  '4': {
    'name': 'DeepSeek | V3 Chat',
    'provider': 'deepseek',
    'url': 'https://api.deepseek.com/v1/chat/completions',
    'model_id': 'deepseek-chat',
    'type': 'chat'
  },
  '5': {
    'name': 'OpenRouter | Llama-3.3-70B',
    'provider': 'openrouter',
    'url': 'https://openrouter.ai/api/v1/chat/completions',
    'model_id': 'meta-llama/llama-3.3-70b-instruct',
    'type': 'chat'
  },
};

// ================= ANA MOTOR =================
void main() async {
  printBanner();

  // Menü Gösterimi
  stdout.writeln('${yellow}Kullanılabilir Modeller:${reset}');
  MODELS.forEach((key, val) {
    String typeIcon = val['type'] == 'image' ? '🎨' : '💬';
    stdout.writeln('  ${bold}$key${reset}. $typeIcon ${val['name']}');
  });
  
  stdout.write('\n${bold}Model Seçin (1-5): ${reset}');
  String? choice = stdin.readLineSync()?.trim();
  
  if (!MODELS.containsKey(choice)) {
    stdout.writeln('${red}Geçersiz seçim.${reset}');
    exit(1);
  }

  var model = MODELS[choice]!;
  
  // Anahtar İsteme (Provider'a göre isim değişir)
  String apiKey = '';
  String providerName = model['provider'].toString().toUpperCase();
  
  stdout.write('${green}$providerName API Anahtarınızı Girin: ${reset}');
  apiKey = stdin.readLineSync()!.trim();

  if (apiKey.isEmpty) {
    stdout.writeln('${red}Anahtar boş olamaz.${reset}');
    exit(1);
  }

  stdout.writeln('\n${green}● Bağlandı: ${model['name']}${reset}');
  stdout.writeln('${green}● Çıkmak için "exit" yaz.${reset}\n');

  // Mode'a göre yönlendirme
  if (model['type'] == 'image') {
    await _imageMode(apiKey, model['url']);
  } else {
    await _chatMode(apiKey, model['url'], model['model_id'], model['provider']);
  }
}

// ================= SOHBET MODU (Chat) =================
Future<void> _chatMode(String key, String url, String modelId, String provider) async {
  List<Map<String, String>> history = [];

  while (true) {
    stdout.write('${bold}${cyan}Sen > ${reset}');
    String? input = stdin.readLineSync();
    if (input == null || input.trim().toLowerCase() == 'exit') break;
    if (input.trim().isEmpty) continue;

    history.add({'role': 'user', 'content': input});

    try {
      final client = HttpClient();
      final req = await client.postUrl(Uri.parse(url));
      req.headers.set('Content-Type', 'application/json');
      req.headers.set('Authorization', 'Bearer $key');
      
      // OpenRouter için özel headerlar
      if (provider == 'openrouter') {
        req.headers.set('HTTP-Referer', 'https://github.com/wryenn/terminal-aera');
        req.headers.set('X-Title', 'AERA Terminal');
      }

      req.write(jsonEncode({
        'model': modelId,
        'messages': history,
      }));

      final res = await req.close();
      final body = await res.transform(utf8.decoder).join();
      
      if (res.statusCode == 200) {
        final data = jsonDecode(body);
        String reply = data['choices'][0]['message']['content'];
        stdout.writeln('\r${green}AERA > ${reset}$reply\n');
        history.add({'role': 'assistant', 'content': reply});
      } else {
        stdout.writeln('\r${red}Hata (${res.statusCode}): ${body}${reset}');
      }
      client.close();
    } catch (e) {
      stdout.writeln('\r${red}Bağlantı Hatası: $e${reset}');
    }
  }
}

// ================= GÖRSEL MODU (Image) =================
Future<void> _imageMode(String key, String url) async {
  while (true) {
    stdout.write('${bold}${cyan}Prompt > ${reset}');
    String? input = stdin.readLineSync();
    if (input == null || input.trim().toLowerCase() == 'exit') break;
    if (input.trim().isEmpty) continue;

    try {
      stdout.write('${yellow}Üretiliyor...${reset} ');
      final client = HttpClient();
      final req = await client.postUrl(Uri.parse(url));
      req.headers.set('Content-Type', 'application/json');
      req.headers.set('Authorization', 'Bearer $key');
      req.headers.set('Accept', 'application/json');

      // NVIDIA FLUX Payload Yapısı
      req.write(jsonEncode({
        'prompt': input,
        'mode': 'base',
        'width': 1024,
        'height': 1024,
        'steps': 30,
        'seed': 0
      }));

      final res = await req.close();
      final body = await res.transform(utf8.decoder).join();

      if (res.statusCode == 200) {
        final data = jsonDecode(body);
        final art = data['artifacts']?[0];
        if (art != null && art['base64'] != null) {
          final bytes = base64Decode(art['base64']);
          final name = 'aera_${DateTime.now().millisecondsSinceEpoch}.jpg';
          await File(name).writeAsBytes(bytes);
          stdout.writeln('\r${green}✓ Kaydedildi: $name${reset}');
          
          // Termux Galerisi için otomatik kopyalama
          final home = Platform.environment['HOME'];
          if (home != null) {
            final pics = '$home/storage/shared/Pictures';
            if (await Directory(pics).exists()) {
              await File(name).copy('$pics/$name');
              stdout.writeln('${green}✓ Galeriye de kopyalandı.${reset}');
            }
          }
        }
      } else {
        stdout.writeln('\r${red}Hata: ${body}${reset}');
      }
      client.close();
    } catch (e) {
      stdout.writeln('\r${red}Hata: $e${reset}');
    }
  }
}
