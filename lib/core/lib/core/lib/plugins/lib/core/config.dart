import 'dart:convert';
import 'dart:io';

class Config {
  static Map<String, dynamic>? _data;

  static Future<void> load() async {
    final file = File('config.json');
    if (!await file.exists()) throw Exception('config.json eksik!');
    _data = jsonDecode(await file.readAsString());
  }

  static Map<String, String> getAgent(String key) {
    final agents = _data?['agents'] as Map<String, dynamic>?;
    final agent = agents?[key] as Map<String, dynamic>?;
    if (agent == null) throw Exception('Agent "$key" bulunamadı.');
    return {
      'api_key': agent['api_key'] ?? '',
      'base_url': agent['base_url'] ?? '',
      'model': agent['model'] ?? '',
    };
  }

  static String get defaultAgent => _data?['default_agent'] ?? 'deepseek';
}
