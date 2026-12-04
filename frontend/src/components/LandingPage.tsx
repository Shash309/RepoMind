'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, ArrowRight, Zap, Brain, Search, FileCode, LogOut, Home, ChevronDown } from 'lucide-react';
import { useUser, useClerk } from '@clerk/nextjs';
import { useAuthFetch } from '../hooks/useAuthFetch';

const TYPEWRITER_TEXTS = [
  "Ask anything. About any codebase.",
  "Understand any repo. Instantly.",
  "Your AI-powered code navigator.",
];

const FEATURES = [
  { icon: GitBranch, title: "Clone & Index", desc: "Any public GitHub repo cloned and indexed in seconds" },
  { icon: Brain, title: "AI Chat", desc: "Ask questions in plain English, get expert answers" },
  { icon: Search, title: "Semantic Search", desc: "Find relevant code with vector embeddings" },
  { icon: FileCode, title: "Doc Generator", desc: "One-click README and documentation creation" },
];

interface SavedRepo {
  id: string;
  user_id: string;
  repo_url: string;
  repo_name: string;
  last_opened: string;
}

interface LandingPageProps {
  onSubmit: (url: string) => void;
}

// ─── Dropdown Item ────────────────────────────────────────────────────────────
function DropdownItem({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%',
        padding: '8px 12px',
        background: 'none',
        border: 'none',
        borderRadius: 8,
        color: danger ? '#f87171' : '#d1d5db',
        fontSize: '0.85rem',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        textAlign: 'left',
        transition: 'background 0.15s',
      }}
      onMouseOver={e => {
        e.currentTarget.style.background = danger
          ? 'rgba(239,68,68,0.1)'
          : 'rgba(255,255,255,0.05)';
      }}
      onMouseOut={e => {
        e.currentTarget.style.background = 'none';
      }}
    >
      <span style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center' }}>{icon}</span>
      {label}
    </button>
  );
}

// ─── User Menu ────────────────────────────────────────────────────────────────
function UserMenu() {
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (!isSignedIn) return null;

  const displayName =
    user.firstName ||
    user.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
    'User';

  const initial = displayName[0].toUpperCase();

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          background: 'rgba(124,58,237,0.08)',
          border: '1px solid rgba(124,58,237,0.2)',
          borderRadius: 20,
          cursor: 'pointer',
          color: '#f1f5f9',
          fontSize: '0.85rem',
          transition: 'all 0.2s',
        }}
        onMouseOver={e => {
          e.currentTarget.style.background = 'rgba(124,58,237,0.15)';
          e.currentTarget.style.borderColor = 'rgba(124,58,237,0.35)';
        }}
        onMouseOut={e => {
          e.currentTarget.style.background = 'rgba(124,58,237,0.08)';
          e.currentTarget.style.borderColor = 'rgba(124,58,237,0.2)';
        }}
      >
        {/* Avatar */}
        {user.imageUrl ? (
          <img
            src={user.imageUrl}
            alt={displayName}
            style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }}
          />
        ) : (
          <div style={{
            width: 24, height: 24, borderRadius: '50%',
            background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.7rem', fontWeight: 700, color: 'white', flexShrink: 0,
          }}>
            {initial}
          </div>
        )}
        <span style={{ color: '#d1d5db', fontSize: '0.8rem' }}>{displayName}</span>
        <ChevronDown
          style={{
            width: 13, height: 13, color: '#6b7280',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s',
          }}
        />
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: 0,
              background: '#0d0d18',
              border: '1px solid rgba(124,58,237,0.2)',
              borderRadius: 12,
              padding: 8,
              minWidth: 200,
              zIndex: 1000,
              boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            }}
          >
            {/* User info header */}
            <div style={{
              padding: '8px 12px',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              marginBottom: 4,
            }}>
              <div style={{ color: '#f1f5f9', fontSize: '0.85rem', fontWeight: 600 }}>
                {user.fullName || displayName}
              </div>
              <div style={{ color: '#6b7280', fontSize: '0.75rem', marginTop: 2 }}>
                {user.emailAddresses?.[0]?.emailAddress}
              </div>
            </div>

            <DropdownItem
              icon={<Home style={{ width: 14, height: 14 }} />}
              label="Home"
              onClick={() => setOpen(false)}
            />

            <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />

            <DropdownItem
              icon={<LogOut style={{ width: 14, height: 14 }} />}
              label="Sign Out"
              onClick={() => {
                setOpen(false);
                signOut({ redirectUrl: '/sign-in' });
              }}
              danger
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main LandingPage ─────────────────────────────────────────────────────────
export default function LandingPage({ onSubmit }: LandingPageProps) {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const { safeFetch } = useAuthFetch();

  const [url, setUrl] = useState('');
  const [focused, setFocused] = useState(false);
  const [textIndex, setTextIndex] = useState(0);
  const [displayed, setDisplayed] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [savedRepos, setSavedRepos] = useState<SavedRepo[]>([]);
  const [reposLoaded, setReposLoaded] = useState(false);

  // Typewriter effect
  useEffect(() => {
    const target = TYPEWRITER_TEXTS[textIndex];
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (displayed.length < target.length) {
          setDisplayed(target.slice(0, displayed.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        if (displayed.length > 0) {
          setDisplayed(displayed.slice(0, -1));
        } else {
          setIsDeleting(false);
          setTextIndex((i) => (i + 1) % TYPEWRITER_TEXTS.length);
        }
      }
    }, isDeleting ? 40 : 65);
    return () => clearTimeout(timeout);
  }, [displayed, isDeleting, textIndex]);

  // Mouse parallax
  useEffect(() => {
    const handleMouse = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouse);
    return () => window.removeEventListener('mousemove', handleMouse);
  }, []);

  // Load saved repos when signed in
  useEffect(() => {
    if (!isSignedIn) {
      setSavedRepos([]);
      setReposLoaded(false);
      return;
    }
    safeFetch('/api/user/repos')
      .then(data => {
        setSavedRepos(data.repos || []);
        setReposLoaded(true);
      })
      .catch(() => setReposLoaded(true));
  }, [isSignedIn]);

  // The API rejects signed-out requests, so send visitors to sign in first
  const submitRepo = (repoUrl: string) => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push('/sign-in');
      return;
    }
    onSubmit(repoUrl);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    submitRepo(url.trim());
  };

  // Click a recent repo chip: fill URL and immediately submit
  const handleRepoChipClick = (repoUrl: string) => {
    setUrl(repoUrl);
    submitRepo(repoUrl);
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden animated-gradient">
      {/* Grid background */}
      <div className="absolute inset-0 grid-bg opacity-40" />

      {/* Radial glow that follows mouse */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-1000"
        style={{
          background: `radial-gradient(600px at ${mousePos.x}px ${mousePos.y}px, rgba(124,58,237,0.07) 0%, transparent 70%)`,
        }}
      />

      {/* Corner glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-10 blur-3xl"
        style={{ background: 'radial-gradient(circle, #7c3aed 0%, transparent 70%)' }} />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full opacity-10 blur-3xl"
        style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }} />

      {/* Floating particles */}
      {[...Array(25)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full pointer-events-none"
          style={{
            width: Math.random() * 4 + 1,
            height: Math.random() * 4 + 1,
            background: i % 3 === 0 ? 'rgba(124,58,237,0.6)' : i % 3 === 1 ? 'rgba(6,182,212,0.4)' : 'rgba(167,139,250,0.3)',
            left: `${10 + Math.random() * 80}%`,
            top: `${10 + Math.random() * 80}%`,
          }}
          animate={{
            y: [0, -40, 0],
            x: [0, Math.random() * 20 - 10, 0],
            opacity: [0.2, 0.7, 0.2],
          }}
          transition={{
            duration: 4 + Math.random() * 4,
            repeat: Infinity,
            delay: Math.random() * 4,
            ease: 'easeInOut',
          }}
        />
      ))}

      {/* Scanline */}
      <div className="scanline" />

      {/* ── Header nav ──────────────────────────────────────────────────── */}
      <motion.nav
        className="absolute top-0 left-0 right-0 p-6 flex items-center justify-between"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        style={{ zIndex: 10 }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, rgba(124,58,237,0.3), rgba(6,182,212,0.2))',
              border: '1px solid rgba(124,58,237,0.4)',
            }}
          >
            <GitBranch className="w-4 h-4 text-violet-400" />
          </div>
          <span className="font-bold text-white text-lg tracking-tight">RepoMind</span>
        </div>

        {/* Right side: version label or user menu */}
        <div className="flex items-center gap-4">
          {!isSignedIn && (
            <span className="text-xs font-mono text-gray-600 hidden sm:block">v1.0.0 · AI-powered</span>
          )}
          {isLoaded && !isSignedIn && (
            <Link href="/sign-in" className="text-sm font-medium text-violet-400 hover:text-violet-300">
              Sign in
            </Link>
          )}
          <UserMenu />
        </div>
      </motion.nav>

      {/* ── Hero content ────────────────────────────────────────────────── */}
      <div className="relative z-10 text-center px-4 max-w-3xl mx-auto">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono mb-8"
          style={{
            background: 'rgba(124,58,237,0.1)',
            border: '1px solid rgba(124,58,237,0.25)',
            color: '#a78bfa',
          }}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-500" />
          </span>
          Semantic search · Local-first AI · Zero lock-in
        </motion.div>

        {/* Headline with typewriter */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="mb-6"
        >
          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-tight mb-0">
            <span className="text-white">Chat with</span>{' '}
            <span className="gradient-text">any codebase.</span>
          </h1>
          <div className="h-14 flex items-center justify-center mt-3">
            <p className="text-xl text-gray-400 font-medium">
              {displayed}
              <span className="animate-blink text-violet-400 ml-0.5">|</span>
            </p>
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-gray-500 text-sm mb-10 max-w-md mx-auto leading-relaxed"
        >
          Paste any public GitHub URL. RepoMind clones, indexes, and lets you
          have a conversation with the entire codebase using AI.
        </motion.p>

        {/* ── URL Input ─────────────────────────────────────────────────── */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto"
        >
          <div className="relative flex-1">
            <motion.div
              className="absolute inset-0 rounded-xl pointer-events-none"
              animate={{
                boxShadow: focused
                  ? '0 0 0 1px rgba(124,58,237,0.5), 0 0 20px rgba(124,58,237,0.2), 0 0 40px rgba(124,58,237,0.1)'
                  : '0 0 0 1px rgba(255,255,255,0.06)',
              }}
              transition={{ duration: 0.3 }}
            />
            <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
              <GitBranch className="w-4 h-4 text-gray-600" />
            </div>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="https://github.com/user/repository"
              required
              className="w-full pl-11 pr-4 py-4 rounded-xl text-sm bg-space-800/80 text-gray-200 placeholder-gray-600 focus:outline-none font-mono"
              style={{
                background: 'rgba(17,17,24,0.8)',
                border: '1px solid transparent',
              }}
            />
          </div>

          <motion.button
            type="submit"
            className="btn-primary flex items-center gap-2 whitespace-nowrap"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <Zap className="w-4 h-4" />
            Analyze Repo
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </motion.form>

        {/* ── Recent Repos (signed in only) ─────────────────────────────── */}
        <AnimatePresence>
          {isSignedIn && reposLoaded && savedRepos.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ delay: 0.1, duration: 0.4 }}
              style={{
                marginTop: 28,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <p style={{
                color: '#4b5563',
                fontSize: '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                fontWeight: 600,
              }}>
                Recent Repositories
              </p>

              <div style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                justifyContent: 'center',
                maxWidth: 580,
              }}>
                {savedRepos.slice(0, 6).map(repo => (
                  <motion.button
                    key={repo.id}
                    onClick={() => handleRepoChipClick(repo.repo_url)}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    style={{
                      padding: '7px 14px',
                      background: 'rgba(124,58,237,0.08)',
                      border: '1px solid rgba(124,58,237,0.22)',
                      borderRadius: 20,
                      color: '#a78bfa',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontFamily: 'monospace',
                      transition: 'all 0.2s',
                    }}
                    onMouseOver={e => {
                      e.currentTarget.style.background = 'rgba(124,58,237,0.18)';
                      e.currentTarget.style.borderColor = 'rgba(124,58,237,0.45)';
                      e.currentTarget.style.boxShadow = '0 0 12px rgba(124,58,237,0.2)';
                    }}
                    onMouseOut={e => {
                      e.currentTarget.style.background = 'rgba(124,58,237,0.08)';
                      e.currentTarget.style.borderColor = 'rgba(124,58,237,0.22)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <span>⚡</span>
                    {repo.repo_name}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Example repos (try chips) ─────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="mt-4 flex flex-wrap items-center justify-center gap-2"
        >
          <span className="text-xs text-gray-600">Try:</span>
          {['vercel/next.js', 'facebook/react', 'tailwindlabs/tailwindcss'].map(repo => (
            <button
              key={repo}
              onClick={() => setUrl(`https://github.com/${repo}`)}
              className="text-xs font-mono text-gray-500 hover:text-violet-400 transition-colors px-2 py-1 rounded border border-white/5 hover:border-violet-500/30 hover:bg-violet-500/5"
            >
              {repo}
            </button>
          ))}
        </motion.div>
      </div>

      {/* ── Feature cards ────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.0, duration: 0.6 }}
        className="absolute bottom-8 left-0 right-0 px-8"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <motion.div
              key={title}
              className="glass rounded-xl p-4 text-center group cursor-default"
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ border: '1px solid rgba(255,255,255,0.05)' }}
            >
              <div className="w-8 h-8 rounded-lg mx-auto mb-3 flex items-center justify-center"
                style={{ background: 'rgba(124,58,237,0.15)' }}
              >
                <Icon className="w-4 h-4 text-violet-400 group-hover:text-cyan-400 transition-colors" />
              </div>
              <p className="text-xs font-semibold text-white mb-1">{title}</p>
              <p className="text-xs text-gray-600 leading-relaxed hidden sm:block">{desc}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
