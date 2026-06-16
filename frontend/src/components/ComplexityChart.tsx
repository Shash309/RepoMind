'use client';

import { motion } from 'framer-motion';
import type { ComplexityHotspot } from '../hooks/useRepoPulse';

const RISK_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high:     '#f97316',
  medium:   '#eab308',
  low:      '#22c55e',
};

const RISK_GRADIENTS: Record<string, string> = {
  critical: 'linear-gradient(90deg, #ef4444, #dc2626)',
  high:     'linear-gradient(90deg, #f97316, #ea580c)',
  medium:   'linear-gradient(90deg, #eab308, #ca8a04)',
  low:      'linear-gradient(90deg, #22c55e, #16a34a)',
};

interface ComplexityChartProps {
  hotspots: ComplexityHotspot[];
  onFix: (h: ComplexityHotspot) => void;
}

export default function ComplexityChart({ hotspots, onFix }: ComplexityChartProps) {
  if (!hotspots.length) return null;
  const maxScore = Math.max(...hotspots.map(h => h.score), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {hotspots.map((h, i) => (
        <motion.div
          key={`${h.file}-${h.function}`}
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.04 }}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '8px 12px',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: 8,
            border: `1px solid ${RISK_COLORS[h.level]}18`,
          }}
        >
          {/* Function name + file */}
          <div style={{ width: 160, flexShrink: 0 }}>
            <div style={{
              fontSize: 12, fontFamily: 'monospace',
              color: '#a78bfa', whiteSpace: 'nowrap',
              overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {h.function}()
            </div>
            <div style={{
              fontSize: 10, color: '#4b5563',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {h.file.split('/').slice(-2).join('/')}
            </div>
          </div>

          {/* Bar */}
          <div style={{
            flex: 1, height: 18,
            background: 'rgba(255,255,255,0.04)',
            borderRadius: 4, overflow: 'hidden',
            position: 'relative',
          }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(h.score / maxScore) * 100}%` }}
              transition={{ duration: 0.9, delay: i * 0.04, ease: 'easeOut' }}
              style={{
                height: '100%',
                background: RISK_GRADIENTS[h.level],
                borderRadius: 4,
                boxShadow: `0 0 8px ${RISK_COLORS[h.level]}40`,
              }}
            />
          </div>

          {/* Score */}
          <span style={{
            width: 28, fontSize: 12, fontWeight: 700,
            color: RISK_COLORS[h.level], textAlign: 'right', flexShrink: 0,
          }}>
            {h.score}
          </span>

          {/* Fix button */}
          <motion.button
            onClick={() => onFix(h)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            style={{
              flexShrink: 0, padding: '3px 8px', borderRadius: 6,
              fontSize: 10, fontWeight: 600, cursor: 'pointer',
              background: 'rgba(124,58,237,0.15)',
              border: '1px solid rgba(124,58,237,0.3)',
              color: '#a78bfa', transition: 'all 0.15s',
            }}
          >
            ⚡ Fix
          </motion.button>
        </motion.div>
      ))}
    </div>
  );
}
