import { color, gray } from './render.js';

export const CLI_VERSION = '0.1.0';

const ART = [
  '▄█▀█▄  █▀▀▀█  █▀▀▀█  ▄█▀█▄',
  '█   █  █      █   █  █   █',
  '█▀▀▀█  █▀▀▀▄  █▀▀▀█  █▀▀▀█',
  '█   █  █   █  █ █    █   █',
  '█   █  █▄▄▄█  █  ▀█  █   █',
];
const GRADIENT = [51, 45, 39, 33, 27];

export function banner(force = false): string {
  const columns = process.stdout.columns;
  if (typeof columns === 'number' && columns < 40) {
    return `${color('AERA', '38;5;51', force)}${gray(` · v${CLI_VERSION}`, force)}`;
  }
  return [
    ...ART.map((line, index) => color(line, `38;5;${GRADIENT[index]}`, force)),
    gray(`local-first AI agent · v${CLI_VERSION}`, force),
  ].join('\n');
}
