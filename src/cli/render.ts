let noColor = Boolean(process.env.NO_COLOR) || process.env.TERM === 'dumb' || !process.stdout.isTTY;

export function setNoColor(value: boolean): void {
  noColor = value || Boolean(process.env.NO_COLOR) || process.env.TERM === 'dumb' || !process.stdout.isTTY;
}

export function color(text: string, code: string, force = false): string {
  return !noColor || force && !process.env.NO_COLOR && process.env.TERM !== 'dumb' ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export const green = (text: string, force = false) => color(text, '32', force);
export const yellow = (text: string, force = false) => color(text, '33', force);
export const red = (text: string, force = false) => color(text, '31', force);
export const gray = (text: string, force = false) => color(text, '90', force);
export const cyan = (text: string, force = false) => color(text, '36', force);

export function highlightCodeFences(value: string, force = false): string {
  return value.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, language: string, code: string) => {
    const label = language ? gray(language, force) : '';
    const highlighted = code.replace(/\b(true|false|null|undefined|const|let|return|function|class|import|export|async|await)\b/g, word => cyan(word, force));
    return `${label}\n${highlighted}`;
  });
}

export function startSpinner(message: string): () => void {
  if (noColor) return () => {};
  const frames = ['⠋', '⠙', '⠹', '⠸'];
  let index = 0;
  const timer = setInterval(() => {
    process.stdout.write(`\r${cyan(frames[index++ % frames.length])} ${message}`);
  }, 90);
  return () => {
    clearInterval(timer);
    process.stdout.write('\r\u001b[2K');
  };
}
