import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  confirmSignUp as amplifyConfirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resendSignUpCode as amplifyResendSignUpCode,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
} from 'aws-amplify/auth';
import { isCognitoConfigured } from '../services/awsConfig';

const AuthContext = createContext(null);

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function mapAuthErrorCode(error) {
  const name = error?.name || error?.code || '';
  const message = String(error?.message || '').toLowerCase();

  if (name === 'NotAuthorizedException' || message.includes('incorrect username or password')) {
    return 'auth.errors.wrongPassword';
  }
  if (name === 'UserNotFoundException') {
    return 'auth.errors.userNotFound';
  }
  if (name === 'UserNotConfirmedException') {
    return 'auth.errors.userNotConfirmed';
  }
  if (name === 'CodeMismatchException') {
    return 'auth.errors.codeMismatch';
  }
  if (name === 'ExpiredCodeException') {
    return 'auth.errors.codeExpired';
  }
  if (name === 'InvalidPasswordException' || message.includes('password did not conform')) {
    return 'auth.errors.weakPassword';
  }
  if (name === 'UsernameExistsException') {
    return 'auth.errors.accountExists';
  }
  if (name === 'LimitExceededException' || name === 'TooManyRequestsException') {
    return 'auth.errors.tooManyRequests';
  }
  if (name === 'NetworkError' || message.includes('network')) {
    return 'auth.errors.networkError';
  }
  return 'auth.errors.generic';
}

export function AuthProvider({ children }) {
  const authConfigured = useMemo(() => isCognitoConfigured(), []);

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(authConfigured);

  const loadAuthenticatedUser = useCallback(async () => {
    if (!authConfigured) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }

    try {
      const [currentUser, session] = await Promise.all([
        getCurrentUser(),
        fetchAuthSession(),
      ]);
      const idPayload = session?.tokens?.idToken?.payload || {};
      const email =
        idPayload.email ||
        currentUser?.signInDetails?.loginId ||
        currentUser?.username ||
        '';
      const nextUser = {
        userId: currentUser?.userId || idPayload.sub || '',
        username: currentUser?.username || email,
        email,
      };
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [authConfigured]);

  useEffect(() => {
    loadAuthenticatedUser();
  }, [loadAuthenticatedUser]);

  const signIn = useCallback(
    async (email, password) => {
      if (!authConfigured) {
        const error = new Error('Cognito is not configured.');
        error.translationKey = 'auth.errors.notConfigured';
        throw error;
      }

      const normalizedEmail = normalizeEmail(email);
      try {
        const result = await amplifySignIn({
          username: normalizedEmail,
          password,
        });

        if (result?.nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
          const error = new Error('Email confirmation required.');
          error.code = 'UserNotConfirmedException';
          error.needsConfirmation = true;
          error.email = normalizedEmail;
          error.translationKey = 'auth.errors.userNotConfirmed';
          throw error;
        }

        const loaded = await loadAuthenticatedUser();
        return { result, user: loaded };
      } catch (err) {
        if (!err.translationKey) {
          err.translationKey = mapAuthErrorCode(err);
        }
        throw err;
      }
    },
    [authConfigured, loadAuthenticatedUser]
  );

  const signUp = useCallback(
    async (email, password) => {
      if (!authConfigured) {
        const error = new Error('Cognito is not configured.');
        error.translationKey = 'auth.errors.notConfigured';
        throw error;
      }

      const normalizedEmail = normalizeEmail(email);
      try {
        return await amplifySignUp({
          username: normalizedEmail,
          password,
          options: {
            userAttributes: {
              email: normalizedEmail,
            },
          },
        });
      } catch (err) {
        err.translationKey = mapAuthErrorCode(err);
        throw err;
      }
    },
    [authConfigured]
  );

  const confirmSignUp = useCallback(
    async (email, confirmationCode) => {
      if (!authConfigured) {
        const error = new Error('Cognito is not configured.');
        error.translationKey = 'auth.errors.notConfigured';
        throw error;
      }

      const normalizedEmail = normalizeEmail(email);
      try {
        return await amplifyConfirmSignUp({
          username: normalizedEmail,
          confirmationCode: String(confirmationCode || '').trim(),
        });
      } catch (err) {
        err.translationKey = mapAuthErrorCode(err);
        throw err;
      }
    },
    [authConfigured]
  );

  const resendCode = useCallback(
    async (email) => {
      if (!authConfigured) {
        const error = new Error('Cognito is not configured.');
        error.translationKey = 'auth.errors.notConfigured';
        throw error;
      }

      const normalizedEmail = normalizeEmail(email);
      try {
        return await amplifyResendSignUpCode({
          username: normalizedEmail,
        });
      } catch (err) {
        err.translationKey = mapAuthErrorCode(err);
        throw err;
      }
    },
    [authConfigured]
  );

  const signOut = useCallback(async () => {
    if (authConfigured) {
      try {
        await amplifySignOut();
      } catch {
        // Always clear local auth state even if remote revoke fails
      }
    }
    setUser(null);
  }, [authConfigured]);

  const getIdToken = useCallback(async () => {
    if (!authConfigured) return null;
    try {
      const session = await fetchAuthSession();
      return session?.tokens?.idToken?.toString() || null;
    } catch {
      return null;
    }
  }, [authConfigured]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      authLoading,
      authConfigured,
      signIn,
      signUp,
      confirmSignUp,
      resendCode,
      signOut,
      getIdToken,
    }),
    [
      user,
      authLoading,
      authConfigured,
      signIn,
      signUp,
      confirmSignUp,
      resendCode,
      signOut,
      getIdToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
