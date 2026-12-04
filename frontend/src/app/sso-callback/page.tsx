import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';

export default function SSOCallback() {
  return (
    <div style={{
      minHeight: '100vh',
      background: '#080810',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 20,
      color: '#f1f5f9',
    }}>
      {/* Animated spinner */}
      <div style={{
        width: 48,
        height: 48,
        borderRadius: '50%',
        border: '3px solid rgba(124,58,237,0.2)',
        borderTop: '3px solid #7c3aed',
        animation: 'spin 0.9s linear infinite',
      }} />
      <p style={{ color: '#6b7280', fontSize: '0.9rem', letterSpacing: '0.05em' }}>
        Completing sign in…
      </p>
      <AuthenticateWithRedirectCallback />
    </div>
  );
}
