import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from 'react';

const HIGHLIGHT_ENABLED_STORAGE_KEY = 'cerebro_highlight_enabled';

type AppPreferencesContextValue = {
  highlightEnabled: boolean;
  isReady: boolean;
  setHighlightEnabled: Dispatch<SetStateAction<boolean>>;
};

const AppPreferencesContext = createContext<AppPreferencesContextValue | undefined>(undefined);

export function AppPreferencesProvider({ children }: PropsWithChildren) {
  const [highlightEnabled, setHighlightEnabledState] = useState(true);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function restorePreferences() {
      try {
        const storedValue = await AsyncStorage.getItem(HIGHLIGHT_ENABLED_STORAGE_KEY);
        if (!mounted) return;

        if (storedValue === 'true' || storedValue === 'false') {
          setHighlightEnabledState(storedValue === 'true');
        }
      } finally {
        if (mounted) {
          setIsReady(true);
        }
      }
    }

    void restorePreferences();

    return () => {
      mounted = false;
    };
  }, []);

  const setHighlightEnabled: Dispatch<SetStateAction<boolean>> = (value) => {
    setHighlightEnabledState((currentValue) => {
      const nextValue = typeof value === 'function' ? value(currentValue) : value;
      void AsyncStorage.setItem(HIGHLIGHT_ENABLED_STORAGE_KEY, String(nextValue));
      return nextValue;
    });
  };

  const value = useMemo(
    () => ({
      highlightEnabled,
      isReady,
      setHighlightEnabled,
    }),
    [highlightEnabled, isReady],
  );

  return <AppPreferencesContext.Provider value={value}>{children}</AppPreferencesContext.Provider>;
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext);

  if (!context) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }

  return context;
}
