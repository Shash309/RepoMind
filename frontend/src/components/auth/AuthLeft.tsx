'use client';

import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';

// Dynamic import to avoid SSR issues with Three.js
const CodebaseScene = dynamic(() => import('./CodebaseScene'), { ssr: false });

const FEATURES = [
  { icon: '💬', text: 'Chat with any GitHub repository' },
  { icon: '⚡', text: 'AI-powered code modifications' },
  { icon: '🎯', text: 'Blast radius analysis before changes' },
  { icon: '📊', text: 'Live codebase health dashboard' },
];

export default function AuthLeft() {
  return (
    <div style={{
      position: 'relative',
      width: '100%',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #080810 0%, #0d0820 100%)',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* 3D Scene fills the entire left panel */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <CodebaseScene />
      </div>

      {/* Gradient overlays for depth */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at 30% 50%, rgba(124,58,237,0.15) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at 70% 30%, rgba(6,182,212,0.1) 0%, transparent 60%)',
        pointerEvents: 'none',
      }} />

      {/* Subtle grid overlay */}
      <div style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `
          linear-gradient(rgba(124,58,237,0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(124,58,237,0.04) 1px, transparent 1px)
        `,
        backgroundSize: '60px 60px',
        pointerEvents: 'none',
      }} />

      {/* Top left logo */}
      <div style={{ position: 'relative', zIndex: 10, padding: '32px 40px' }}>
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Icon mark */}
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 20px rgba(124,58,237,0.4)',
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="3" fill="white" />
                <circle cx="4" cy="6" r="2" fill="white" opacity="0.6" />
                <circle cx="20" cy="6" r="2" fill="white" opacity="0.6" />
                <circle cx="4" cy="18" r="2" fill="white" opacity="0.6" />
                <circle cx="20" cy="18" r="2" fill="white" opacity="0.6" />
                <line x1="12" y1="12" x2="4" y2="6" stroke="white" strokeWidth="1.5" opacity="0.5" />
                <line x1="12" y1="12" x2="20" y2="6" stroke="white" strokeWidth="1.5" opacity="0.5" />
                <line x1="12" y1="12" x2="4" y2="18" stroke="white" strokeWidth="1.5" opacity="0.5" />
                <line x1="12" y1="12" x2="20" y2="18" stroke="white" strokeWidth="1.5" opacity="0.5" />
              </svg>
            </div>
            <h1 style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color: '#f1f5f9',
              letterSpacing: '-0.02em',
              margin: 0,
            }}>
              Repo<span style={{ color: '#7c3aed' }}>Mind</span>
            </h1>
          </div>
        </motion.div>
      </div>

      {/* Center badge */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 5,
        pointerEvents: 'none',
      }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.3 }}
          style={{
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(124,58,237,0.3)',
            borderRadius: 12,
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: '#06b6d4',
            boxShadow: '0 0 8px #06b6d4',
            animation: 'pulse-glow 2s ease-in-out infinite',
          }} />
          <span style={{
            fontSize: '0.75rem',
            color: '#9ca3af',
            fontFamily: "'JetBrains Mono', monospace",
            letterSpacing: '0.05em',
          }}>
            analyzing codebase...
          </span>
        </motion.div>
      </div>

      {/* Bottom content */}
      <div style={{ position: 'relative', zIndex: 10, marginTop: 'auto', padding: '40px' }}>
        {/* Main headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <h2 style={{
            fontSize: '2.2rem',
            fontWeight: 800,
            color: '#f1f5f9',
            letterSpacing: '-0.03em',
            lineHeight: 1.2,
            marginBottom: '12px',
          }}>
            Understand any codebase.
            <br />
            <span style={{
              background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              In minutes, not days.
            </span>
          </h2>

          <p style={{
            color: '#6b7280',
            fontSize: '0.95rem',
            marginBottom: '28px',
            lineHeight: 1.6,
          }}>
            Paste a GitHub URL. Ask anything. Make changes with AI.
          </p>
        </motion.div>

        {/* Feature list */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          {FEATURES.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.1 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#9ca3af',
                fontSize: '0.875rem',
              }}
            >
              <span style={{
                fontSize: '1rem',
                width: 28,
                height: 28,
                background: 'rgba(124,58,237,0.1)',
                border: '1px solid rgba(124,58,237,0.2)',
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                {f.icon}
              </span>
              {f.text}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
