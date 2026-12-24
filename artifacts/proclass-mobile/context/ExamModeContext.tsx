import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  endExamSession as clearRemoteExamSession,
  startExamSession as setRemoteExamSession,
} from '@workspace/api-client-react';

const ACTIVE_EXAM_KEY = 'proclass-mobile:active-exam';

export interface ActiveExamSession {
  examId: string;
  title: string;
  expiresAt: number;
  returnPath: string;
  /** Which exam list it came from; needed to reopen the attempt. */
  kind?: string;
}

interface ExamModeContextValue {
  activeExam: ActiveExamSession | null;
  startExam: (examId: string, title: string, durationMs: number, kind: string) => Promise<void>;
  endExam: (examId?: string) => Promise<void>;
}

const ExamModeContext = createContext<ExamModeContextValue | null>(null);

export function ExamModeProvider({ children }: { children: React.ReactNode }) {
  const [activeExam, setActiveExam] = useState<ActiveExamSession | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_EXAM_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as ActiveExamSession;
        if (parsed?.examId && Number(parsed.expiresAt) > Date.now()) {
          setActiveExam(parsed);
        } else {
          AsyncStorage.removeItem(ACTIVE_EXAM_KEY).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!activeExam) return;
    const remaining = activeExam.expiresAt - Date.now();
    if (remaining <= 0) {
      setActiveExam(null);
      AsyncStorage.removeItem(ACTIVE_EXAM_KEY).catch(() => undefined);
      clearRemoteExamSession().catch(() => undefined);
      return;
    }
    const timer = setTimeout(() => {
      setActiveExam(null);
      AsyncStorage.removeItem(ACTIVE_EXAM_KEY).catch(() => undefined);
      clearRemoteExamSession().catch(() => undefined);
    }, remaining);
    return () => clearTimeout(timer);
  }, [activeExam]);

  const startExam = useCallback(
    async (examId: string, title: string, durationMs: number, kind: string) => {
      const expiresAt = Date.now() + Math.max(60_000, durationMs);
      const returnPath = `/exam-room/${encodeURIComponent(examId)}`;
      const session: ActiveExamSession = { examId, title, expiresAt, returnPath, kind };
      setActiveExam(session);
      await AsyncStorage.setItem(ACTIVE_EXAM_KEY, JSON.stringify(session)).catch(
        () => undefined,
      );
      await setRemoteExamSession({ examId, expiresAt, returnPath }).catch(
        () => undefined,
      );
    },
    [],
  );

  const endExam = useCallback(async (examId?: string) => {
    setActiveExam((current) => {
      if (examId && current && current.examId !== examId) return current;
      return null;
    });
    await AsyncStorage.removeItem(ACTIVE_EXAM_KEY).catch(() => undefined);
    await clearRemoteExamSession().catch(() => undefined);
  }, []);

  return (
    <ExamModeContext.Provider value={{ activeExam, startExam, endExam }}>
      {children}
    </ExamModeContext.Provider>
  );
}

export function useExamMode(): ExamModeContextValue {
  const ctx = useContext(ExamModeContext);
  if (!ctx) throw new Error('useExamMode must be used inside ExamModeProvider');
  return ctx;
}
