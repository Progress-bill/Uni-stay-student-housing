import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';

// Per-tab storage keeps Admin and Agent tabs in the SAME browser 100% isolated from each other
const TAB_KEYS = {
  USER: 'unistay_tab_user',
  TOKEN: 'unistay_tab_token',
  EXPIRES_AT: 'unistay_tab_expires_at'
};

// Persistent fallback keys used ONLY when opening a brand-new tab / PWA launch
const FALLBACK_KEYS = {
  USER: 'unistay_user',
  TOKEN: 'unistay_token',
  EXPIRES_AT: 'unistay_session_expires_at'
};

// Cross-tab signal key: strictly scoped by userId so logging into an Agent account
// ONLY closes duplicate tabs using that SAME account — NEVER the Main Admin or other agents
const ACCOUNT_SIGNAL_KEY = 'unistay_account_session_signal';
const TAB_INSTANCE_ID = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const DEFAULT_ADMIN_SESSION_MS = 30 * 60 * 1000; // 30 minutes
const DEFAULT_AGENT_SESSION_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_ADMIN_TAB = 'applications';

export const AuthSessionContext = createContext(null);

function clearTabSessionKeys() {
  try {
    sessionStorage.removeItem(TAB_KEYS.USER);
    sessionStorage.removeItem(TAB_KEYS.TOKEN);
    sessionStorage.removeItem(TAB_KEYS.EXPIRES_AT);
  } catch {
    // ignore storage access errors
  }
}

function clearFallbackIfMatchingUser(userId) {
  try {
    const raw = localStorage.getItem(FALLBACK_KEYS.USER);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!userId || parsed?.id === userId) {
      localStorage.removeItem(FALLBACK_KEYS.USER);
      localStorage.removeItem(FALLBACK_KEYS.TOKEN);
      localStorage.removeItem(FALLBACK_KEYS.EXPIRES_AT);
    }
  } catch {
    // ignore
  }
}

function saveTabSession(user, token, expiresAt) {
  try {
    sessionStorage.setItem(TAB_KEYS.USER, JSON.stringify(user));
    if (token) {
      sessionStorage.setItem(TAB_KEYS.TOKEN, token);
    } else {
      sessionStorage.removeItem(TAB_KEYS.TOKEN);
    }
    if (expiresAt) {
      sessionStorage.setItem(TAB_KEYS.EXPIRES_AT, String(expiresAt));
    }
  } catch {
    // ignore
  }
}

function saveFallbackSession(user, token, expiresAt) {
  try {
    localStorage.setItem(FALLBACK_KEYS.USER, JSON.stringify(user));
    if (token) {
      localStorage.setItem(FALLBACK_KEYS.TOKEN, token);
    }
    if (expiresAt) {
      localStorage.setItem(FALLBACK_KEYS.EXPIRES_AT, String(expiresAt));
    }
  } catch {
    // ignore
  }
}

function broadcastAccountSignal({ userId, token, action }) {
  if (!userId) return;
  try {
    localStorage.setItem(
      ACCOUNT_SIGNAL_KEY,
      JSON.stringify({
        userId,
        token: token || '',
        action,
        sourceTabId: TAB_INSTANCE_ID,
        ts: Date.now()
      })
    );
  } catch {
    // ignore
  }
}

function parseSessionFromStorage(storage, keys) {
  try {
    const savedUserRaw = storage.getItem(keys.USER);
    const savedToken = storage.getItem(keys.TOKEN) || '';
    const savedExpiresRaw = storage.getItem(keys.EXPIRES_AT);

    if (!savedUserRaw) return null;
    const parsedUser = JSON.parse(savedUserRaw);
    if (!parsedUser || !parsedUser.role) return null;

    let parsedExpiresAt = savedExpiresRaw ? Number(savedExpiresRaw) : null;
    if (!parsedExpiresAt || !Number.isFinite(parsedExpiresAt)) {
      const ttl = parsedUser.role === 'admin' ? DEFAULT_ADMIN_SESSION_MS : DEFAULT_AGENT_SESSION_MS;
      parsedExpiresAt = Date.now() + ttl;
    }

    if (Date.now() >= parsedExpiresAt) {
      return { expired: true, userId: parsedUser.id };
    }

    return {
      user: parsedUser,
      token: savedToken,
      expiresAt: parsedExpiresAt
    };
  } catch {
    return null;
  }
}

function readInitialSession() {
  // 1. Prefer this tab's own isolated sessionStorage (survives reloads without colliding with other accounts)
  const tabSession = parseSessionFromStorage(sessionStorage, TAB_KEYS);
  if (tabSession) {
    if (tabSession.expired) {
      clearTabSessionKeys();
      clearFallbackIfMatchingUser(tabSession.userId);
      return { user: null, token: '', expiresAt: null };
    }
    return tabSession;
  }

  // 2. Fresh tab / PWA reopen: hydrate once from persistent fallback into this tab's sessionStorage
  const fallbackSession = parseSessionFromStorage(localStorage, FALLBACK_KEYS);
  if (fallbackSession) {
    if (fallbackSession.expired) {
      clearFallbackIfMatchingUser(fallbackSession.userId);
      return { user: null, token: '', expiresAt: null };
    }
    saveTabSession(fallbackSession.user, fallbackSession.token, fallbackSession.expiresAt);
    return fallbackSession;
  }

  return { user: null, token: '', expiresAt: null };
}

export function AuthProvider({ children }) {
  const initialSessionRef = useRef(null);
  if (initialSessionRef.current === null) {
    initialSessionRef.current = readInitialSession();
  }

  const [user, setUser] = useState(initialSessionRef.current.user);
  const [token, setToken] = useState(initialSessionRef.current.token);
  const [expiresAt, setExpiresAt] = useState(initialSessionRef.current.expiresAt);

  // Centralized Sign In Overlay, Admin Control Center, & Agent Dashboard state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [adminPanelOpenState, setAdminPanelOpenState] = useState(false);
  const [adminActiveTab, setAdminActiveTabState] = useState(DEFAULT_ADMIN_TAB);
  const [agentDashboardOpenState, setAgentDashboardOpenState] = useState(false);
  const [sessionResetNonce, setSessionResetNonce] = useState(0);

  // Notices
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(null);
  const [revocationNotice, setRevocationNotice] = useState(null);

  // Refs for idempotent expiry, per-tab fetch auth, & timer lifecycle
  const activeSessionRef = useRef({
    user: initialSessionRef.current.user,
    token: initialSessionRef.current.token,
    expiresAt: initialSessionRef.current.expiresAt
  });
  const isExpiringRef = useRef(false);
  const isRevokingRef = useRef(false);
  const expiryIntervalRef = useRef(null);

  useEffect(() => {
    activeSessionRef.current = { user, token, expiresAt };
  }, [user, token, expiresAt]);

  const clearExpiryTimer = useCallback(() => {
    if (expiryIntervalRef.current) {
      clearInterval(expiryIntervalRef.current);
      expiryIntervalRef.current = null;
    }
  }, []);

  const resetAllPrivilegedUi = useCallback(() => {
    setAdminPanelOpenState(false);
    setAdminActiveTabState(DEFAULT_ADMIN_TAB);
    setAgentDashboardOpenState(false);
    setSessionResetNonce((n) => n + 1);
  }, []);

  // Single idempotent session expiry handler (only affects THIS tab's session)
  const expireSession = useCallback((reason = 'SESSION_EXPIRED', customMessage) => {
    if (isExpiringRef.current) return;

    const current = activeSessionRef.current;
    const hasActiveSession = Boolean(current.user || current.token || current.expiresAt);
    if (!hasActiveSession) return;

    isExpiringRef.current = true;
    const expiredUserId = current.user?.id;

    clearExpiryTimer();
    clearTabSessionKeys();
    clearFallbackIfMatchingUser(expiredUserId);

    activeSessionRef.current = { user: null, token: '', expiresAt: null };
    setUser(null);
    setToken('');
    setExpiresAt(null);

    resetAllPrivilegedUi();

    setRevocationNotice(null);
    setSessionExpiredNotice({
      reason,
      message: customMessage || 'Your session expired. Sign in again to continue.',
      expiredAt: Date.now()
    });
    setIsAuthModalOpen(true);

    setTimeout(() => {
      isExpiringRef.current = false;
    }, 100);
  }, [clearExpiryTimer, resetAllPrivilegedUi]);

  // Auto-logout and show revocation notice ONLY for the affected account
  const handleSessionRevoked = useCallback((notice) => {
    if (isRevokingRef.current) return;
    isRevokingRef.current = true;

    const revokedUserId = activeSessionRef.current.user?.id;

    clearExpiryTimer();
    clearTabSessionKeys();
    clearFallbackIfMatchingUser(revokedUserId);

    activeSessionRef.current = { user: null, token: '', expiresAt: null };
    setUser(null);
    setToken('');
    setExpiresAt(null);
    resetAllPrivilegedUi();
    setSessionExpiredNotice(null);
    setIsAuthModalOpen(false);

    setRevocationNotice({
      code: notice.code || 'SESSION_REVOKED',
      message: notice.message || 'Your session has been closed because this account was signed in elsewhere or updated.',
      reason: notice.reason,
      suspendedUntil: notice.suspendedUntil,
      timestamp: Date.now()
    });

    setTimeout(() => {
      isRevokingRef.current = false;
    }, 2000);
  }, [clearExpiryTimer, resetAllPrivilegedUi]);

  const clearRevocationNotice = useCallback(() => {
    setRevocationNotice(null);
  }, []);

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(null);
  }, []);

  // Single authoritative expiry watcher + SAME-ACCOUNT-ONLY cross-tab sync
  useEffect(() => {
    clearExpiryTimer();
    if (!user || !expiresAt) return;

    const evaluateExpiry = () => {
      if (Date.now() >= expiresAt) {
        expireSession('SESSION_EXPIRED');
        return false;
      }
      return true;
    };

    if (!evaluateExpiry()) return;

    expiryIntervalRef.current = setInterval(evaluateExpiry, 1000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      evaluateExpiry();
    };

    // Only react to cross-tab login/credential updates for the EXACT SAME userId!
    // Signing into an Agent account in another tab will NEVER affect an open Main Admin tab (or another Agent's tab).
    const handleStorageSync = (e) => {
      if (e.key !== ACCOUNT_SIGNAL_KEY || !e.newValue) return;
      try {
        const signal = JSON.parse(e.newValue);
        if (!signal || signal.sourceTabId === TAB_INSTANCE_ID) return;

        const current = activeSessionRef.current;
        if (!current.user || signal.userId !== current.user.id) {
          return; // Different account (e.g. Agent logged in while this tab is Admin) -> completely ignore!
        }

        if (signal.action === 'login' && signal.token && signal.token !== current.token) {
          handleSessionRevoked({
            code: 'SESSION_REVOKED',
            message: 'This account was signed in on another tab or device, so this older session was closed.'
          });
        } else if (signal.action === 'credentials_updated' && signal.token && signal.token !== current.token) {
          handleSessionRevoked({
            code: 'SESSION_REVOKED',
            message: 'Credentials for this account were updated in another tab. Please sign in again with your new details.'
          });
        }
      } catch {
        // ignore malformed signal
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);

    return () => {
      clearExpiryTimer();
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [user, expiresAt, clearExpiryTimer, expireSession, handleSessionRevoked]);

  // Global fetch interceptor:
  // Always attaches THIS TAB's isolated token (`activeSessionRef.current.token`), never another tab's localStorage token!
  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      let [resource, config] = args;
      const isApiCall = typeof resource === 'string' && resource.startsWith('/api');
      const isLoginRequest = typeof resource === 'string' && resource.startsWith('/api/auth/login');
      const currentToken = activeSessionRef.current.token;

      if (isApiCall && currentToken) {
        config = config || {};
        const headers = new Headers(config.headers || {});
        if (!headers.has('Authorization') && !headers.has('authorization')) {
          headers.set('Authorization', `Bearer ${currentToken}`);
        }
        config.headers = headers;
      }

      const response = await originalFetch(resource, config);

      if (isApiCall && !isLoginRequest && (response.status === 401 || response.status === 403)) {
        // Only process if the token sent still belongs to this tab's active session
        if (!currentToken || activeSessionRef.current.token !== currentToken) {
          return response;
        }
        try {
          const clone = response.clone();
          const data = await clone.json();
          if (data && (data.code === 'ACCOUNT_SUSPENDED' || data.code === 'ACCOUNT_REMOVED' || data.code === 'SESSION_REVOKED')) {
            handleSessionRevoked(data);
          } else if (response.status === 401 && activeSessionRef.current.user && (data?.code === 'SESSION_EXPIRED' || data?.code === 'UNAUTHORIZED')) {
            expireSession(data?.code || 'SESSION_EXPIRED', data?.message);
          }
        } catch {
          if (response.status === 401 && activeSessionRef.current.user) {
            expireSession('SESSION_EXPIRED');
          }
        }
      }

      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, [handleSessionRevoked, expireSession]);

  // Real-time Session Heartbeat (verifies THIS tab's specific account token against backend)
  useEffect(() => {
    if (!user) return;

    const checkLiveSession = async () => {
      if (document.visibilityState === 'hidden') return;
      const current = activeSessionRef.current;
      if (!current.user || !current.token) return;
      if (current.expiresAt && Date.now() >= current.expiresAt) {
        expireSession('SESSION_EXPIRED');
        return;
      }

      try {
        const res = await fetch('/api/auth/verify-session', {
          headers: { Authorization: `Bearer ${current.token}` }
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (data.code === 'ACCOUNT_SUSPENDED' || data.code === 'ACCOUNT_REMOVED' || data.code === 'SESSION_REVOKED') {
            handleSessionRevoked(data);
          } else if (res.status === 401 || data.code === 'SESSION_EXPIRED') {
            expireSession('SESSION_EXPIRED', data.message);
          }
        } else if (data.expiresAt && Number.isFinite(Number(data.expiresAt))) {
          const serverExp = Number(data.expiresAt);
          if (Date.now() >= serverExp) {
            expireSession('SESSION_EXPIRED');
          }
        }
      } catch (err) {
        console.warn('Live session verification failed:', err);
      }
    };

    const interval = setInterval(checkLiveSession, 12000);
    return () => clearInterval(interval);
  }, [user, handleSessionRevoked, expireSession]);

  const login = useCallback(async (phone, password) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password })
      });

      const data = await res.json();
      if (data.success && data.user) {
        const fallbackTtl = data.user.role === 'admin' ? DEFAULT_ADMIN_SESSION_MS : DEFAULT_AGENT_SESSION_MS;
        const nextExpiresAt =
          data.expiresAt && Number.isFinite(Number(data.expiresAt))
            ? Number(data.expiresAt)
            : Date.now() + fallbackTtl;
        const nextToken = data.token || '';

        activeSessionRef.current = {
          user: data.user,
          token: nextToken,
          expiresAt: nextExpiresAt
        };

        setUser(data.user);
        setToken(nextToken);
        setExpiresAt(nextExpiresAt);
        setRevocationNotice(null);
        setSessionExpiredNotice(null);

        // Save in this tab's isolated sessionStorage + fallback for fresh tab launches
        saveTabSession(data.user, nextToken, nextExpiresAt);
        saveFallbackSession(data.user, nextToken, nextExpiresAt);

        // Notify ONLY other tabs using this exact same userId so duplicate sessions of this account close cleanly
        broadcastAccountSignal({
          userId: data.user.id,
          token: nextToken,
          action: 'login'
        });

        return { success: true, user: data.user, token: nextToken, expiresAt: nextExpiresAt };
      } else {
        return {
          success: false,
          message: data.message || 'Login failed',
          code: data.code,
          status: data.status || (res.status === 403 ? 'pending_approval' : 'error'),
          suspendedUntil: data.suspendedUntil,
          reason: data.reason
        };
      }
    } catch (err) {
      console.error('Login error:', err);
      return { success: false, message: 'Could not connect to authentication server' };
    }
  }, []);

  const logout = useCallback(() => {
    const outgoingUserId = activeSessionRef.current.user?.id;
    clearExpiryTimer();
    clearTabSessionKeys();
    clearFallbackIfMatchingUser(outgoingUserId);
    activeSessionRef.current = { user: null, token: '', expiresAt: null };
    setUser(null);
    setToken('');
    setExpiresAt(null);
    setSessionExpiredNotice(null);
    resetAllPrivilegedUi();
  }, [clearExpiryTimer, resetAllPrivilegedUi]);

  // Atomically sync active tab session after admin/agent updates phone number or password
  const updateSessionCredentials = useCallback(({ user: nextUser, token: nextToken, expiresAt: nextExpiresAt }) => {
    if (!nextUser) return;
    const resolvedToken = nextToken ?? activeSessionRef.current.token;
    const resolvedExpiresAt =
      nextExpiresAt && Number.isFinite(Number(nextExpiresAt))
        ? Number(nextExpiresAt)
        : activeSessionRef.current.expiresAt;

    activeSessionRef.current = {
      user: nextUser,
      token: resolvedToken,
      expiresAt: resolvedExpiresAt
    };

    setUser(nextUser);
    setToken(resolvedToken);
    if (resolvedExpiresAt) {
      setExpiresAt(resolvedExpiresAt);
    }

    saveTabSession(nextUser, resolvedToken, resolvedExpiresAt);
    saveFallbackSession(nextUser, resolvedToken, resolvedExpiresAt);
    broadcastAccountSignal({
      userId: nextUser.id,
      token: resolvedToken,
      action: 'credentials_updated'
    });
  }, []);

  // Derived canonical role & authentication flags
  const isSessionActive = Boolean(user && (!expiresAt || Date.now() < expiresAt));
  const role = isSessionActive ? user.role : 'guest';
  const isAdmin = role === 'admin';
  const isAgent = role === 'agent';
  const isAuthenticated = isSessionActive;

  // Guarded Admin Panel & Agent Dashboard controls
  const isAdminPanelOpen = isAdmin && adminPanelOpenState;
  const isAgentDashboardOpen = isAgent && agentDashboardOpenState;

  const openAdminPanel = useCallback(() => {
    const current = activeSessionRef.current;
    if (!current.user || current.user.role !== 'admin') {
      setAdminPanelOpenState(false);
      return;
    }
    if (current.expiresAt && Date.now() >= current.expiresAt) {
      expireSession('SESSION_EXPIRED');
      return;
    }
    setAdminPanelOpenState(true);
  }, [expireSession]);

  const closeAdminPanel = useCallback(() => {
    setAdminPanelOpenState(false);
    setAdminActiveTabState(DEFAULT_ADMIN_TAB);
  }, []);

  const setAdminActiveTab = useCallback((nextTab) => {
    const current = activeSessionRef.current;
    if (!current.user || current.user.role !== 'admin') {
      setAdminPanelOpenState(false);
      setAdminActiveTabState(DEFAULT_ADMIN_TAB);
      return;
    }
    if (current.expiresAt && Date.now() >= current.expiresAt) {
      expireSession('SESSION_EXPIRED');
      return;
    }
    setAdminActiveTabState(nextTab);
  }, [expireSession]);

  const openAgentDashboard = useCallback(() => {
    const current = activeSessionRef.current;
    if (!current.user || current.user.role !== 'agent') {
      setAgentDashboardOpenState(false);
      return;
    }
    if (current.expiresAt && Date.now() >= current.expiresAt) {
      expireSession('SESSION_EXPIRED');
      return;
    }
    setAgentDashboardOpenState(true);
  }, [expireSession]);

  const closeAgentDashboard = useCallback(() => {
    setAgentDashboardOpenState(false);
  }, []);

  const openAuthModal = useCallback(() => {
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setSessionExpiredNotice(null);
  }, []);

  const contextValue = useMemo(() => ({
    user: isSessionActive ? user : null,
    token: isSessionActive ? token : '',
    role,
    isAdmin,
    isAgent,
    isAuthenticated,
    expiresAt: isSessionActive ? expiresAt : null,

    login,
    logout,
    updateSessionCredentials,
    expireSession,
    sessionResetNonce,

    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    revocationNotice,
    clearRevocationNotice,

    isAdminPanelOpen,
    openAdminPanel,
    closeAdminPanel,
    adminActiveTab,
    setAdminActiveTab,

    isAgentDashboardOpen,
    openAgentDashboard,
    closeAgentDashboard
  }), [
    isSessionActive,
    user,
    token,
    role,
    isAdmin,
    isAgent,
    isAuthenticated,
    expiresAt,
    login,
    logout,
    updateSessionCredentials,
    expireSession,
    sessionResetNonce,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    revocationNotice,
    clearRevocationNotice,
    isAdminPanelOpen,
    openAdminPanel,
    closeAdminPanel,
    adminActiveTab,
    setAdminActiveTab,
    isAgentDashboardOpen,
    openAgentDashboard,
    closeAgentDashboard
  ]);

  return (
    <AuthSessionContext.Provider value={contextValue}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthSessionContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useAdminSession() {
  return useAuth();
}

export function useSessionCountdown() {
  const { expiresAt } = useAuth();
  const [remainingMs, setRemainingMs] = useState(() => (expiresAt ? Math.max(0, expiresAt - Date.now()) : 0));

  useEffect(() => {
    if (!expiresAt) {
      setRemainingMs(0);
      return;
    }
    const update = () => setRemainingMs(Math.max(0, expiresAt - Date.now()));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  return remainingMs;
}
