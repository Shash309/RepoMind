import { useState, useRef } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export type PulseStatus = 'idle' | 'analyzing' | 'complete' | 'error';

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

export interface PulseStep {
  index: number;
  label: string;
  icon: string;
  done: boolean;
  active: boolean;
}

// ─── Stage definitions ────────────────────────────────────────────────────────

const PULSE_STAGES = [
  { index: 1, label: 'Analyzing complexity...', icon: '🔥' },
  { index: 2, label: 'Detecting dead code...', icon: '💀' },
  { index: 3, label: 'Mapping dependencies...', icon: '🔄' },
  { index: 4, label: 'Checking file activity...', icon: '🧊' },
  { index: 5, label: 'Analyzing test coverage...', icon: '🧪' },
  { index: 6, label: 'Calculating health score...', icon: '📊' },
];

const POLL_INTERVAL_MS = 800;

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useRepoPulse() {
  const [status, setStatus] = useState<PulseStatus>('idle');
  const [currentStage, setCurrentStage] = useState(0);
  const [result, setResult] = useState<PulseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<Date | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const getSteps = (): PulseStep[] =>
    PULSE_STAGES.map(s => ({
      ...s,
      done: currentStage > s.index || status === 'complete',
      active: currentStage === s.index && status === 'analyzing',
    }));

  const pollStatus = (jobId: string) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/pulse/status/${jobId}`);
        if (!res.ok) { stopPolling(); setStatus('error'); setError('Poll failed'); return; }

        const job = await res.json() as {
          status: string; stage: number; stepLabel: string;
          result?: PulseResult; error?: string;
        };

        setCurrentStage(job.stage ?? 0);

        if (job.status === 'complete' && job.result) {
          stopPolling();
          setResult(job.result);
          setStatus('complete');
          setAnalyzedAt(new Date());
        } else if (job.status === 'error') {
          stopPolling();
          setStatus('error');
          setError(job.error || 'Analysis failed');
        }
      } catch {
        stopPolling();
        setStatus('error');
        setError('Lost connection to server');
      }
    }, POLL_INTERVAL_MS);
  };

  const startAnalysis = async (repoUrl: string) => {
    stopPolling();
    setStatus('analyzing');
    setCurrentStage(0);
    setResult(null);
    setError(null);

    try {
      const res = await fetch('/api/pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId: repoUrl }),
      });
      if (!res.ok) throw new Error(await res.text());
      const { jobId } = await res.json() as { jobId: string };
      pollStatus(jobId);
    } catch (err: any) {
      setStatus('error');
      setError(err.message || 'Failed to start analysis');
    }
  };

  const reset = () => {
    stopPolling();
    setStatus('idle');
    setCurrentStage(0);
    setResult(null);
    setError(null);
    setAnalyzedAt(null);
  };

  return {
    status,
    currentStage,
    result,
    error,
    analyzedAt,
    steps: getSteps(),
    isAnalyzing: status === 'analyzing',
    startAnalysis,
    reset,
  };
}
