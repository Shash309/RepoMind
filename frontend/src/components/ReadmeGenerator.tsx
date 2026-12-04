'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Sparkles, X } from 'lucide-react';
import { useAuthFetch } from '../hooks/useAuthFetch';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import './github-dark.css';

interface ReadmeGeneratorProps {
  repoUrl: string;
  onClose: () => void;
}

const generationSteps = [
  { label: 'Reading repository structure...', icon: '📁' },
  { label: 'Analyzing code patterns...', icon: '🧠' },
  { label: 'Understanding architecture...', icon: '🏗️' },
  { label: 'Writing documentation...', icon: '✍️' },
  { label: 'Formatting output...', icon: '✨' },
];

export default function ReadmeGenerator({ repoUrl, onClose }: ReadmeGeneratorProps) {
  const { authFetch } = useAuthFetch();
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [currentStep, setCurrentStep] = useState(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  useEffect(() => {
    if (!generating || done) return;
    const interval = setInterval(() => {
      setCurrentStep(prev => {
        if (prev < generationSteps.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 2500);
    return () => clearInterval(interval);
  }, [generating, done]);

  const generate = async () => {
    setContent('');
    setGenerating(true);
    setDone(false);
    setFailed(false);
    setCurrentStep(0);

    try {
      const res = await authFetch('/api/generate-readme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId: repoUrl }),
      });
      if (!res.ok || !res.body) throw new Error('Failed to generate');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let doneReading = false;

      while (!doneReading) {
        const { value, done: readerDone } = await reader.read();
        doneReading = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          setContent(prev => prev + chunk);
        }
      }
      setDone(true);
    } catch {
      setFailed(true);
      setContent('Error generating documentation. Please try again.');
      setDone(true);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    showToast('Documentation copied to clipboard');
  };

  const handleDownload = () => {
    const repoName = repoUrl.split('/').pop()?.replace('.git', '') || 'repository';
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${repoName}-docs.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full" style={{ background: '#07070f' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 flex-shrink-0"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)' }}
          >
            <FileText className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Doc Generator</p>
            <p className="text-xs text-gray-600">AI-powered README creation</p>
          </div>
        </div>
        <button onClick={onClose} className="text-gray-600 hover:text-gray-400 transition-colors p-1">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto p-5">
        {/* Not started */}
        {!content && !generating && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5"
              style={{
                background: 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(6,182,212,0.1))',
                border: '1px solid rgba(124,58,237,0.3)',
                boxShadow: '0 0 30px rgba(124,58,237,0.15)',
              }}
            >
              <Sparkles className="w-7 h-7 text-violet-400" />
            </motion.div>
            <h3 className="text-base font-semibold text-white mb-2">Generate README</h3>
            <p className="text-xs text-gray-600 mb-6 max-w-xs leading-relaxed">
              AI will analyze the indexed codebase and create a comprehensive, professional README file.
            </p>
            <motion.button
              onClick={generate}
              className="btn-primary flex items-center gap-2"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              <Sparkles className="w-4 h-4" />
              Generate Documentation
            </motion.button>
          </div>
        )}

        {/* Generating state / Progress loader */}
        {generating && !done && (
          <div style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            padding: '40px 0', position: 'relative', overflow: 'hidden',
            width: '100%',
          }}>
            {/* Floating particles */}
            {Array.from({ length: 8 }).map((_, i) => (
              <motion.div
                key={i}
                style={{
                  position: 'absolute', bottom: -8,
                  left: `${10 + (i * 12)}%`,
                  width: 4, height: 4, borderRadius: '50%',
                  background: i % 2 === 0 ? '#7c3aed' : '#06b6d4',
                  opacity: 0.3,
                }}
                animate={{ y: [0, -400], opacity: [0.3, 0] }}
                transition={{ duration: 4 + (i % 3), delay: i * 0.4, repeat: Infinity, ease: 'linear' }}
              />
            ))}

            <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 400 }}>
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ textAlign: 'center', marginBottom: 32 }}
              >
                <div style={{
                  display: 'inline-flex', alignItems: 'center',
                  width: 48, height: 48, borderRadius: 12, marginBottom: 12,
                  background: 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(6,182,212,0.1))',
                  border: `1px solid rgba(124,58,237,0.3)`,
                  justifyContent: 'center'
                }}>
                  <span style={{ fontSize: 20 }}>📝</span>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>
                  Generating Codebase Docs
                </h3>
                <p style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                  Creating human-written styled documentation
                </p>
              </motion.div>

              {/* Steps */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                {generationSteps.map((step, i) => {
                  const isDone = i < currentStep;
                  const isActive = i === currentStep;
                  return (
                    <motion.div
                      key={step.label}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 14px', borderRadius: 10,
                        background: isActive
                          ? 'rgba(124,58,237,0.08)'
                          : isDone
                          ? 'rgba(34,197,94,0.05)'
                          : 'rgba(255,255,255,0.02)',
                        border: `1px solid ${
                          isActive ? 'rgba(124,58,237,0.3)'
                          : isDone ? 'rgba(34,197,94,0.2)'
                          : 'rgba(255,255,255,0.04)'
                        }`,
                        transition: 'all 0.3s',
                      }}
                    >
                      {/* Status icon */}
                      <div style={{ width: 16, height: 16, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {isDone ? (
                          <span style={{ fontSize: 12, color: '#22c55e' }}>✓</span>
                        ) : isActive ? (
                          <motion.div
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 1, repeat: Infinity }}
                            style={{ width: 6, height: 6, borderRadius: '50%', background: '#7c3aed' }}
                          />
                        ) : (
                          <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#374151' }} />
                        )}
                      </div>

                      <span style={{ fontSize: 13 }}>{step.icon}</span>
                      <span style={{
                        fontSize: 12.5, flex: 1,
                        color: isDone ? '#22c55e' : isActive ? '#c4b5fd' : '#6b7280',
                        fontWeight: isActive ? 600 : 400,
                      }}>
                        {step.label}
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              {/* Progress bar */}
              {(() => {
                const progressPct = Math.round(((currentStep + 1) / generationSteps.length) * 100);
                return (
                  <>
                    <div style={{
                      height: 5, borderRadius: 3, overflow: 'hidden',
                      background: 'rgba(255,255,255,0.05)',
                    }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                        style={{
                          height: '100%', borderRadius: 3,
                          background: 'linear-gradient(90deg, #7c3aed, #06b6d4)',
                        }}
                      />
                    </div>
                    <p style={{ fontSize: 11, color: '#6b7280', textAlign: 'center', marginTop: 6 }}>{progressPct}%</p>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* Content completed */}
        {done && content && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {/* Toolbar */}
            <div className="flex items-center gap-2 mb-5 p-3 rounded-xl"
              style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)' }}
            >
              <span className={`w-2 h-2 rounded-full ${failed ? 'bg-red-400' : 'bg-green-400'}`} />
              <span className={`text-xs flex-1 ${failed ? 'text-red-400' : 'text-green-400'}`}>
                {failed ? 'Generation failed' : 'Generated successfully'}
              </span>
              <button onClick={generate}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-violet-400 transition-colors px-2 py-1 rounded"
              >
                <Sparkles className="w-3 h-3" />
                Regenerate
              </button>
            </div>

            {/* Rendered content */}
            <div className="docs-content">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  // Style headings
                  h1: ({ children }) => (
                    <h1 style={{
                      fontSize: '1.8rem',
                      fontWeight: 700,
                      color: '#f1f5f9',
                      marginBottom: '8px',
                      letterSpacing: '-0.02em'
                    }}>{children}</h1>
                  ),
                  h2: ({ children }) => (
                    <h2 style={{
                      fontSize: '1.2rem',
                      fontWeight: 600,
                      color: '#f1f5f9',
                      marginTop: '32px',
                      marginBottom: '12px',
                      paddingBottom: '8px',
                      borderBottom: '1px solid rgba(124,58,237,0.2)'
                    }}>{children}</h2>
                  ),
                  h3: ({ children }) => (
                    <h3 style={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      color: '#a78bfa',
                      marginTop: '24px',
                      marginBottom: '8px'
                    }}>{children}</h3>
                  ),
                  // Style blockquotes (used for tagline)
                  blockquote: ({ children }) => (
                    <blockquote style={{
                      borderLeft: '3px solid #7c3aed',
                      paddingLeft: '16px',
                      margin: '16px 0',
                      color: '#94a3b8',
                      fontStyle: 'italic',
                      fontSize: '1.05rem'
                    }}>{children}</blockquote>
                  ),
                  // react-markdown has no `inline` prop: blocks are wrapped in <pre> instead
                  pre: ({ children }) => (
                    <pre style={{
                      background: 'rgba(0,0,0,0.4)',
                      border: '1px solid rgba(124,58,237,0.2)',
                      borderRadius: '8px',
                      padding: '16px',
                      overflow: 'auto',
                      fontSize: '0.875rem',
                      lineHeight: 1.6,
                      marginBottom: '16px'
                    }}>{children}</pre>
                  ),
                  code: ({ children, className }) => {
                    const isBlock = Boolean(className) || String(children).includes('\n');
                    return isBlock ? (
                      <code className={className}>{children}</code>
                    ) : (
                      <code style={{
                        background: 'rgba(124,58,237,0.15)',
                        color: '#a78bfa',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                        fontFamily: 'monospace'
                      }}>{children}</code>
                    );
                  },
                  // Style tables
                  table: ({ children }) => (
                    <div style={{ overflowX: 'auto', margin: '16px 0' }}>
                      <table style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '0.875rem'
                      }}>{children}</table>
                    </div>
                  ),
                  th: ({ children }) => (
                    <th style={{
                      background: 'rgba(124,58,237,0.15)',
                      color: '#a78bfa',
                      padding: '8px 12px',
                      textAlign: 'left',
                      borderBottom: '1px solid rgba(124,58,237,0.2)',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em'
                    }}>{children}</th>
                  ),
                  td: ({ children }) => (
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      color: '#94a3b8',
                      verticalAlign: 'top'
                    }}>{children}</td>
                  ),
                  // Style lists
                  ol: ({ children }) => (
                    <ol style={{ listStyle: 'decimal', paddingLeft: '20px', color: '#94a3b8', lineHeight: 1.8 }}>{children}</ol>
                  ),
                  ul: ({ children }) => (
                    <ul style={{
                      listStyle: 'disc',
                      paddingLeft: '20px',
                      color: '#94a3b8',
                      lineHeight: 1.8
                    }}>{children}</ul>
                  ),
                  li: ({ children }) => (
                    <li style={{ marginBottom: '4px' }}>{children}</li>
                  ),
                  // Style paragraphs
                  p: ({ children }) => (
                    <p style={{
                      color: '#94a3b8',
                      lineHeight: 1.8,
                      marginBottom: '16px',
                      fontSize: '0.95rem'
                    }}>{children}</p>
                  ),
                  // Style strong/bold
                  strong: ({ children }) => (
                    <strong style={{ 
                      color: '#f1f5f9', 
                      fontWeight: 600 
                    }}>{children}</strong>
                  ),
                  // Style links
                  a: ({ children, href }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#7c3aed', textDecoration: 'none' }}
                      onMouseOver={e => e.currentTarget.style.textDecoration = 'underline'}
                      onMouseOut={e => e.currentTarget.style.textDecoration = 'none'}
                    >{children}</a>
                  ),
                }}
              >
                {content}
              </ReactMarkdown>
            </div>

            {/* Action buttons */}
            <div style={{ 
              display: 'flex', 
              gap: 8, 
              marginTop: 16,
              paddingTop: 16,
              borderTop: '1px solid rgba(255,255,255,0.05)'
            }}>
              <button onClick={handleCopy} style={{
                padding: '8px 16px',
                background: 'rgba(124,58,237,0.2)',
                border: '1px solid rgba(124,58,237,0.4)',
                borderRadius: 8,
                color: '#a78bfa',
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}>
                📋 Copy Markdown
              </button>
              
              <button onClick={handleDownload} style={{
                padding: '8px 16px',
                background: 'rgba(6,182,212,0.1)',
                border: '1px solid rgba(6,182,212,0.3)',
                borderRadius: 8,
                color: '#06b6d4',
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}>
                ⬇️ Download .md
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Floating glassmorphic toast notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          background: 'rgba(124, 58, 237, 0.9)',
          border: '1px solid rgba(167, 139, 250, 0.4)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '10px',
          fontSize: '13px',
          fontWeight: 600,
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 0 15px rgba(124, 58, 237, 0.4)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span>✨</span> {toastMessage}
        </div>
      )}
    </div>
  );
}
