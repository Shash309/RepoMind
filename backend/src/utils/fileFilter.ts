import path from 'path';

export const SKIP_EXTENSIONS = new Set([
  '.json', '.csv', '.lock', '.log',
  '.png', '.jpg', '.jpeg', '.gif', 
  '.svg', '.ico', '.webp',
  '.woff', '.woff2', '.ttf', '.eot',
  '.mp3', '.mp4', '.wav', '.ogg',
  '.zip', '.tar', '.gz',
  '.pdf', '.doc', '.docx',
  '.env', '.env.local', '.env.example',
]);

export const SKIP_PATH_PATTERNS = [
  '/data/',
  '\\data\\',
  '/dist/',
  '\\dist\\',
  '/build/',
  '\\build\\',
  '/.next/',
  '\\.next\\',
  '/node_modules/',
  '\\node_modules\\',
  '/coverage/',
  '/__pycache__/',
  '/.git/',
  '/logs/',
  '/tmp/',
  '/temp/',
];

export const SKIP_FILENAME_PATTERNS = [
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'Pipfile.lock',
  '.DS_Store',
  'Thumbs.db',
];

export const MAX_FILE_SIZE_FOR_LLM = 12000; // ~3000 tokens max

export const shouldSkipForLLM = (filePath: string, content = ''): boolean => {
  const normalizedPath = filePath.replace(/\\/g, '/');
  const ext = path.extname(filePath).toLowerCase();
  const filename = path.basename(filePath);
  
  // Skip by extension
  if (SKIP_EXTENSIONS.has(ext)) {
    console.log(`Skipping (extension): ${filePath}`);
    return true;
  }
  
  // Skip by path pattern
  if (SKIP_PATH_PATTERNS.some(p => normalizedPath.includes(p))) {
    console.log(`Skipping (path): ${filePath}`);
    return true;
  }
  
  // Skip by filename
  if (SKIP_FILENAME_PATTERNS.some(p => filename === p)) {
    console.log(`Skipping (filename): ${filePath}`);
    return true;
  }
  
  // Skip by file size
  if (content && content.length > MAX_FILE_SIZE_FOR_LLM) {
    console.warn(
      `Skipping (too large): ${filePath} ` +
      `(${content.length} chars > ${MAX_FILE_SIZE_FOR_LLM} limit)`
    );
    return true;
  }
  
  return false;
};
