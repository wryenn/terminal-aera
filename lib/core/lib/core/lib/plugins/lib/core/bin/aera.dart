import 'dart:async';
import 'package:aera/core/ui.dart';
import 'package:aera/core/config.dart';
import 'package:aera/plugins/deepseek.dart';
// import 'package:aera/plugins/openai.dart';

void main() async {
  UI.printBanner();

  try {
    await Config.load();
  } catch (e) {
    UI.printError(e.toString());
    return;
  }

  final agentName = Config.defaultAgent;
  late Agent agent;

  switch (agentName) {
    case 'deepseek':
      agent = DeepSeekAgent();
      break;
    // case 'openai':
    //   agent = OpenAIAgent();
    //   break;
    default:
      UI.printError('Bilinmeyen ajan: $agentName');
      return;
  }

  UI.printStatus('Connected to: ${agent.name}');
  UI.printStatus('Type "exit" to quit.');

  while (true) {
    UI.printPrompt();
    final input = stdin.readLineSync();
    if (input == null || input.toLowerCase() == 'exit') break;
    if (input.isEmpty) continue;

    try {
      final response = await agent.chat(input);
      stdout.writeln('${response}\n');
    } catch (e) {
      UI.printError(e.toString());
    }
  }
}
