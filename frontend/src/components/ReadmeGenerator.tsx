'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, Copy, Check, Download, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism';

interface ReadmeGeneratorProps {
  repoUrl: string;
  onClose: () => void;
}

export default function ReadmeGenerator({ repoUrl, onClose }: ReadmeGeneratorProps) {
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    setContent('');
    setGenerating(true);
    setDone(false);

    try {
      const res = await fetch('/api/generate-readme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId: repoUrl }),
      });
      if (!res.ok || !res.body) throw new Error('Failed to generate');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let done = false;

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          setContent(prev => prev + chunk);
        }
      }
      setDone(true);
    } catch {
      setContent('Error generating documentation. Please try again.');
      setDone(true);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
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

        {/* Generating state */}
        {generating && !content && (
          <div className="flex flex-col items-center justify-center h-full">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full mb-4"
              style={{ border: '2px solid rgba(124,58,237,0.3)', borderTopColor: '#7c3aed' }}
            />
            <p className="text-sm text-gray-500">Generating documentation...</p>
          </div>
        )}

        {/* Content streaming */}
        {content && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {/* Toolbar */}
            {done && (
              <div className="flex items-center gap-2 mb-5 p-3 rounded-xl"
                style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)' }}
              >
                <span className="w-2 h-2 rounded-full bg-green-400" />
                <span className="text-xs text-green-400 flex-1">Generated successfully</span>
                <button onClick={handleCopy}
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-violet-400 transition-colors px-2 py-1 rounded"
                >
                  {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button onClick={handleDownload}
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-cyan-400 transition-colors px-2 py-1 rounded"
                >
                  <Download className="w-3 h-3" />
                  Download
                </button>
                <button onClick={generate}
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-violet-400 transition-colors px-2 py-1 rounded"
                >
                  <Sparkles className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
            )}

            {/* Rendered content */}
            <div className="prose-dark space-y-1">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ node, ...props }) => <h1 className="text-2xl font-bold text-white mt-6 mb-3 border-b border-white/10 pb-2" {...props} />,
                  h2: ({ node, ...props }) => <h2 className="text-lg font-bold text-violet-300 mt-5 mb-2 border-b border-white/5 pb-2" {...props} />,
                  h3: ({ node, ...props }) => <h3 className="text-base font-semibold text-cyan-300 mt-4 mb-2" {...props} />,
                  p: ({ node, ...props }) => <p className="text-sm text-gray-400 leading-relaxed mb-4" {...props} />,
                  ul: ({ node, ...props }) => <ul className="list-disc pl-5 mb-4 text-sm text-gray-400" {...props} />,
                  ol: ({ node, ...props }) => <ol className="list-decimal pl-5 mb-4 text-sm text-gray-400" {...props} />,
                  li: ({ node, ...props }) => <li className="mb-1" {...props} />,
                  blockquote: ({ node, ...props }) => <blockquote className="border-l-2 border-violet-500/50 pl-4 my-4 text-gray-500 italic text-sm" {...props} />,
                  table: ({ node, ...props }) => <table className="w-full text-sm text-left text-gray-400 border-collapse my-4" {...props} />,
                  thead: ({ node, ...props }) => <thead className="text-xs uppercase bg-white/5 text-gray-300" {...props} />,
                  tbody: ({ node, ...props }) => <tbody className="divide-y divide-white/5" {...props} />,
                  tr: ({ node, ...props }) => <tr className="hover:bg-white/[0.02]" {...props} />,
                  th: ({ node, ...props }) => <th className="px-4 py-3 font-semibold text-white border border-white/10" {...props} />,
                  td: ({ node, ...props }) => <td className="px-4 py-3 border border-white/10" {...props} />,
                  a: ({ node, ...props }) => <a className="text-violet-400 hover:text-violet-300 underline" target="_blank" rel="noopener noreferrer" {...props} />,
                  code: ({ node, inline, className, children, ...props }: any) => {
                    const match = /language-(\w+)/.exec(className || '');
                    return !inline && match ? (
                      <div className="relative my-3 rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="flex items-center justify-between px-4 py-2" style={{ background: 'rgba(10,10,15,0.9)', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <span className="text-xs font-mono text-gray-600">{match[1]}</span>
                        </div>
                        <SyntaxHighlighter
                          language={match[1]}
                          style={oneDark}
                          customStyle={{
                            margin: 0,
                            background: 'rgba(6,6,10,0.95)',
                            fontSize: '0.75rem',
                            padding: '1rem',
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                          wrapLongLines
                          {...props}
                        >
                          {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                      </div>
                    ) : (
                      <code className="px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa' }} {...props}>
                        {children}
                      </code>
                    );
                  }
                }}
              >
                {content}
              </ReactMarkdown>
              {generating && (
                <span className="inline-block w-0.5 h-4 ml-0.5 align-text-bottom animate-blink"
                  style={{ background: '#7c3aed' }}
                />
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
