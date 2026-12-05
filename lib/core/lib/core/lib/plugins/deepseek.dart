import 'dart:convert';
import 'package:http/http.dart' as http;
import '../core/agent.dart';
import '../core/config.dart';

class DeepSeekAgent implements Agent {
  @override
  String get name => 'DeepSeek-V3';

  @override
  Future<String> chat(String message) async {
    final cfg = Config.getAgent('deepseek');
    
    final response = await http.post(
      Uri.parse(cfg['base_url']),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ${cfg['api_key']}',
      },
      body: jsonEncode({
        'model': cfg['model'],
        'messages': [{'role': 'user', 'content': message}],
      }),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return data['choices'][0]['message']['content'];
    } else {
      throw Exception('API Hatası: ${response.statusCode}');
    }
  }
}
