'use client';

import { useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { User } from '@/app/user/types';
import GoogleSignInButton from './GoogleSignInButton';

const submitButtonClass = 'text-sm px-3 py-2 rounded-md whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const primaryClass = 'bg-white text-black font-medium hover:bg-gray-200';
const secondaryClass = 'border border-white/25 text-gray-100 hover:border-white/50 hover:text-white';
const fieldClass = 'text-sm px-3 py-2 rounded-md bg-black/40 border border-white/10 focus:border-white/30 text-white outline-none placeholder:text-gray-400';

type SignInModalProps = {
  visible: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  initialMode?: 'login' | 'register';
};

const SignInModal = ({ visible, onClose, onSuccess, initialMode = 'login' }: SignInModalProps) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState<'login' | 'register' | 'google' | null>(null);
  const isSubmitting = submitting !== null;

  if (!visible) return null;

  const completeSignIn = (user: User) => {
    onSuccess(user);
    setUsername('');
    setPassword('');
    setEmail('');
    onClose();
  };

  const handleGoogleCredential = async (credential: string) => {
    setError('');
    setSubmitting('google');
    try {
      const response = await fetch('/api/users/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const data = await response.json();
      if (response.ok) completeSignIn(data);
      else setError(data.error || 'Google sign-in failed');
    } catch (err) {
      setError('Google sign-in failed');
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = async (submitMode: 'login' | 'register') => {
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      return;
    }
    if (submitMode === 'register' && !email.trim()) {
      setError('Please enter an email address');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setError('');
    setSubmitting(submitMode);
    try {
      const response = await fetch('/api/users/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, email: email.trim(), mode: submitMode }),
      });
      if (response.ok) {
        completeSignIn(await response.json());
      } else {
        const data = await response.json();
        setError(data.error || 'Sign in failed');
      }
    } catch (err) {
      setError('Sign in failed');
    } finally {
      setSubmitting(null);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSubmit(initialMode);
    if (e.key === 'Escape') onClose();
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[200]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initialMode === 'login' ? 'Sign in' : 'Create account'}
        className="bg-neutral-900 border border-white/10 rounded-lg shadow-2xl p-5 max-w-sm w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-3">
          <GoogleSignInButton mode={initialMode} disabled={isSubmitting} onCredential={handleGoogleCredential} onError={setError} />
          {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <div className="flex-1 border-t border-white/10" />or<div className="flex-1 border-t border-white/10" />
            </div>
          )}
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Username"
            className={fieldClass}
            autoFocus
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Password"
            className={fieldClass}
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Email"
            className={fieldClass}
          />
          {error && <div className="text-red-400 text-sm">{error}</div>}
        </div>
        <div className="flex items-center justify-between gap-2 mt-5">
          <button type="button" onClick={onClose} className="text-sm px-3 py-2 rounded-md text-gray-400 hover:text-white transition-colors">
            Cancel
          </button>
          <div className={`flex gap-2 ${initialMode === 'register' ? 'flex-row-reverse' : ''}`}>
            <button type="button" onClick={() => handleSubmit('register')} disabled={isSubmitting} className={`${submitButtonClass} ${initialMode === 'register' ? primaryClass : secondaryClass}`}>
              {submitting === 'register' ? 'Creating...' : 'Create Account'}
            </button>
            <button type="button" onClick={() => handleSubmit('login')} disabled={isSubmitting} className={`${submitButtonClass} ${initialMode === 'login' ? primaryClass : secondaryClass}`}>
              {submitting === 'login' ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
        <p className="mt-4 text-gray-400 text-xs border-t border-white/10 pt-4">Lost your password? Contact <a href="mailto:raemon777@gmail.com" className="text-blue-400 hover:text-blue-300">raemon777@gmail.com</a> and he'll reset it.</p>
      </div>
    </div>,
    document.body,
  );
};

export default SignInModal;
