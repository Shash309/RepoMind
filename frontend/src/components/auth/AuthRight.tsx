'use client';

import { useState } from 'react';
import { useSignIn, useSignUp } from '@clerk/nextjs';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';

type AuthMode = 'signin' | 'signup';

export default function AuthRight({ defaultMode = 'signin' as AuthMode }) {
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');

  // Clerk v7 new signals-based API
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const router = useRouter();

  // ── OAuth / SSO ──────────────────────────────────────────────
  const handleOAuth = async (provider: 'oauth_google' | 'oauth_github') => {
    try {
      setLoading(true);
      setError('');
      const ssoParams = {
        strategy: provider,
        redirectUrl: `${window.location.origin}/sso-callback`,
        redirectCallbackUrl: `${window.location.origin}/`,
      };

      if (mode === 'signin') {
        await signIn?.sso(ssoParams);
      } else {
        await signUp?.sso(ssoParams);
      }
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'OAuth failed');
      setLoading(false);
    }
  };

  // ── Email sign in ────────────────────────────────────────────
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;

    try {
      setLoading(true);
      setError('');

      // Clerk v7: signIn.password()
      const { error: pwError } = await signIn.password({
        identifier: email,
        password,
      });

      if (pwError) {
        setError(pwError.message || 'Sign in failed');
        setLoading(false);
        return;
      }

      if (signIn.status === 'complete') {
        await signIn.finalize();
        router.push('/');
      }
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'Sign in failed');
      setLoading(false);
    }
  };

  // ── Email sign up ────────────────────────────────────────────
  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;

    try {
      setLoading(true);
      setError('');

      const nameParts = name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || undefined;

      // Clerk v7: signUp.password()
      const { error: createError } = await signUp.password({
        emailAddress: email,
        password,
        firstName,
        ...(lastName ? { lastName } : {}),
      });

      if (createError) {
        setError(createError.message || 'Sign up failed');
        setLoading(false);
        return;
      }

      // Send email verification code
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) {
        setError(sendError.message || 'Failed to send verification code');
        setLoading(false);
        return;
      }

      setPendingVerification(true);
      setLoading(false);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'Sign up failed');
      setLoading(false);
    }
  };

  // ── Email verification ───────────────────────────────────────
  const handleVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;

    try {
      setLoading(true);
      setError('');

      const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code });

      if (verifyError) {
        setError(verifyError.message || 'Verification failed');
        setLoading(false);
        return;
      }

      if (signUp.status === 'complete') {
        await signUp.finalize();
        router.push('/');
      }
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'Verification failed');
      setLoading(false);
    }
  };

  return (
    <div style={{
      width: '100%',
      minHeight: '100vh',
      background: '#0a0a14',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 48px',
      borderLeft: '1px solid rgba(255,255,255,0.05)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Subtle background glow */}
      <div style={{
        position: 'absolute',
        top: '20%',
        right: '-20%',
        width: 300,
        height: 300,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(124,58,237,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        bottom: '10%',
        left: '-10%',
        width: 200,
        height: 200,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(6,182,212,0.05) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        style={{ width: '100%', maxWidth: '360px', position: 'relative', zIndex: 1 }}
      >
        {/* RepoMind logo mark */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          style={{ textAlign: 'center', marginBottom: 36 }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 24px rgba(124,58,237,0.5)',
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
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
            <span style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color: '#f1f5f9',
              letterSpacing: '-0.02em',
            }}>
              Repo<span style={{ color: '#7c3aed' }}>Mind</span>
            </span>
          </div>
        </motion.div>

        {/* Header */}
        <div style={{ marginBottom: '28px', textAlign: 'center' }}>
          <h2 style={{
            fontSize: '1.6rem',
            fontWeight: 700,
            color: '#f1f5f9',
            letterSpacing: '-0.02em',
            marginBottom: '8px',
          }}>
            {pendingVerification
              ? 'Check your email'
              : mode === 'signin'
              ? 'Welcome back'
              : 'Create your account'}
          </h2>
          <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>
            {pendingVerification
              ? `We sent a code to ${email}`
              : mode === 'signin'
              ? 'Sign in to access your repositories'
              : 'Start chatting with codebases today'}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {pendingVerification ? (
            /* Email verification screen */
            <motion.form
              key="verify"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleVerification}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <InputField
                label="Verification Code"
                type="text"
                placeholder="Enter 6-digit code"
                value={code}
                onChange={setCode}
                extraStyle={{ letterSpacing: '0.3em', fontSize: '1.2rem', textAlign: 'center' }}
                maxLength={6}
              />

              {error && <ErrorMessage message={error} />}

              <SubmitButton loading={loading}>Verify Email</SubmitButton>
            </motion.form>
          ) : (
            <motion.div
              key={mode}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              {/* OAuth buttons */}
              <OAuthButton
                onClick={() => handleOAuth('oauth_github')}
                icon="github"
                label={`${mode === 'signin' ? 'Continue' : 'Sign up'} with GitHub`}
                loading={loading}
              />
              <OAuthButton
                onClick={() => handleOAuth('oauth_google')}
                icon="google"
                label={`${mode === 'signin' ? 'Continue' : 'Sign up'} with Google`}
                loading={loading}
              />

              {/* Divider */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                margin: '4px 0',
              }}>
                <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
                <span style={{ color: '#4b5563', fontSize: '0.8rem' }}>or continue with email</span>
                <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
              </div>

              {/* Email form */}
              <form
                onSubmit={mode === 'signin' ? handleEmailSignIn : handleEmailSignUp}
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                {mode === 'signup' && (
                  <InputField
                    label="Full Name"
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={setName}
                  />
                )}

                <InputField
                  label="Email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={setEmail}
                />

                <InputField
                  label="Password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={setPassword}
                />

                {error && <ErrorMessage message={error} />}

                <SubmitButton loading={loading}>
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </SubmitButton>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Switch mode */}
        {!pendingVerification && (
          <p style={{
            textAlign: 'center',
            marginTop: '24px',
            color: '#6b7280',
            fontSize: '0.875rem',
          }}>
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              id={`auth-switch-${mode === 'signin' ? 'signup' : 'signin'}`}
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError('');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#7c3aed',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                padding: 0,
                textDecoration: 'underline',
                textUnderlineOffset: 3,
              }}
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        )}

        {/* Terms */}
        <p style={{
          textAlign: 'center',
          marginTop: '16px',
          color: '#374151',
          fontSize: '0.75rem',
          lineHeight: 1.5,
        }}>
          By continuing, you agree to RepoMind&apos;s{' '}
          <span style={{ color: '#4b5563' }}>Terms of Service</span> and{' '}
          <span style={{ color: '#4b5563' }}>Privacy Policy</span>.
        </p>
      </motion.div>
    </div>
  );
}

/* ─── Sub-components ─────────────────────────────────────── */

const InputField = ({
  label,
  type,
  placeholder,
  value,
  onChange,
  extraStyle = {},
  maxLength,
}: {
  label: string;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  extraStyle?: React.CSSProperties;
  maxLength?: number;
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <div>
      <label style={{
        display: 'block',
        fontSize: '0.78rem',
        color: '#6b7280',
        marginBottom: '6px',
        textTransform: 'uppercase',
        letterSpacing: '0.07em',
        fontWeight: 600,
      }}>
        {label}
      </label>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%',
          padding: '12px 16px',
          background: focused ? 'rgba(124,58,237,0.08)' : 'rgba(255,255,255,0.04)',
          border: focused
            ? '1px solid rgba(124,58,237,0.5)'
            : '1px solid rgba(255,255,255,0.08)',
          borderRadius: '10px',
          color: '#f1f5f9',
          fontSize: '0.9rem',
          outline: 'none',
          transition: 'all 0.2s',
          boxSizing: 'border-box',
          boxShadow: focused ? '0 0 0 3px rgba(124,58,237,0.1)' : 'none',
          ...extraStyle,
        }}
      />
    </div>
  );
};

const OAuthButton = ({
  onClick,
  icon,
  label,
  loading,
}: {
  onClick: () => void;
  icon: 'github' | 'google';
  label: string;
  loading: boolean;
}) => (
  <motion.button
    id={`auth-oauth-${icon}`}
    onClick={onClick}
    disabled={loading}
    whileHover={{ scale: 1.01 }}
    whileTap={{ scale: 0.99 }}
    style={{
      width: '100%',
      padding: '12px 16px',
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '10px',
      color: '#f1f5f9',
      fontSize: '0.9rem',
      cursor: loading ? 'not-allowed' : 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      transition: 'all 0.2s',
      fontWeight: 500,
    }}
    onMouseOver={e => {
      if (!loading) {
        (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.08)';
        (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.2)';
      }
    }}
    onMouseOut={e => {
      (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)';
      (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.1)';
    }}
  >
    {icon === 'github' ? (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="#f1f5f9">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
      </svg>
    ) : (
      <svg width="18" height="18" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
    )}
    {label}
  </motion.button>
);

const SubmitButton = ({
  children,
  loading,
}: {
  children: React.ReactNode;
  loading: boolean;
}) => (
  <motion.button
    id="auth-submit-btn"
    type="submit"
    disabled={loading}
    whileHover={{ scale: loading ? 1 : 1.01 }}
    whileTap={{ scale: loading ? 1 : 0.99 }}
    style={{
      width: '100%',
      padding: '13px 16px',
      background: loading
        ? 'rgba(124,58,237,0.4)'
        : 'linear-gradient(135deg, #7c3aed, #6d28d9)',
      border: 'none',
      borderRadius: '10px',
      color: '#f1f5f9',
      fontSize: '0.9rem',
      fontWeight: 600,
      cursor: loading ? 'not-allowed' : 'pointer',
      transition: 'all 0.2s',
      boxShadow: loading ? 'none' : '0 0 20px rgba(124,58,237,0.3)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    }}
  >
    {loading ? (
      <>
        <LoadingSpinner />
        Processing...
      </>
    ) : (
      children
    )}
  </motion.button>
);

const ErrorMessage = ({ message }: { message: string }) => (
  <motion.div
    initial={{ opacity: 0, y: -4 }}
    animate={{ opacity: 1, y: 0 }}
    style={{
      padding: '10px 14px',
      background: 'rgba(239,68,68,0.1)',
      border: '1px solid rgba(239,68,68,0.2)',
      borderRadius: '8px',
      color: '#f87171',
      fontSize: '0.85rem',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
    }}
  >
    ⚠️ {message}
  </motion.div>
);

const LoadingSpinner = () => (
  <div style={{
    width: 16,
    height: 16,
    border: '2px solid rgba(255,255,255,0.3)',
    borderTop: '2px solid white',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
    flexShrink: 0,
  }} />
);
