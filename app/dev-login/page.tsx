'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter, notFound } from 'next/navigation';

const DevLoginContent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const userId = searchParams.get('userId');
    const requestedRedirect = searchParams.get('redirect') || '/';
    const redirect = /^\/(?![/\\])/.test(requestedRedirect) ? requestedRedirect : '/';

    if (!userId) {
      setStatus('error');
      setMessage('Missing userId query parameter. Usage: /dev-login?userId=xxx&redirect=/users/all');
      return;
    }

    // Set localStorage
    localStorage.setItem('userId', userId);
    setStatus('success');
    setMessage(`Logged in as user ${userId}. Redirecting...`);

    // Redirect after a brief delay
    setTimeout(() => {
      router.push(redirect);
    }, 500);
  }, [searchParams, router]);

  return (
    <div className="p-8 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Dev Login</h1>
      {status === 'loading' && <p className="text-gray-400">Processing...</p>}
      {status === 'success' && <p className="text-green-400">{message}</p>}
      {status === 'error' && <p className="text-red-400">{message}</p>}
    </div>
  );
};

const DevLoginPage = () => {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <Suspense fallback={<div className="p-8 max-w-xl mx-auto"><h1 className="text-2xl font-bold mb-4">Dev Login</h1><p className="text-gray-400">Loading...</p></div>}>
      <DevLoginContent />
    </Suspense>
  );
};

export default DevLoginPage;
