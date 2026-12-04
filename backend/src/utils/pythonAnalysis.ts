/** Lightweight, regex-based Python analysis for Repo Pulse. */

export const isPythonFile = (filePath: string) => /\.py$/i.test(filePath);

export const isPythonTestFile = (filePath: string) =>
  /(^|\/)(test_[^/]*|[^/]*_test)\.py$/i.test(filePath) || /(^|\/)tests?\//i.test(filePath);

// Blank out comments and string contents so their words don't count as code
const stripNoise = (code: string) =>
  code.replace(/("""|''')[\s\S]*?\1|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*/g, (m) =>
    m.replace(/[^\n]/g, ' ')
  );

export function extractPythonFunctions(content: string) {
  const lines = stripNoise(content).split('\n');
  const functions: { name: string; body: string; lines: number; startLine: number; topLevel: boolean; decorated: boolean }[] = [];
  const indentOf = (line: string) => line.length - line.trimStart().length;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(\s*)(?:async\s+)?def\s+(\w+)/);
    if (!match) continue;

    let header = i;
    while (header < lines.length - 1 && !/:\s*$/.test(lines[header])) header++;
    let end = header;
    for (let j = header + 1; j < lines.length; j++) {
      if (!lines[j].trim()) continue;
      if (indentOf(lines[j]) <= match[1].length) break;
      end = j;
    }

    functions.push({
      name: match[2],
      body: lines.slice(i, end + 1).join('\n'),
      lines: end - i + 1,
      startLine: i + 1,
      topLevel: match[1].length === 0,
      decorated: i > 0 && lines[i - 1].trim().startsWith('@'),
    });
  }
  return functions;
}

export const pythonComplexity = (body: string): number =>
  1 + (body.match(/\b(if|elif|for|while|except|and|or|case)\b/g)?.length ?? 0);

/** Top-level functions whose name never appears outside their own definition. */
export function findUnusedPythonFunctions(files: Record<string, string>) {
  const python = Object.entries(files).filter(([fp]) => isPythonFile(fp));
  const allCode = python.map(([, content]) => stripNoise(content)).join('\n');
  const unused: { name: string; file: string }[] = [];

  for (const [file, content] of python) {
    if (isPythonTestFile(file)) continue;
    for (const fn of extractPythonFunctions(content)) {
      if (!fn.topLevel || fn.decorated || fn.name === 'main' || fn.name.startsWith('__')) continue;
      const uses = allCode.match(new RegExp(`\\b${fn.name}\\b`, 'g'))?.length ?? 0;
      const definitions = allCode.match(new RegExp(`\\bdef\\s+${fn.name}\\b`, 'g'))?.length ?? 0;
      if (uses <= definitions) unused.push({ name: fn.name, file });
    }
  }
  return unused;
}

/** Local modules imported at module level (imports inside functions can't cycle at load time). */
export function pythonImports(filePath: string, content: string, files: Record<string, string>): string[] {
  const dir = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/') + 1) : '';
  const deps = new Set<string>();
  const add = (moduleName: string) => {
    const relative = moduleName.replace(/^\.+/, '').replace(/\./g, '/');
    if (!relative) return;
    const found = [`${dir}${relative}.py`, `${relative}.py`].find((p) => p in files && p !== filePath);
    if (found) deps.add(found);
  };

  for (const match of stripNoise(content).matchAll(/^(?:from\s+([\w.]+)\s+import|import\s+([\w., ]+))/gm)) {
    if (match[1]) add(match[1]);
    else match[2].split(',').forEach((name) => add(name.trim().split(/\s+/)[0]));
  }
  return [...deps];
}
