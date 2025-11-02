import React, { createContext, useState, useContext, ReactNode, useEffect, useMemo, useCallback } from 'react';

const API_KEY_STORAGE_KEY = 'gemini_api_key';

interface ApiKeyContextType {
  apiKey: string;
  isApiKeySet: boolean;
  isInitializing: boolean;
  setApiKey: (key: string) => void;
  deleteApiKey: () => void;
}

const ApiKeyContext = createContext<ApiKeyContextType | undefined>(undefined);

export const ApiKeyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [apiKey, setApiKeyState] = useState<string>('');
  const [isInitializing, setIsInitializing] = useState(true);

  const isPlaceholderKey = (key: string | null | undefined): boolean => {
    if (!key) return true;
    return key.toUpperCase().includes('PLACEHOLDER');
  };
  
  const initializeApiKey = useCallback(async () => {
    setIsInitializing(true);

    // Priority #1: Check localStorage for a user-provided key
    const storedApiKey = localStorage.getItem(API_KEY_STORAGE_KEY);
    if (storedApiKey && !isPlaceholderKey(storedApiKey)) {
        setApiKeyState(storedApiKey);
        setIsInitializing(false);
        return;
    }

    // Priority #2: Check frontend environment variable (for AI Studio)
    const envApiKey = process.env.API_KEY;
    if (envApiKey && !isPlaceholderKey(envApiKey)) {
        setApiKeyState(envApiKey);
        setIsInitializing(false);
        return;
    }

    // Priority #3: Fetch from backend (for Vercel deployment)
    try {
      const response = await fetch('/api/get-api-key');
      if (response.ok) {
        const data = await response.json();
        if (data.apiKey && !isPlaceholderKey(data.apiKey)) {
          setApiKeyState(data.apiKey);
        }
      } else {
        console.warn('Could not fetch default API key from backend:', response.status, response.statusText);
      }
    } catch (error) {
      console.log('Could not fetch API key from backend (expected in dev environment without a server).');
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    initializeApiKey();
  }, [initializeApiKey]);

  const setApiKey = (key: string) => {
    if (key) {
      localStorage.setItem(API_KEY_STORAGE_KEY, key);
      setApiKeyState(key);
    }
  };

  const deleteApiKey = () => {
    localStorage.removeItem(API_KEY_STORAGE_KEY);
    setApiKeyState('');
    // Re-initialize to pick up any default keys if available
    initializeApiKey();
  };

  const isApiKeySet = useMemo(() => !!apiKey && !isPlaceholderKey(apiKey), [apiKey]);

  return (
    <ApiKeyContext.Provider value={{ apiKey, isApiKeySet, isInitializing, setApiKey, deleteApiKey }}>
      {children}
    </ApiKeyContext.Provider>
  );
};

export const useApiKey = (): ApiKeyContextType => {
  const context = useContext(ApiKeyContext);
  if (context === undefined) {
    throw new Error('useApiKey must be used within an ApiKeyProvider');
  }
  return context;
};