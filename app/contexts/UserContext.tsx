'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { User } from '@/app/user/types';
import { generateUsername } from '@/lib/usernameGenerator';

type UserContextType = {
  user: User | null;
  userId: string | null;
  userName: string;
  setUserFromAuth: (user: User) => void;
  logout: () => void;
  canVoteAndComment: boolean;
  canEdit: boolean;
  /** Claude runs on the site's key, so it's for accounts with a password, not guests. */
  canUseClaude: boolean;
  isAdmin: boolean;
  loading: boolean;
  togglePerformedProgram: (programId: string) => Promise<void>;
};

const UserContext = createContext<UserContextType>({
  user: null,
  userId: null,
  userName: '',
  setUserFromAuth: () => {},
  logout: () => {},
  canVoteAndComment: false,
  canEdit: false,
  canUseClaude: false,
  isAdmin: false,
  loading: true,
  togglePerformedProgram: async () => {},
});

/** Where browsers kept the user's id before there were session cookies; only guests still need it, once. */
const LEGACY_USER_ID_KEY = 'userId';

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userName, setUserNameState] = useState('');
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const pathname = usePathname();

  // Initial user fetch - runs once on mount
  useEffect(() => {
    const fetchExistingUser = async () => {
      try {
        const response = await fetch('/api/users/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ legacyGuestId: localStorage.getItem(LEGACY_USER_ID_KEY) }),
        });
        if (response.ok) {
          const { user: userData } = await response.json();
          localStorage.removeItem(LEGACY_USER_ID_KEY);
          setUser(userData);
          setUserNameState(userData?.username || '');
          setInitialized(true);
        }
      } catch (error) {
        console.error('Error fetching user:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchExistingUser();
  }, []);

  // Auto-create guest user on feedback pages if no user exists
  useEffect(() => {
    if (!initialized || user || loading) return;
    const isFeedbackPage = pathname?.startsWith('/feedback') || /^\/programs\/[^/]+\/feedback/.test(pathname ?? '');
    if (!isFeedbackPage) return;

    const createGuestUser = async () => {
      try {
        const existingUsername = localStorage.getItem('userName');
        let usernameToUse = existingUsername || generateUsername();
        let response = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: usernameToUse }),
        });
        if (response.status === 409) {
          usernameToUse = generateUsername();
          response = await fetch('/api/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameToUse }),
          });
        }
        if (response.ok) {
          const newUser = await response.json();
          setUser(newUser);
          setUserNameState(newUser.username || '');
          if (newUser.username) {
            localStorage.setItem('userName', newUser.username);
          }
        }
      } catch (error) {
        console.error('Error creating guest user:', error);
      }
    };
    createGuestUser();
  }, [initialized, user, loading, pathname]);

  const canVoteAndComment = !!user;
  const canEdit = !!user?.id
  const canUseClaude = !!user?.id && user.has_password !== false;
  const isAdmin = user?.is_admin ?? false;

  const setUserFromAuth = (newUser: User) => {
    setUser(newUser);
    setUserNameState(newUser.username || '');
    if (newUser.username) {
      localStorage.setItem('userName', newUser.username);
    }
  };

  const logout = async () => {
    const response = await fetch('/api/users/session', { method: 'DELETE' });
    if (!response.ok) return;
    localStorage.removeItem('userName');
    setUser(null);
    setUserNameState('');
    window.location.reload();
  };

  const togglePerformedProgram = async (programId: string) => {
    if (!user) return;
    
    const currentIds = user.performed_program_ids || [];
    const newIds = currentIds.includes(programId)
      ? currentIds.filter(id => id !== programId)
      : [...currentIds, programId];
    
    try {
      const response = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ performedProgramIds: newIds }),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        setUser(updatedUser);
      }
    } catch (error) {
      console.error('Error updating performed programs:', error);
    }
  };

  return (
    <UserContext.Provider value={{ user, userId: user?.id || null, userName, setUserFromAuth, logout, canVoteAndComment, canEdit, canUseClaude, isAdmin, loading, togglePerformedProgram }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  return useContext(UserContext);
};
