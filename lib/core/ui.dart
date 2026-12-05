import 'dart:io';

class UI {
  static const String reset = '\x1B[0m';
  static const String bold = '\x1B[1m';
  static const String cyan = '\x1B[36m';
  static const String green = '\x1B[32m';
  static const String red = '\x1B[31m';
  static const String gray = '\x1B[90m';

  static void printBanner() {
    stdout.writeln('''
${cyan}${bold}
   ___    ____  _________  __  ______  ____ 
  /   |  / __ \\/ ____/ _ \\/  |/  / _ \\/ __ \\
 / /| | / /_/ / __/ / , _/ /|_/ / , _/ / / /
/ ___ |/ _, _/ /___/ /|__/ /  / /|__/ /_/ / 
/_/  |_/_/ |_/_____/_/  /_/  /_/ (_)____/  
${reset}${gray}v2.0 · Terminal-First AI Framework${reset}
''');
  }

  static void printStatus(String msg) {
    stdout.writeln('${green}● ${reset}$msg');
  }

  static void printError(String msg) {
    stdout.writeln('${red}⚠ Error: $msg${reset}');
  }

  static void printPrompt() {
    stdout.write('${bold}${cyan}aera>${reset} ');
  }
}
