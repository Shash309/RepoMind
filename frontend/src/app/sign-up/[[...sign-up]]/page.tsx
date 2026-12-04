'use client';

import dynamic from 'next/dynamic';
import AuthRight from '@/components/auth/AuthRight';

const AuthLeft = dynamic(() => import('@/components/auth/AuthLeft'), { ssr: false });

export default function SignUpPage() {
  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      background: '#080810',
    }}>
      {/* Hide left panel on mobile via CSS class */}
      <div className="auth-left-panel">
        <AuthLeft />
      </div>

      <div className="auth-right-panel">
        <AuthRight defaultMode="signup" />
      </div>
    </div>
  );
}
