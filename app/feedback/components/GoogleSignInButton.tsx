'use client';

import { useEffect, useRef } from 'react';

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
    };
  };
};

declare global {
  interface Window { google?: GoogleIdentity }
}

let scriptLoading: Promise<void> | null = null;

const loadGoogleScript = () => {
  if (window.google?.accounts) return Promise.resolve();
  scriptLoading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { scriptLoading = null; reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(script);
  });
  return scriptLoading;
};

type GoogleSignInButtonProps = {
  mode: 'login' | 'register';
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
};

const GoogleSignInButton = ({ mode, onCredential, onError }: GoogleSignInButtonProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        if (cancelled || !container || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => onCredentialRef.current(response.credential),
        });
        container.innerHTML = '';
        window.google.accounts.id.renderButton(container, {
          theme: 'filled_black',
          size: 'large',
          shape: 'rectangular',
          text: mode === 'login' ? 'signin_with' : 'signup_with',
          width: container.offsetWidth,
        });
      })
      .catch((err: Error) => onError(err.message));
    return () => { cancelled = true; };
  }, [mode, onError]);

  if (!GOOGLE_CLIENT_ID) return null;
  return <div ref={containerRef} className="w-full min-h-[40px]" />;
};

export default GoogleSignInButton;
