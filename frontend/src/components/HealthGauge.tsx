'use client';

import { motion } from 'framer-motion';

interface HealthGaugeProps {
  score: number;
  grade: string;
  color: string;
  label: string;
}

export default function HealthGauge({ score, grade, color, label }: HealthGaugeProps) {
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: 180, height: 180, flexShrink: 0 }}>
      {/* Slowly rotating dashed ring for depth */}
      <svg
        width="180" height="180" viewBox="0 0 180 180"
        style={{ position: 'absolute', inset: 0, animation: 'pulseSpin 20s linear infinite', opacity: 0.25 }}
      >
        <circle
          cx="90" cy="90" r={radius + 14}
          fill="none"
          stroke={color}
          strokeWidth="1"
          strokeDasharray="4 8"
          strokeLinecap="round"
        />
      </svg>

      <svg width="180" height="180" viewBox="0 0 180 180" style={{ position: 'absolute', inset: 0 }}>
        {/* Track */}
        <circle
          cx="90" cy="90" r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="12"
        />
        {/* Animated score arc */}
        <motion.circle
          cx="90" cy="90" r={radius}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.6, ease: 'easeOut' }}
          transform="rotate(-90 90 90)"
          style={{ filter: `drop-shadow(0 0 12px ${color})` }}
        />
      </svg>

      {/* Centre text */}
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        gap: 2,
      }}>
        <motion.span
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          style={{ fontSize: 38, fontWeight: 800, color, lineHeight: 1, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}
        >
          {score}
        </motion.span>
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          style={{ fontSize: 22, fontWeight: 700, color, lineHeight: 1 }}
        >
          {grade}
        </motion.span>
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 2 }}
        >
          {label}
        </motion.span>
      </div>

      <style>{`
        @keyframes pulseSpin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
