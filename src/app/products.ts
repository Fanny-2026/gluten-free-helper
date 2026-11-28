export function parseProducts(text: string): string[] {
  return text.split(/[,;\n]+/u).map((product) => product.trim()).filter(Boolean);
}
