import path from 'node:path';
import fs from 'node:fs';

/**
 * Resolve path to the data directory.
 * Searches upwards from the current module location.
 */
export function resolveDataPath(...segments: string[]): string {
  // Try several possible locations
  const candidates = [
    path.join(__dirname, '..', '..', 'data', ...segments),  // dist/utils -> data/
    path.join(__dirname, '..', 'data', ...segments),         // dist -> data/
    path.join(process.cwd(), 'data', ...segments),           // cwd/data/
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  // Default to the most likely path
  return candidates[0];
}

export function readDataFile<T>(relativePath: string): T | null {
  const fullPath = resolveDataPath(relativePath);
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
  } catch {
    return null;
  }
}

export function readDataDir(relativePath: string): string[] {
  const fullPath = resolveDataPath(relativePath);
  try {
    return fs.readdirSync(fullPath)
      .filter(f => f.endsWith('.json'))
      .map(f => path.join(fullPath, f));
  } catch {
    return [];
  }
}
