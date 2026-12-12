import { imageConverter } from './imageConverter';
import { markupConverter } from './markupConverter';
import { officeConverter } from './officeConverter';
import { ConverterAdapter, FormatCategory, normalizeExt } from './types';

const adapters: ConverterAdapter[] = [
  officeConverter,
  imageConverter,
  markupConverter,
];

export function getSupportedTargets(ext: string): string[] {
  const normExt = normalizeExt(ext);
  if (!normExt) return [];

  const targets = new Set<string>();
  for (const adapter of adapters) {
    for (const target of adapter.getTargets(normExt)) {
      targets.add(target);
    }
  }
  return Array.from(targets);
}

export function getCategoryForExt(ext: string): FormatCategory | undefined {
  const normExt = normalizeExt(ext);
  if (!normExt) return undefined;

  for (const adapter of adapters) {
    if (adapter.getTargets(normExt).length > 0) {
      return adapter.category;
    }
  }
  return undefined;
}

export function findAdapter(
  fromExt: string,
  toExt: string
): ConverterAdapter | undefined {
  const src = normalizeExt(fromExt);
  const dst = normalizeExt(toExt);
  return adapters.find((adapter) => adapter.supports(src, dst));
}
