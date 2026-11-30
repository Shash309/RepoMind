'use client';

import { useState, useEffect } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, Trash2, ExternalLink, Plus, History, Loader2, LogOut } from 'lucide-react';
import { useAuthFetch } from '../hooks/useAuthFetch';

interface SavedRepo {
  id: string;
  user_id: string;
  repo_url: string;
  repo_name: string;
  last_opened: string;
  created_at: string;
}

interface UserDashboardProps {
  onOpenRepo: (repoUrl: string) => void;
  onAddNewRepo: () => void;
}

export default function UserDashboard({ onOpenRepo, onAddNewRepo }: UserDashboardProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { safeFetch } = useAuthFetch();
  const [savedRepos, setSavedRepos] = useState<SavedRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    loadSavedRepos();
  }, []);

  const loadSavedRepos = async () => {
    try {
      setLoading(true);
      const data = await safeFetch('/api/user/repos');
      setSavedRepos(data.repos || []);
    } catch (err) {
      console.error('Failed to load saved repos:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, repoId: string) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to remove this repository from your account?')) return;
    
    try {
      setDeletingId(repoId);
      await safeFetch(`/api/user/repos/${repoId}`, {
        method: 'DELETE',
      });
      setSavedRepos(prev => prev.filter(r => r.id !== repoId));
    } catch (err) {
      console.error('Failed to delete repo:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden" style={{ background: '#080810', color: '#f1f5f9' }}>
      {/* Grid background */}
      <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />

      {/* Glow effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #7c3aed 0%, transparent 70%)' }} />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }} />

      {/* Header bar */}
      <nav className="relative z-10 w-full p-6 flex items-center justify-between border-b border-white/5" style={{ background: 'rgba(10, 10, 15, 0.5)', backdropFilter: 'blur(8px)' }}>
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
        <button
          onClick={() => signOut()}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 border border-white/10 transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Log Out
        </button>
      </nav>

      {/* Main dashboard content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-6 py-12 flex flex-col gap-10">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-extrabold tracking-tight text-white mb-2"
          >
            Welcome back, {user?.firstName || user?.emailAddresses[0]?.emailAddress.split('@')[0]} 👋
          </motion.h1>
          <p className="text-gray-500 text-sm">
            Select a repository to resume work, or connect a new one.
          </p>
        </div>

        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-violet-300 flex items-center gap-2">
              <History className="w-4 h-4" />
              Your Repositories
            </h2>
            <motion.button
              onClick={onAddNewRepo}
              className="flex items-center gap-1.5 py-2 px-4 rounded-xl text-xs font-semibold text-white transition-all shadow-lg cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
                boxShadow: '0 4px 14px rgba(124, 58, 237, 0.3)',
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Plus className="w-4 h-4" />
              Add Repository
            </motion.button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
              <span className="text-sm text-gray-500 font-mono">Loading repositories...</span>
            </div>
          ) : savedRepos.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-white/10 bg-white/[0.01] p-8"
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 bg-white/5 border border-white/10 text-gray-400">
                <GitBranch className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">No repositories indexed</h3>
              <p className="text-xs text-gray-600 max-w-xs mb-6">
                You haven&apos;t added any repositories yet. Add your first codebase to get started.
              </p>
              <button
                onClick={onAddNewRepo}
                className="py-2 px-4 rounded-xl text-xs font-semibold text-white border border-violet-500/30 hover:border-violet-500/50 bg-violet-500/10 hover:bg-violet-500/25 transition-all cursor-pointer"
              >
                Connect a Repository
              </button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AnimatePresence>
                {savedRepos.map((repo) => (
                  <motion.div
                    key={repo.id}
                    onClick={() => onOpenRepo(repo.repo_url)}
                    className="p-5 rounded-2xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all cursor-pointer flex flex-col gap-4 relative group"
                    style={{
                      border: '1px solid rgba(255,255,255,0.05)',
                      backdropFilter: 'blur(10px)',
                    }}
                    whileHover={{
                      y: -3,
                      borderColor: 'rgba(124, 58, 237, 0.3)',
                      boxShadow: '0 8px 30px rgba(124, 58, 237, 0.08)',
                    }}
                    layout
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 truncate mr-4">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-violet-500/10 border border-violet-500/20 text-violet-400 flex-shrink-0">
                          <GitBranch className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <h3 className="text-sm font-semibold text-white truncate" title={repo.repo_name}>
                            {repo.repo_name}
                          </h3>
                          <span className="text-[10px] font-mono text-gray-600 truncate block" title={repo.repo_url}>
                            {repo.repo_url}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleDelete(e, repo.id)}
                          disabled={deletingId === repo.id}
                          className="p-2 rounded-lg hover:bg-red-500/10 text-gray-500 hover:text-red-400 transition-all cursor-pointer disabled:opacity-50"
                          title="Remove repository"
                        >
                          {deletingId === repo.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <div className="p-2 rounded-lg hover:bg-white/5 text-gray-500 hover:text-violet-400 transition-all">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between text-[10px] text-gray-600 border-t border-white/5 pt-3">
                      <span>Last opened: <strong className="text-gray-400">{formatDate(repo.last_opened)}</strong></span>
                      <span>Added: {formatDate(repo.created_at).split(',')[0]}</span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
