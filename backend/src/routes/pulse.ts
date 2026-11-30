import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { getRepoName } from '../utils/repoName';
import { buildFileIndex } from '../services/dependencyAnalyzer';
import { shouldSkipForLLM } from '../utils/fileFilter';
import { db } from '../services/db';
import {
  isPythonFile, isPythonTestFile, extractPythonFunctions, pythonComplexity,
  findUnusedPythonFunctions, pythonImports,
} from '../utils/pythonAnalysis';

const router = Router();

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ComplexityHotspot {
  file: string;
  function: string;
  score: number;
  level: 'critical' | 'high' | 'medium' | 'low';
  lines: number;
  startLine: number;
  suggestion: string | null;
}

export interface ComplexityResult {
  hotspots: ComplexityHotspot[];
  averageComplexity: number;
  totalFunctions: number;
  criticalCount: number;
  highCount: number;
}

export interface DeadCodeItem {
  type: 'unused_export' | 'unused_function';
  name: string;
  file: string;
  reason: string;
  severity: 'medium' | 'low';
}

export interface DeadCodeResult {
  deadExports: DeadCodeItem[];
  deadFunctions: DeadCodeItem[];
  total: number;
  summary: string;
}

export interface CircularCycle {
  chain: string[];
  severity: 'error' | 'warning';
  description: string;
}

export interface CircularDepsResult {
  cycles: CircularCycle[];
  total: number;
  hasCritical: boolean;
}

export interface UntouchedFile {
  file: string;
  daysAgo: number;
  lastModified: string;
  severity: 'high' | 'medium';
  suggestion: string;
}

export interface UntouchedResult {
  files: UntouchedFile[];
  total: number;
}

export interface TestGap {
  file: string;
  function: string;
  severity: 'medium';
  suggestion: string;
}

export interface TestGapsResult {
  gaps: TestGap[];
  total: number;
  coveragePercent: number;
  testedCount: number;
  totalFunctions: number;
}

export interface HealthScore {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  color: string;
  label: string;
}

export interface PulseResult {
  complexity: ComplexityResult;
  deadCode: DeadCodeResult;
  circularDeps: CircularDepsResult;
  untouched: UntouchedResult;
  testGaps: TestGapsResult;
  healthScore: HealthScore;
  totalFiles: number;
  totalLines: number;
}

export interface PulseJob {
  status: 'queued' | 'analyzing' | 'complete' | 'error';
  stage: number;       // 1-6
  stepLabel: string;
  result?: PulseResult;
  error?: string;
}

// ─── Job Store ────────────────────────────────────────────────────────────────

const jobs = new Map<string, PulseJob>();

const updateJob = (jobId: string, patch: Partial<PulseJob>) => {
  const current = jobs.get(jobId);
  if (current) jobs.set(jobId, { ...current, ...patch });
};

// ─── Stage 1: Complexity Analysis ─────────────────────────────────────────────

const calculateCyclomaticComplexity = (code: string): number => {
  let score = 1;
  const patterns = [
    /\bif\b/g,
    /\belse\s+if\b/g,
    /\bfor\b/g,
    /\bwhile\b/g,
    /\bcase\b/g,
    /\bcatch\b/g,
    /&&/g,
    /\|\|/g,
    /\?[^:?]/g,
    /\?\?/g,
  ];
  for (const p of patterns) {
    const m = code.match(p);
    if (m) score += m.length;
  }
  return score;
};

const extractFunctions = (fileContent: string): { name: string; body: string; lines: number; startLine: number }[] => {
  const functions: { name: string; body: string; lines: number; startLine: number }[] = [];
  const lines = fileContent.split('\n');

  const funcPatterns = [
    /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)/,
    /^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\(/,
    /^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\w+\s*=>/,
  ];

  for (let i = 0; i < lines.length; i++) {
    for (const pattern of funcPatterns) {
      const match = lines[i].match(pattern);
      if (match && match[1]) {
        let depth = 0, started = false, endLine = i;
        for (let j = i; j < Math.min(i + 200, lines.length); j++) {
          for (const char of lines[j]) {
            if (char === '{') { depth++; started = true; }
            if (char === '}') depth--;
          }
          if (started && depth === 0) { endLine = j; break; }
        }
        functions.push({
          name: match[1],
          body: lines.slice(i, endLine + 1).join('\n'),
          lines: endLine - i + 1,
          startLine: i + 1,
        });
        break;
      }
    }
  }
  return functions;
};

const analyzeComplexity = (fileContents: Record<string, string>): ComplexityResult => {
  const results: ComplexityHotspot[] = [];

  for (const [filePath, content] of Object.entries(fileContents)) {
    const python = isPythonFile(filePath);
    const functions = python ? extractPythonFunctions(content) : extractFunctions(content);
    for (const func of functions) {
      const score = python ? pythonComplexity(func.body) : calculateCyclomaticComplexity(func.body);
      let level: ComplexityHotspot['level'];
      if (score >= 15) level = 'critical';
      else if (score >= 10) level = 'high';
      else if (score >= 5) level = 'medium';
      else level = 'low';

      results.push({
        file: filePath,
        function: func.name,
        score,
        level,
        lines: func.lines,
        startLine: func.startLine,
        suggestion: score >= 10 ? 'Consider breaking this function into smaller pieces' : null,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);

  const avg = results.length
    ? results.reduce((s, r) => s + r.score, 0) / results.length
    : 0;

  return {
    hotspots: results.slice(0, 10),
    averageComplexity: Math.round(avg * 10) / 10,
    totalFunctions: results.length,
    criticalCount: results.filter(r => r.level === 'critical').length,
    highCount: results.filter(r => r.level === 'high').length,
  };
};

// ─── Stage 2: Dead Code Detection ────────────────────────────────────────────

const detectDeadCode = (fileContents: Record<string, string>): DeadCodeResult => {
  const allExports = new Map<string, string>();
  const allImports = new Map<string, string>();
  const allFunctionDefs = new Map<string, string>();
  const allFunctionCalls = new Set<string>();

  const SKIP_NAMES = new Set([
    'constructor', 'render', 'main', 'init', 'handler',
    'middleware', 'default', 'get', 'post', 'put', 'delete',
    'use', 'listen', 'connect', 'setup', 'teardown',
  ]);

  for (const [filePath, content] of Object.entries(fileContents)) {
    // Named exports
    const exportRe = /export\s+(?:async\s+)?(?:function|const|class|let|var)\s+(\w+)/g;
    let m: RegExpExecArray | null;
    while ((m = exportRe.exec(content)) !== null) {
      allExports.set(m[1], filePath);
    }

    // Function defs
    const funcRe = /(?:(?:async\s+)?function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\()/g;
    while ((m = funcRe.exec(content)) !== null) {
      const name = m[1] || m[2];
      if (name) allFunctionDefs.set(name, filePath);
    }
  }

  for (const [filePath, content] of Object.entries(fileContents)) {
    // Named imports
    const importRe = /import\s+\{([^}]+)\}\s+from/g;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(content)) !== null) {
      m[1].split(',').forEach(n => {
        const trimmed = n.trim().split(/\s+as\s+/)[0].trim();
        if (trimmed) allImports.set(trimmed, filePath);
      });
    }

    // Default imports
    const defImportRe = /import\s+(\w+)\s+from/g;
    while ((m = defImportRe.exec(content)) !== null) {
      allImports.set(m[1], filePath);
    }

    // Function calls
    const callRe = /\b(\w+)\s*\(/g;
    while ((m = callRe.exec(content)) !== null) {
      allFunctionCalls.add(m[1]);
    }
  }

  const deadExports: DeadCodeItem[] = [];
  for (const [name, filePath] of allExports) {
    if (!allImports.has(name) && !SKIP_NAMES.has(name)) {
      deadExports.push({
        type: 'unused_export',
        name,
        file: filePath,
        reason: 'Exported but never imported anywhere',
        severity: 'medium',
      });
    }
  }

  const deadFunctions: DeadCodeItem[] = [];
  for (const [name, filePath] of allFunctionDefs) {
    if (!allFunctionCalls.has(name) && !SKIP_NAMES.has(name) && !allExports.has(name)) {
      deadFunctions.push({
        type: 'unused_function',
        name,
        file: filePath,
        reason: 'Defined but never called',
        severity: 'low',
      });
    }
  }

  for (const { name, file } of findUnusedPythonFunctions(fileContents)) {
    deadFunctions.push({ type: 'unused_function', name, file, reason: 'Defined but never called', severity: 'low' });
  }

  return {
    deadExports: deadExports.slice(0, 20),
    deadFunctions: deadFunctions.slice(0, 20),
    total: deadExports.length + deadFunctions.length,
    summary: `${deadExports.length} unused exports, ${deadFunctions.length} uncalled functions`,
  };
};

// ─── Stage 3: Circular Dependencies ──────────────────────────────────────────

const resolveDep = (fromFile: string, dep: string): string => {
  const dir = fromFile.includes('/') ? fromFile.split('/').slice(0, -1).join('/') : '';
  const parts = (dir ? dir + '/' + dep : dep).split('/');
  const resolved: string[] = [];
  for (const p of parts) {
    if (p === '..') resolved.pop();
    else if (p !== '.') resolved.push(p);
  }
  return resolved.join('/');
};

const findCircularDependencies = (fileContents: Record<string, string>): CircularDepsResult => {
  const graph = new Map<string, string[]>();

  for (const [filePath, content] of Object.entries(fileContents)) {
    const deps: string[] = [];
    const re = /import\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      if (m[1].startsWith('.')) deps.push(resolveDep(filePath, m[1]));
    }
    graph.set(filePath, isPythonFile(filePath) ? pythonImports(filePath, content, fileContents) : deps);
  }

  const cycles: CircularCycle[] = [];
  const visited = new Set<string>();
  const stack = new Set<string>();

  const dfs = (node: string, pathArr: string[]) => {
    visited.add(node);
    stack.add(node);

    for (const dep of graph.get(node) || []) {
      // normalize: try with extensions
      const candidates = [dep, dep + '.ts', dep + '.tsx', dep + '.js'];
      for (const candidate of candidates) {
        if (!visited.has(candidate)) {
          if (graph.has(candidate)) dfs(candidate, [...pathArr, candidate]);
        } else if (stack.has(candidate)) {
          const idx = pathArr.indexOf(candidate);
          const chain = idx !== -1 ? pathArr.slice(idx) : pathArr;
          if (chain.length > 1 && cycles.length < 10) {
            cycles.push({
              chain: [...chain, candidate],
              severity: 'error',
              description: 'Circular import detected — may cause initialization issues',
            });
          }
        }
      }
    }
    stack.delete(node);
  };

  for (const fp of graph.keys()) {
    if (!visited.has(fp)) dfs(fp, [fp]);
  }

  return { cycles, total: cycles.length, hasCritical: cycles.some(c => c.severity === 'error') };
};

// ─── Stage 4: Untouched Files ─────────────────────────────────────────────────

const getAllRepoFiles = (repoPath: string): string[] => {
  const files: string[] = [];
  const SKIP = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage']);
  const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.java', '.rs', '.rb', '.cs']);

  const traverse = (dir: string) => {
    let items: string[];
    try { items = fs.readdirSync(dir); } catch { return; }
    for (const item of items) {
      if (SKIP.has(item)) continue;
      const full = path.join(dir, item);
      let stat: fs.Stats;
      try { stat = fs.statSync(full); } catch { continue; }
      if (stat.isDirectory()) traverse(full);
      else if (CODE_EXTS.has(path.extname(item).toLowerCase())) {
        files.push(path.relative(repoPath, full).replace(/\\/g, '/'));
      }
    }
  };

  traverse(repoPath);
  return files;
};

const findUntouchedFiles = (repoPath: string): UntouchedResult => {
  const untouched: UntouchedFile[] = [];
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const files = getAllRepoFiles(repoPath);

  let gitAvailable = false;
  try {
    execFileSync('git', ['log', '-1', '--format=%H'], { cwd: repoPath, encoding: 'utf8', stdio: 'pipe' });
    gitAvailable = true;
  } catch { /* git not available */ }

  for (const filePath of files.slice(0, 100)) {
    try {
      let lastModifiedMs: number;

      if (gitAvailable) {
        // Filenames come from the cloned repo: pass them as arguments, never through a shell
        const out = execFileSync(
          'git',
          ['--literal-pathspecs', 'log', '-1', '--format=%ad', '--date=unix', '--', filePath],
          { cwd: repoPath, encoding: 'utf8', stdio: 'pipe' }
        ).trim();
        if (!out) continue;
        lastModifiedMs = parseInt(out) * 1000;
      } else {
        const fullPath = path.join(repoPath, filePath);
        const stat = fs.statSync(fullPath);
        lastModifiedMs = stat.mtimeMs;
      }

      if (lastModifiedMs < thirtyDaysAgo) {
        const daysAgo = Math.floor((Date.now() - lastModifiedMs) / (1000 * 60 * 60 * 24));
        untouched.push({
          file: filePath,
          daysAgo,
          lastModified: new Date(lastModifiedMs).toLocaleDateString(),
          severity: lastModifiedMs < ninetyDaysAgo ? 'high' : 'medium',
          suggestion: daysAgo > 90 ? 'Consider removing or archiving this file' : 'Review if still needed',
        });
      }
    } catch { /* skip */ }
  }

  return {
    files: untouched.sort((a, b) => b.daysAgo - a.daysAgo),
    total: untouched.length,
  };
};

// ─── Stage 5: Test Coverage Gaps ─────────────────────────────────────────────

const findTestCoverageGaps = (fileContents: Record<string, string>): TestGapsResult => {
  const sourceFiles: Record<string, string> = {};
  const testFiles: Record<string, string> = {};

  for (const [fp, content] of Object.entries(fileContents)) {
    const isTest = fp.includes('.test.') || fp.includes('.spec.') ||
      fp.includes('__tests__') || fp.includes('/tests/') ||
      (isPythonFile(fp) && isPythonTestFile(fp));
    if (isTest) testFiles[fp] = content;
    else sourceFiles[fp] = content;
  }

  const testedFunctions = new Set<string>();
  for (const content of Object.values(testFiles)) {
    const descRe = /(?:describe|it|test)\s*\(\s*['"`]([^'"`]+)/g;
    let m: RegExpExecArray | null;
    while ((m = descRe.exec(content)) !== null) {
      m[1].split(/\s+/).forEach(w => testedFunctions.add(w));
    }
    const callRe = /\b(\w+)\s*\(/g;
    while ((m = callRe.exec(content)) !== null) testedFunctions.add(m[1]);
  }

  const gaps: TestGap[] = [];
  let totalExported = 0;

  for (const [filePath, content] of Object.entries(sourceFiles)) {
    // Python has no export keyword: public top-level functions play that role
    const names = isPythonFile(filePath)
      ? extractPythonFunctions(content)
          .filter(fn => fn.topLevel && !fn.name.startsWith('_') && fn.name !== 'main')
          .map(fn => fn.name)
      : [...content.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map(m => m[1]);
    for (const name of names) {
      totalExported++;
      if (!testedFunctions.has(name)) {
        gaps.push({
          file: filePath,
          function: name,
          severity: 'medium',
          suggestion: `Add unit tests for ${name}()`,
        });
      }
    }
  }

  const testedCount = totalExported - gaps.length;
  const coveragePercent = totalExported > 0
    ? Math.round((testedCount / totalExported) * 100)
    : 100;

  return { gaps: gaps.slice(0, 30), total: gaps.length, coveragePercent, testedCount, totalFunctions: totalExported };
};

// ─── Stage 6: Health Score ────────────────────────────────────────────────────

const calculateHealthScore = (data: {
  complexity: ComplexityResult;
  deadCode: DeadCodeResult;
  circularDeps: CircularDepsResult;
  untouched: UntouchedResult;
  testGaps: TestGapsResult;
}): HealthScore => {
  let score = 100;
  score -= data.complexity.criticalCount * 12;
  score -= data.complexity.highCount * 6;
  score -= Math.min(15, data.complexity.averageComplexity * 1.5);
  score -= Math.min(15, data.deadCode.total * 2);
  score -= data.circularDeps.total * 10;
  score -= Math.min(8, data.untouched.total * 1.5);
  score -= Math.min(20, data.testGaps.total * 3);
  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade: HealthScore['grade'];
  let color: string;
  let label: string;
  if (score >= 90) { grade = 'A'; color = '#22c55e'; label = 'Excellent'; }
  else if (score >= 75) { grade = 'B'; color = '#84cc16'; label = 'Good'; }
  else if (score >= 60) { grade = 'C'; color = '#eab308'; label = 'Fair'; }
  else if (score >= 40) { grade = 'D'; color = '#f97316'; label = 'Poor'; }
  else { grade = 'F'; color = '#ef4444'; label = 'Critical'; }

  return { score, grade, color, label };
};

// ─── Main Analysis Runner ─────────────────────────────────────────────────────

function getRepoPath(repoId: string): string {
  const repoName = getRepoName(repoId);
  const backendPath = path.join(process.cwd(), '.repos', repoName);
  const rootPath = path.join(process.cwd(), '..', '.repos', repoName);
  if (fs.existsSync(backendPath)) return backendPath;
  if (fs.existsSync(rootPath)) return rootPath;
  return backendPath;
}

const runPulseAnalysis = async (jobId: string, repoId: string, userId?: string) => {
  try {
    const repoPath = getRepoPath(repoId);

    // Build full file index (higher char limit for complexity analysis)
    const fileIndexMap = buildFileIndex(repoPath, 50000);
    const fileContents: Record<string, string> = {};
    let skippedCount = 0;
    let keptCount = 0;

    for (const [filePath, content] of fileIndexMap.entries()) {
      if (shouldSkipForLLM(filePath)) {
        skippedCount++;
      } else {
        fileContents[filePath] = content;
        keptCount++;
      }
    }
    console.log(`[Pulse] Filtered file contents: skipped ${skippedCount} files, keeping ${keptCount} files for LLM/Analysis`);

    const totalFiles = Object.keys(fileContents).length;
    const totalLines = Object.values(fileContents).reduce(
      (sum, c) => sum + c.split('\n').length, 0
    );

    if (totalFiles === 0) throw new Error(`No files found at: ${repoPath}`);

    // Stage 1
    updateJob(jobId, { stage: 1, stepLabel: 'Analyzing complexity...' });
    const complexity = analyzeComplexity(fileContents);

    // Stage 2
    updateJob(jobId, { stage: 2, stepLabel: 'Detecting dead code...' });
    const deadCode = detectDeadCode(fileContents);

    // Stage 3
    updateJob(jobId, { stage: 3, stepLabel: 'Mapping circular dependencies...' });
    const circularDeps = findCircularDependencies(fileContents);

    // Stage 4
    updateJob(jobId, { stage: 4, stepLabel: 'Checking file activity...' });
    const untouched = findUntouchedFiles(repoPath);

    // Stage 5
    updateJob(jobId, { stage: 5, stepLabel: 'Analyzing test coverage...' });
    const testGaps = findTestCoverageGaps(fileContents);

    // Stage 6
    updateJob(jobId, { stage: 6, stepLabel: 'Calculating health score...' });
    const healthScore = calculateHealthScore({ complexity, deadCode, circularDeps, untouched, testGaps });

    const result: PulseResult = {
      complexity, deadCode, circularDeps, untouched, testGaps, healthScore,
      totalFiles, totalLines,
    };

    updateJob(jobId, { status: 'complete', stepLabel: 'Analysis complete', result });

    if (userId) {
      try {
        db.prepare(`
          INSERT INTO pulse_snapshots (user_id, repo_url, health_score, result)
          VALUES (?, ?, ?, ?)
        `).run(
          userId,
          repoId,
          healthScore.score,
          JSON.stringify(result)
        );
        console.log(`[DB] Saved pulse snapshot for user ${userId} and repo ${repoId}`);
      } catch (dbErr) {
        console.error('[DB] Failed to save pulse snapshot:', dbErr);
      }
    }

    console.log(`[Pulse] Analysis complete for job ${jobId} — health: ${healthScore.grade} (${healthScore.score})`);
  } catch (err: any) {
    console.error(`[Pulse] Analysis failed for ${jobId}:`, err.message);
    updateJob(jobId, { status: 'error', error: err.message || 'Unknown error' });
  }
};

// ─── Routes ───────────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const { repoId } = req.body;
    if (!repoId || typeof repoId !== 'string') {
      return res.status(400).json({ error: 'repoId is required' });
    }

    const jobId = crypto.randomUUID();
    jobs.set(jobId, { status: 'queued', stage: 0, stepLabel: 'Queued...' });

    runPulseAnalysis(jobId, repoId, req.userId).catch(err => {
      console.error('[Pulse] Background runner crashed:', err);
    });

    res.json({ jobId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/status/:jobId', (req: Request, res: Response): any => {
  try {
    const job = jobs.get(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to check status' });
  }
});

export default router;
