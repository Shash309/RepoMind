'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import HealthGauge from './HealthGauge';
import ComplexityChart from './ComplexityChart';
import type {
  PulseResult, PulseStep,
  ComplexityHotspot, DeadCodeItem, CircularCycle,
  UntouchedFile, TestGap,
} from '../hooks/useRepoPulse';

// ─── Colour tokens ────────────────────────────────────────────────────────────

const C = {
  bg:           '#080810',
  card:         'rgba(13,13,22,0.95)',
  glass:        'rgba(255,255,255,0.025)',
  border:       'rgba(124,58,237,0.12)',
  borderHover:  'rgba(124,58,237,0.4)',
  violet:       '#7c3aed',
  cyan:         '#06b6d4',
  critical:     '#ef4444',
  high:         '#f97316',
  medium:       '#eab308',
  low:          '#22c55e',
  text:         '#f1f5f9',
  muted:        '#6b7280',
  subtle:       '#374151',
};

const RISK_COLORS: Record<string, string> = {
  critical: C.critical, high: C.high, medium: C.medium, low: C.low,
};

// ─── Loading screen ───────────────────────────────────────────────────────────

function PulseLoader({ steps, currentStage }: { steps: PulseStep[]; currentStage: number }) {
  const progress = Math.round((currentStage / 6) * 100);

  // Floating particles
  const particles = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    x: 10 + (i * 7.5),
    delay: i * 0.3,
    duration: 4 + (i % 3),
  }));

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: C.bg, position: 'relative', overflow: 'hidden',
    }}>
      {/* Grid pattern */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.04,
        backgroundImage: 'linear-gradient(rgba(124,58,237,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(124,58,237,0.5) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
      }} />

      {/* Floating particles */}
      {particles.map(p => (
        <motion.div
          key={p.id}
          style={{
            position: 'absolute', bottom: -8,
            left: `${p.x}%`,
            width: 4, height: 4, borderRadius: '50%',
            background: p.id % 3 === 0 ? C.violet : p.id % 3 === 1 ? C.cyan : '#a78bfa',
            opacity: 0.4,
          }}
          animate={{ y: [0, -600], opacity: [0.4, 0] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}

      <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 440, padding: '0 24px' }}>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: 'center', marginBottom: 40 }}
        >
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 56, height: 56, borderRadius: 16, marginBottom: 16,
            background: 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(6,182,212,0.1))',
            border: `1px solid rgba(124,58,237,0.3)`,
          }}>
            <span style={{ fontSize: 24 }}>📊</span>
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: C.text, margin: 0, letterSpacing: '-0.02em' }}>
            Analyzing Repository Health
          </h2>
          <p style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>
            Running {steps.length} analysis passes...
          </p>
        </motion.div>

        {/* Steps */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
          {steps.map((step, i) => (
            <motion.div
              key={step.index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px', borderRadius: 10,
                background: step.active
                  ? 'rgba(124,58,237,0.08)'
                  : step.done
                  ? 'rgba(34,197,94,0.05)'
                  : 'rgba(255,255,255,0.02)',
                border: `1px solid ${
                  step.active ? 'rgba(124,58,237,0.3)'
                  : step.done ? 'rgba(34,197,94,0.2)'
                  : 'rgba(255,255,255,0.04)'
                }`,
                transition: 'all 0.3s',
              }}
            >
              {/* Status icon */}
              <div style={{ width: 20, height: 20, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {step.done ? (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    style={{ fontSize: 14, color: '#22c55e' }}
                  >✓</motion.span>
                ) : step.active ? (
                  <motion.div
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    style={{ width: 8, height: 8, borderRadius: '50%', background: C.violet }}
                  />
                ) : (
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.subtle }} />
                )}
              </div>

              <span style={{ fontSize: 13 }}>{step.icon}</span>
              <span style={{
                fontSize: 13, flex: 1,
                color: step.done ? '#22c55e' : step.active ? '#c4b5fd' : C.muted,
                fontWeight: step.active ? 600 : 400,
              }}>
                {step.label}
              </span>
            </motion.div>
          ))}
        </div>

        {/* Progress bar */}
        <div style={{
          height: 6, borderRadius: 3, overflow: 'hidden',
          background: 'rgba(255,255,255,0.05)',
          boxShadow: '0 0 12px rgba(124,58,237,0.2)',
        }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            style={{
              height: '100%', borderRadius: 3,
              background: 'linear-gradient(90deg, #7c3aed, #06b6d4)',
              boxShadow: '0 0 10px rgba(124,58,237,0.6)',
            }}
          />
        </div>
        <p style={{ fontSize: 11, color: C.muted, textAlign: 'center', marginTop: 8 }}>{progress}%</p>
      </div>
    </div>
  );
}

// ─── Metric card ─────────────────────────────────────────────────────────────

interface MetricCardProps {
  icon: string;
  title: string;
  value: number;
  unit: string;
  color: string;
  detail: string;
  active: boolean;
  onClick: () => void;
}

function MetricCard({ icon, title, value, unit, color, detail, active, onClick }: MetricCardProps) {
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    let start = 0;
    const steps = 24;
    const inc = value / steps;
    const timer = setInterval(() => {
      start += inc;
      if (start >= value) { setDisplayed(value); clearInterval(timer); }
      else setDisplayed(Math.round(start));
    }, 30);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -2, borderColor: color + '55' }}
      whileTap={{ scale: 0.97 }}
      style={{
        padding: '16px',
        background: active ? `${color}12` : C.card,
        border: `1px solid ${active ? color + '50' : C.border}`,
        borderLeft: `3px solid ${color}`,
        borderRadius: 12,
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'all 0.2s',
        backdropFilter: 'blur(20px)',
        boxShadow: active ? `0 0 20px ${color}20` : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 20 }}>{icon}</span>
        {active && (
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: color, marginTop: 4 }} />
        )}
      </div>
      <div style={{
        fontSize: 28, fontWeight: 800, color,
        lineHeight: 1, letterSpacing: '-0.04em',
        fontVariantNumeric: 'tabular-nums',
        marginBottom: 2,
      }}>
        {displayed}
        <span style={{ fontSize: 12, fontWeight: 500, color: C.muted, marginLeft: 4 }}>{unit}</span>
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>
        {title}
      </div>
      <div style={{ fontSize: 11, color: C.subtle, lineHeight: 1.4 }}>{detail}</div>
    </motion.button>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({
  icon, title, count, color, expanded, onToggle,
}: { icon: string; title: string; count: number; color: string; expanded: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 12,
        padding: '14px 16px', background: 'transparent',
        border: 'none', borderBottom: `1px solid rgba(255,255,255,0.05)`,
        cursor: 'pointer', textAlign: 'left',
      }}
    >
      <div style={{ width: 3, height: 24, borderRadius: 2, background: color, flexShrink: 0 }} />
      <span style={{ fontSize: 16 }}>{icon}</span>
      <span style={{ fontSize: 14, fontWeight: 600, color: C.text, flex: 1 }}>{title}</span>
      <span style={{
        fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
        background: `${color}20`, color,
      }}>{count}</span>
      <span style={{ color: C.muted, fontSize: 14, transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
        ▾
      </span>
    </button>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ message, subtext }: { message: string; subtext: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        padding: '24px 20px', textAlign: 'center',
        background: 'rgba(34,197,94,0.04)',
        border: '1px solid rgba(34,197,94,0.15)',
        borderRadius: 10, margin: '12px 16px',
      }}
    >
      <div style={{ fontSize: 20, marginBottom: 6 }}>✅</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#22c55e', marginBottom: 4 }}>{message}</div>
      <div style={{ fontSize: 12, color: C.muted, fontStyle: 'italic' }}>{subtext}</div>
    </motion.div>
  );
}

// ─── Fix button ───────────────────────────────────────────────────────────────

function FixButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      style={{
        padding: '4px 10px', borderRadius: 6,
        fontSize: 10, fontWeight: 600, cursor: 'pointer',
        background: 'linear-gradient(135deg, rgba(124,58,237,0.25), rgba(6,182,212,0.15))',
        border: '1px solid rgba(124,58,237,0.35)',
        color: '#c4b5fd', whiteSpace: 'nowrap',
        transition: 'all 0.15s',
      }}
    >
      {label}
    </motion.button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface RepoPulseProps {
  status: 'analyzing' | 'complete' | 'error';
  currentStage: number;
  steps: PulseStep[];
  result: PulseResult | null;
  error: string | null;
  analyzedAt: Date | null;
  repoUrl: string;
  onReanalyze: () => void;
  onSendToChat: (message: string) => void;
}

type ActivePanel = 'complexity' | 'deadCode' | 'circularDeps' | 'untouched' | 'testGaps' | null;

export default function RepoPulse({
  status, currentStage, steps, result, error,
  analyzedAt, repoUrl, onReanalyze, onSendToChat,
}: RepoPulseProps) {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [elapsedStr, setElapsedStr] = useState('just now');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Live "analyzed X minutes ago" ticker
  useEffect(() => {
    if (!analyzedAt) return;
    const update = () => {
      const secs = Math.floor((Date.now() - analyzedAt.getTime()) / 1000);
      if (secs < 60) setElapsedStr('just now');
      else if (secs < 3600) setElapsedStr(`${Math.floor(secs / 60)} min ago`);
      else setElapsedStr(`${Math.floor(secs / 3600)} hr ago`);
    };
    update();
    const t = setInterval(update, 15000);
    return () => clearInterval(t);
  }, [analyzedAt]);

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel(prev => prev === panel ? null : panel);
    setTimeout(() => scrollRef.current?.scrollTo({ top: 999999, behavior: 'smooth' }), 100);
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (status === 'analyzing') {
    return <PulseLoader steps={steps} currentStage={currentStage} />;
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (status === 'error' || !result) {
    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: C.bg, flexDirection: 'column', gap: 16,
      }}>
        <div style={{ fontSize: 32 }}>⚠️</div>
        <div style={{ fontSize: 15, fontWeight: 600, color: C.critical }}>Analysis Failed</div>
        <div style={{ fontSize: 13, color: C.muted, textAlign: 'center', maxWidth: 300 }}>
          {error || 'An unexpected error occurred.'}
        </div>
        <motion.button
          onClick={onReanalyze}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          style={{
            padding: '8px 20px', borderRadius: 8, cursor: 'pointer',
            background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
            border: 'none', color: '#fff', fontSize: 13, fontWeight: 600,
          }}
        >
          Retry Analysis
        </motion.button>
      </div>
    );
  }

  // ── Dashboard ──────────────────────────────────────────────────────────────
  const { healthScore, complexity, deadCode, circularDeps, untouched, testGaps } = result;
  const repoName = repoUrl.split('/').pop() || repoUrl;

  const metrics = [
    {
      key: 'complexity' as ActivePanel,
      icon: '🔥', title: 'Complexity',
      value: complexity.criticalCount + complexity.highCount,
      unit: 'hotspots',
      color: (complexity.criticalCount > 0 ? C.critical : complexity.highCount > 0 ? C.high : C.low),
      detail: `Avg: ${complexity.averageComplexity.toFixed(1)} · ${complexity.totalFunctions} functions`,
    },
    {
      key: 'deadCode' as ActivePanel,
      icon: '💀', title: 'Dead Code',
      value: deadCode.total,
      unit: 'issues',
      color: deadCode.total > 5 ? C.high : deadCode.total > 0 ? C.medium : C.low,
      detail: deadCode.summary,
    },
    {
      key: 'circularDeps' as ActivePanel,
      icon: '🔄', title: 'Circular Deps',
      value: circularDeps.total,
      unit: 'cycles',
      color: circularDeps.total > 0 ? C.critical : C.low,
      detail: circularDeps.total > 0 ? 'May cause init issues' : 'Clean import structure',
    },
    {
      key: 'untouched' as ActivePanel,
      icon: '🧊', title: 'Untouched Files',
      value: untouched.total,
      unit: 'files',
      color: untouched.total > 5 ? C.medium : untouched.total > 0 ? C.medium : C.low,
      detail: 'Not modified in 30+ days',
    },
    {
      key: 'testGaps' as ActivePanel,
      icon: '🧪', title: 'Test Gaps',
      value: testGaps.total,
      unit: 'functions',
      color: testGaps.total > 5 ? C.high : testGaps.total > 0 ? C.medium : C.low,
      detail: `${testGaps.coveragePercent}% export coverage`,
    },
    {
      key: null as ActivePanel,
      icon: '📁', title: 'Files Analyzed',
      value: result.totalFiles,
      unit: 'files',
      color: C.violet,
      detail: `${result.totalLines.toLocaleString()} total lines`,
    },
  ];

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      background: C.bg, overflow: 'hidden',
    }}>
      {/* ── Header strip ──────────────────────────────────────────────────── */}
      <div style={{
        flexShrink: 0,
        display: 'flex', alignItems: 'center', gap: 20,
        padding: '16px 24px',
        background: 'rgba(10,10,18,0.95)',
        borderBottom: `1px solid ${C.border}`,
        backdropFilter: 'blur(20px)',
      }}>
        {/* Gauge */}
        <HealthGauge
          score={healthScore.score}
          grade={healthScore.grade}
          color={healthScore.color}
          label={healthScore.label}
        />

        {/* Repo info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Repo Pulse
            </span>
            <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#22c55e' }} />
          </div>
          <h2 style={{
            fontSize: 20, fontWeight: 700, color: C.text,
            margin: 0, letterSpacing: '-0.02em',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {repoName}
          </h2>
          <p style={{ fontSize: 12, color: C.muted, margin: '4px 0 0' }}>
            Analyzed {elapsedStr} · {result.totalFiles} files
          </p>

          {/* Quick summary badges */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {[
              { label: `Grade ${healthScore.grade}`, color: healthScore.color },
              { label: `${complexity.criticalCount} critical`, color: C.critical },
              { label: `${deadCode.total} dead`, color: C.high },
              { label: `${testGaps.coveragePercent}% covered`, color: testGaps.coveragePercent > 70 ? C.low : C.medium },
            ].map(b => (
              <span key={b.label} style={{
                fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
                background: `${b.color}18`, color: b.color,
                border: `1px solid ${b.color}30`,
              }}>{b.label}</span>
            ))}
          </div>
        </div>

        {/* Re-analyze */}
        <div style={{ flexShrink: 0, textAlign: 'right' }}>
          <motion.button
            onClick={onReanalyze}
            whileHover={{ rotate: 180, scale: 1.05 }}
            transition={{ rotate: { duration: 0.4 }, scale: { duration: 0.15 } }}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 14px', borderRadius: 8, cursor: 'pointer',
              background: 'rgba(255,255,255,0.04)',
              border: `1px solid rgba(255,255,255,0.08)`,
              color: C.muted, fontSize: 12,
            }}
          >
            <RefreshCw size={13} />
            Re-analyze
          </motion.button>
        </div>
      </div>

      {/* ── Scrollable body ────────────────────────────────────────────────── */}
      <div ref={scrollRef} style={{
        flex: 1, overflowY: 'auto', padding: '20px 24px',
        scrollbarWidth: 'thin', scrollbarColor: 'rgba(124,58,237,0.3) transparent',
      }}>

        {/* Metric cards grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 12,
          marginBottom: 24,
        }}>
          {metrics.map((m, i) => (
            <motion.div
              key={m.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <MetricCard
                icon={m.icon}
                title={m.title}
                value={m.value}
                unit={m.unit}
                color={m.color}
                detail={m.detail}
                active={activePanel === m.key}
                onClick={() => m.key && togglePanel(m.key)}
              />
            </motion.div>
          ))}
        </div>

        {/* ── Detail panels ────────────────────────────────────────────────── */}
        <div style={{
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          overflow: 'hidden',
        }}>

          {/* ── Complexity ──────────────────────────────────────────────── */}
          <SectionHeader
            icon="🔥" title="Complexity Hotspots"
            count={complexity.hotspots.length}
            color={C.critical}
            expanded={activePanel === 'complexity'}
            onToggle={() => togglePanel('complexity')}
          />
          <AnimatePresence>
            {activePanel === 'complexity' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ padding: '16px' }}>
                  {complexity.hotspots.length === 0 ? (
                    <EmptyState
                      message="No complexity hotspots found"
                      subtext="This codebase has clean, readable functions."
                    />
                  ) : (
                    <ComplexityChart
                      hotspots={complexity.hotspots}
                      onFix={(h: ComplexityHotspot) => onSendToChat(
                        `Refactor the function \`${h.function}()\` in \`${h.file}\` — it has a cyclomatic complexity score of ${h.score} (${h.level}). Break it into smaller, focused functions.`
                      )}
                    />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Dead Code ───────────────────────────────────────────────── */}
          <SectionHeader
            icon="💀" title="Dead Code"
            count={deadCode.total}
            color={C.high}
            expanded={activePanel === 'deadCode'}
            onToggle={() => togglePanel('deadCode')}
          />
          <AnimatePresence>
            {activePanel === 'deadCode' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {deadCode.total === 0 ? (
                    <EmptyState
                      message="No dead code detected"
                      subtext="Every function and export is being used."
                    />
                  ) : (
                    [...deadCode.deadExports, ...deadCode.deadFunctions].map((item: DeadCodeItem, i) => (
                      <motion.div
                        key={`${item.file}-${item.name}`}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.03 }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', borderRadius: 8,
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid rgba(249,115,22,0.1)',
                        }}
                      >
                        <span style={{ fontSize: 14 }}>
                          {item.type === 'unused_export' ? '📦' : '💀'}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#f87171', marginBottom: 2 }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: 10, color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.file}
                          </div>
                        </div>
                        <span style={{
                          fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                          background: item.type === 'unused_export' ? 'rgba(249,115,22,0.15)' : 'rgba(239,68,68,0.1)',
                          color: item.type === 'unused_export' ? C.high : '#f87171',
                          textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap',
                        }}>
                          {item.type === 'unused_export' ? 'Unused Export' : 'Dead Fn'}
                        </span>
                        <FixButton
                          label="🗑️ Remove"
                          onClick={() => onSendToChat(
                            `Remove the unused ${item.type === 'unused_export' ? 'export' : 'function'} \`${item.name}\` from \`${item.file}\` — it is ${item.reason.toLowerCase()}.`
                          )}
                        />
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Circular Deps ────────────────────────────────────────────── */}
          <SectionHeader
            icon="🔄" title="Circular Dependencies"
            count={circularDeps.total}
            color={C.critical}
            expanded={activePanel === 'circularDeps'}
            onToggle={() => togglePanel('circularDeps')}
          />
          <AnimatePresence>
            {activePanel === 'circularDeps' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {circularDeps.total === 0 ? (
                    <EmptyState
                      message="No circular dependencies"
                      subtext="Clean import structure throughout."
                    />
                  ) : (
                    circularDeps.cycles.map((cycle: CircularCycle, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.05 }}
                        style={{
                          padding: '12px 14px', borderRadius: 10,
                          background: 'rgba(239,68,68,0.05)',
                          border: '1px solid rgba(239,68,68,0.2)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                          <motion.span
                            animate={{ opacity: [1, 0.4, 1] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            style={{ fontSize: 14 }}
                          >⚠️</motion.span>
                          <span style={{ fontSize: 11, fontWeight: 600, color: C.critical, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            Circular Import
                          </span>
                          <span style={{
                            marginLeft: 'auto', fontSize: 10, padding: '2px 6px', borderRadius: 4,
                            background: 'rgba(239,68,68,0.15)', color: C.critical, fontWeight: 700,
                          }}>
                            {cycle.severity.toUpperCase()}
                          </span>
                        </div>

                        {/* Chain visualization */}
                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
                          {cycle.chain.map((node, j) => (
                            <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <span style={{
                                fontSize: 10, fontFamily: 'monospace', padding: '3px 8px',
                                borderRadius: 4, background: 'rgba(239,68,68,0.12)',
                                border: '1px solid rgba(249,115,22,0.3)', color: C.high,
                              }}>
                                {node.split('/').pop()}
                              </span>
                              {j < cycle.chain.length - 1 && (
                                <span style={{ color: C.high, fontSize: 12 }}>──→</span>
                              )}
                            </div>
                          ))}
                        </div>
                        <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>{cycle.description}</p>
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Untouched Files ──────────────────────────────────────────── */}
          <SectionHeader
            icon="🧊" title="Untouched Files"
            count={untouched.total}
            color={C.medium}
            expanded={activePanel === 'untouched'}
            onToggle={() => togglePanel('untouched')}
          />
          <AnimatePresence>
            {activePanel === 'untouched' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {untouched.total === 0 ? (
                    <EmptyState
                      message="All files are recently active"
                      subtext="No files have been idle for 30+ days."
                    />
                  ) : (
                    untouched.files.map((f: UntouchedFile, i) => {
                      const dotColor = f.daysAgo > 90 ? C.critical : f.daysAgo > 60 ? C.high : C.medium;
                      const barWidth = Math.min(100, (f.daysAgo / 180) * 100);
                      return (
                        <motion.div
                          key={f.file}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                          style={{
                            padding: '10px 12px', borderRadius: 8,
                            background: 'rgba(255,255,255,0.02)',
                            border: `1px solid ${dotColor}18`,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                            <span style={{
                              fontSize: 11, fontFamily: 'monospace', color: C.muted, flex: 1,
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>
                              {f.file}
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: dotColor, flexShrink: 0 }}>
                              {f.daysAgo}d ago
                            </span>
                          </div>
                          {/* Timeline bar */}
                          <div style={{ height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
                            <div style={{ width: `${barWidth}%`, height: '100%', background: dotColor, borderRadius: 2 }} />
                          </div>
                          <div style={{ fontSize: 10, color: C.subtle, marginTop: 4 }}>
                            Last modified: {f.lastModified} · {f.suggestion}
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Test Gaps ────────────────────────────────────────────────── */}
          <SectionHeader
            icon="🧪" title="Test Coverage Gaps"
            count={testGaps.total}
            color={C.high}
            expanded={activePanel === 'testGaps'}
            onToggle={() => togglePanel('testGaps')}
          />
          <AnimatePresence>
            {activePanel === 'testGaps' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ padding: '12px 16px' }}>
                  {/* Coverage summary */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '10px 14px', borderRadius: 8,
                    background: 'rgba(255,255,255,0.03)',
                    border: C.border, marginBottom: 12,
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>
                        {testGaps.testedCount} / {testGaps.totalFunctions} exported functions tested
                      </div>
                      <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                        <div style={{
                          width: `${testGaps.coveragePercent}%`, height: '100%', borderRadius: 2,
                          background: testGaps.coveragePercent > 70 ? C.low : testGaps.coveragePercent > 40 ? C.medium : C.critical,
                        }} />
                      </div>
                    </div>
                    <span style={{
                      fontSize: 20, fontWeight: 800,
                      color: testGaps.coveragePercent > 70 ? C.low : testGaps.coveragePercent > 40 ? C.medium : C.critical,
                    }}>
                      {testGaps.coveragePercent}%
                    </span>
                  </div>

                  {testGaps.total === 0 ? (
                    <EmptyState
                      message="All exported functions are tested"
                      subtext="Great test coverage across the codebase."
                    />
                  ) : (
                    (() => {
                      // Group by file
                      const byFile = testGaps.gaps.reduce<Record<string, TestGap[]>>((acc, g) => {
                        (acc[g.file] = acc[g.file] || []).push(g);
                        return acc;
                      }, {});
                      return Object.entries(byFile).map(([file, gaps], fi) => (
                        <motion.div
                          key={file}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: fi * 0.05 }}
                          style={{ marginBottom: 12 }}
                        >
                          <div style={{
                            fontSize: 10, fontFamily: 'monospace', color: C.muted,
                            padding: '4px 8px', background: 'rgba(255,255,255,0.03)',
                            borderRadius: 4, marginBottom: 6, display: 'inline-block',
                          }}>
                            📄 {file.split('/').slice(-2).join('/')}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {gaps.map((g: TestGap) => (
                              <div key={g.function} style={{
                                display: 'flex', alignItems: 'center', gap: 8,
                                padding: '6px 10px', borderRadius: 6,
                                background: 'rgba(249,115,22,0.04)',
                                border: '1px solid rgba(249,115,22,0.1)',
                              }}>
                                <span style={{ fontSize: 12, color: C.subtle }}>☐</span>
                                <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#fbbf24', flex: 1 }}>
                                  {g.function}()
                                </span>
                                <FixButton
                                  label="🧪 Generate Tests"
                                  onClick={() => onSendToChat(
                                    `Generate comprehensive unit tests for the function \`${g.function}()\` in \`${g.file}\`. Include edge cases and error scenarios.`
                                  )}
                                />
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      ));
                    })()
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom spacer */}
        <div style={{ height: 24 }} />
      </div>
    </div>
  );
}
