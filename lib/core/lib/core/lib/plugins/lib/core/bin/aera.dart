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

// ================= SERVİS TANIMLARI =================
final Map<String, Map<String, dynamic>> SERVICES = {
  '1': {
    'name': 'NVIDIA NIM',
    'url': 'https://integrate.api.nvidia.com/v1/chat/completions',
    'model': 'meta/llama-3.1-70b-instruct',
    'type': 'chat',
    'key_name': 'NVIDIA'
  },
  '2': {
    'name': 'OpenRouter',
    'url': 'https://openrouter.ai/api/v1/chat/completions',
    'model': 'meta-llama/llama-3.3-70b-instruct',
    'type': 'chat',
    'key_name': 'OpenRouter'
  },
  '3': {
    'name': 'DeepSeek-V3',
    'url': 'https://api.deepseek.com/v1/chat/completions',
    'model': 'deepseek-chat',
    'type': 'chat',
    'key_name': 'DeepSeek'
  }
};

// ================= ANA MOTOR =================
void main() async {
  printBanner();

  // Menü Gösterimi
  stdout.writeln('${yellow}Bir servis seçin:${reset}');
  stdout.writeln('  ${bold}1${reset}. NVIDIA NIM');
  stdout.writeln('  ${bold}2${reset}. OpenRouter');
  stdout.writeln('  ${bold}3${reset}. DeepSeek');
  
  stdout.write('\n${bold}Seçim (1-3): ${reset}');
  String? choice = stdin.readLineSync()?.trim();
  
  if (!SERVICES.containsKey(choice)) {
    stdout.writeln('${red}Geçersiz seçim.${reset}');
    exit(1);
  }

  var service = SERVICES[choice]!;
  
  // Seçilen Servise Göre Anahtar İsteme
  stdout.write('${green}${service['key_name']} API Anahtarınızı Girin: ${reset}');
  String apiKey = stdin.readLineSync()!.trim();

  if (apiKey.isEmpty) {
    stdout.writeln('${red}Anahtar boş olamaz.${reset}');
    exit(1);
  }

  stdout.writeln('\n${green}● Bağlandı: ${service['name']}${reset}');
  stdout.writeln('${green}● Çıkmak için "exit" yaz.${reset}\n');

  await _chatMode(apiKey, service['url'], service['model'], choice == '2');
}

// ================= SOHBET MODU =================
Future<void> _chatMode(String key, String url, String model, bool isOpenRouter) async {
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
      if (isOpenRouter) {
        req.headers.set('HTTP-Referer', 'https://terminal-aera.local');
        req.headers.set('X-Title', 'AERA Terminal');
      }

      req.write(jsonEncode({
        'model': model,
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
