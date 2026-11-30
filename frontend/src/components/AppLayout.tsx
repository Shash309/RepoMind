'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, FileText, ChevronLeft, ChevronRight, RefreshCw, Sparkles, BarChart2 } from 'lucide-react';
import { UserButton, useUser } from '@clerk/nextjs';

import FileTree from './FileTree';
import FileViewer from './FileViewer';
import ChatInterface, { ChatInterfaceHandle } from './ChatInterface';
import ReadmeGenerator from './ReadmeGenerator';
import RepoPulse from './RepoPulse';
import { useRepoPulse } from '../hooks/useRepoPulse';
import { FileNode } from '../types';

interface AppLayoutProps {
  fileTree: FileNode[];
  repoUrl: string;
  onReset: () => void;
}

type CenterView = 'viewer' | 'readme' | 'pulse';

const TOPBAR_HEIGHT = 52;

export default function AppLayout({ fileTree, repoUrl, onReset }: AppLayoutProps) {
  const { user } = useUser();
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [centerView, setCenterView] = useState<CenterView>('viewer');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const chatRef = useRef<ChatInterfaceHandle>(null);
  const pulse = useRepoPulse();

  const repoName = repoUrl.split('/').slice(-2).join('/');

  const handlePulseClick = () => {
    setCenterView('pulse');
    if (pulse.status === 'idle') {
      pulse.startAnalysis(repoUrl);
    }
  };

  const handleSendToChat = (message: string) => {
    // Switch away from pulse so the chat is visible, then inject the message
    setCenterView('viewer');
    setTimeout(() => {
      chatRef.current?.sendMessage(message);
    }, 150);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#07070f',
      }}
    >
      {/* ── TOPBAR ─────────────────────────────────────────────────────── */}
      <div
        style={{
          height: TOPBAR_HEIGHT,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          background: 'rgba(10,10,15,0.97)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          backdropFilter: 'blur(20px)',
          zIndex: 20,
        }}
      >
        {/* Brand + repo pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 28, height: 28, borderRadius: 8,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'linear-gradient(135deg, rgba(124,58,237,0.3), rgba(6,182,212,0.2))',
                border: '1px solid rgba(124,58,237,0.4)',
              }}
            >
              <GitBranch style={{ width: 14, height: 14, color: '#a78bfa' }} />
            </div>
            <span style={{ fontWeight: 700, color: '#fff', fontSize: 14, letterSpacing: '-0.02em' }}>
              RepoMind
            </span>
          </div>

          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '3px 10px', borderRadius: 8,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)',
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80' }} />
            <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#9ca3af' }}>{repoName}</span>
          </div>
        </div>

        {/* View tabs */}
        <div
          style={{
            display: 'flex', gap: 4, padding: 4, borderRadius: 12,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          {([
            { key: 'viewer' as CenterView, icon: FileText, label: 'File Viewer' },
            { key: 'readme' as CenterView, icon: Sparkles, label: 'Docs Generator' },
            { key: 'pulse' as CenterView, icon: BarChart2, label: 'Repo Pulse' },
          ]).map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => {
                if (key === 'pulse') { handlePulseClick(); }
                else setCenterView(key);
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 500,
                cursor: 'pointer',
                background: centerView === key ? 'rgba(124,58,237,0.2)' : 'transparent',
                color: centerView === key ? '#a78bfa' : '#6b7280',
                border: centerView === key ? '1px solid rgba(124,58,237,0.35)' : '1px solid transparent',
                transition: 'all 0.15s',
              }}
            >
              <Icon style={{ width: 13, height: 13 }} />
              {label}
              {/* Live indicator dot while pulse is running */}
              {key === 'pulse' && pulse.isAnalyzing && (
                <motion.span
                  animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                  style={{ width: 5, height: 5, borderRadius: '50%', background: '#22c55e', marginLeft: 2 }}
                />
              )}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginRight: 4 }}>
              <span style={{ fontSize: 12, color: '#9ca3af', fontWeight: 500 }}>
                {user.fullName || user.primaryEmailAddress?.emailAddress}
              </span>
              <UserButton />
            </div>
          )}
          <button
            onClick={onReset}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 8, fontSize: 12,
              cursor: 'pointer',
              background: 'transparent',
              color: '#6b7280',
              border: '1px solid rgba(255,255,255,0.07)',
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = '#d1d5db')}
            onMouseLeave={e => (e.currentTarget.style.color = '#6b7280')}
          >
            <RefreshCw style={{ width: 13, height: 13 }} />
            New Repo
          </button>
        </div>
      </div>

      {/* ── PANEL ROW ──────────────────────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'row',
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {/* ── LEFT: File Explorer ───────────────────────────────────────── */}
        {sidebarCollapsed ? (
          <div
            style={{
              width: 36, flexShrink: 0,
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              paddingTop: 12,
              background: '#080810',
              borderRight: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            <button
              onClick={() => setSidebarCollapsed(false)}
              style={{ color: '#4b5563', cursor: 'pointer', padding: 4, transition: 'color 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#a78bfa')}
              onMouseLeave={e => (e.currentTarget.style.color = '#4b5563')}
            >
              <ChevronRight style={{ width: 16, height: 16 }} />
            </button>
          </div>
        ) : (
          <div
            style={{
              width: '22%',
              minWidth: 200,
              maxWidth: 320,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              overflow: 'hidden',
              background: '#080810',
              borderRight: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            {/* Explorer header */}
            <div
              style={{
                flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid rgba(255,255,255,0.04)',
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Explorer
              </span>
              <button
                onClick={() => setSidebarCollapsed(true)}
                style={{ color: '#374151', cursor: 'pointer', transition: 'color 0.15s' }}
                onMouseEnter={e => (e.currentTarget.style.color = '#9ca3af')}
                onMouseLeave={e => (e.currentTarget.style.color = '#374151')}
              >
                <ChevronLeft style={{ width: 15, height: 15 }} />
              </button>
            </div>

            {/* Scrollable file tree */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
              <FileTree
                data={fileTree}
                onSelect={(path) => {
                  setSelectedFile(path);
                  setCenterView('viewer');
                }}
                selectedPath={selectedFile}
              />
            </div>
          </div>
        )}

        {/* ── CENTER: File Viewer / README / Pulse ──────────────────────── */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflow: 'hidden',
            background: '#07070f',
          }}
        >
          <AnimatePresence mode="wait">
            {centerView === 'viewer' ? (
              <motion.div
                key="viewer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <FileViewer filePath={selectedFile} repoUrl={repoUrl} />
              </motion.div>
            ) : centerView === 'readme' ? (
              <motion.div
                key="readme"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <ReadmeGenerator repoUrl={repoUrl} onClose={() => setCenterView('viewer')} />
              </motion.div>
            ) : (
              <motion.div
                key="pulse"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <RepoPulse
                  status={pulse.status === 'idle' ? 'analyzing' : pulse.status}
                  currentStage={pulse.currentStage}
                  steps={pulse.steps}
                  result={pulse.result}
                  error={pulse.error}
                  analyzedAt={pulse.analyzedAt}
                  repoUrl={repoUrl}
                  onReanalyze={() => {
                    pulse.reset();
                    setTimeout(() => pulse.startAnalysis(repoUrl), 50);
                  }}
                  onSendToChat={handleSendToChat}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Divider */}
        <div style={{ width: 1, flexShrink: 0, background: 'rgba(255,255,255,0.04)' }} />

        {/* ── RIGHT: Chat ──────────────────────────────────────────────── */}
        <div
          style={{
            width: '30%',
            minWidth: 300,
            maxWidth: 480,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflow: 'hidden',
            borderLeft: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          <ChatInterface
            ref={chatRef}
            activeFile={selectedFile}
            repoUrl={repoUrl}
            onOpenFile={(path) => { setSelectedFile(path); setCenterView('viewer'); }}
          />
        </div>
      </div>
    </div>
  );
}
