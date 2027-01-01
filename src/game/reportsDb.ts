import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';

export const REPORT_KINDS = ['sorting', 'bug', 'idea'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_ITEM_MAX_LEN = 40;
export const REPORT_MESSAGE_MIN_LEN = 4;
export const REPORT_MESSAGE_MAX_LEN = 600;
export const REPORT_ENV_MAX_LEN = 300;
export const REPORT_UID_PATTERN = /^(|[a-zA-Z0-9_-]+)$/;
export const REPORT_COOLDOWN_MS = 30_000;
export const REPORT_DAILY_LIMIT = 5;

interface RateLimitState {
  lastSentAt?: number;
  dayKey?: string;
  dayCount?: number;
  lastMessage?: string;
}

function getLocalDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface ReportRateLimitStatus {
  cooldownRemainingSec: number;
  dailyCount: number;
  dailyRemaining: number;
  dailyLimitReached: boolean;
  lastMessage: string;
}

export function getReportRateLimitStatus(now = Date.now()): ReportRateLimitStatus {
  const data = readStorageJson<RateLimitState>(STORAGE_KEYS.reportRateLimit);
  const today = getLocalDayKey(now);
  const lastSentAt = typeof data?.lastSentAt === 'number' ? data.lastSentAt : 0;
  const elapsed = Math.max(0, now - lastSentAt);
  const cooldownRemainingSec = lastSentAt > 0 && elapsed < REPORT_COOLDOWN_MS
    ? Math.ceil((REPORT_COOLDOWN_MS - elapsed) / 1000)
    : 0;
  const dayCount = data?.dayKey === today && typeof data?.dayCount === 'number' ? data.dayCount : 0;
  const dailyRemaining = Math.max(0, REPORT_DAILY_LIMIT - dayCount);
  const lastMessage = typeof data?.lastMessage === 'string' ? data.lastMessage : '';
  return {
    cooldownRemainingSec,
    dailyCount: dayCount,
    dailyRemaining,
    dailyLimitReached: dayCount >= REPORT_DAILY_LIMIT,
    lastMessage,
  };
}

export function recordReportSent(message: string, now = Date.now()): void {
  const data = readStorageJson<RateLimitState>(STORAGE_KEYS.reportRateLimit);
  const today = getLocalDayKey(now);
  const prevCount = data?.dayKey === today && typeof data?.dayCount === 'number' ? data.dayCount : 0;
  writeStorageJson<RateLimitState>(STORAGE_KEYS.reportRateLimit, {
    lastSentAt: now,
    dayKey: today,
    dayCount: prevCount + 1,
    lastMessage: message.trim().slice(0, REPORT_MESSAGE_MAX_LEN),
  });
}

export type ReportStatus = 'open' | 'resolved';

export interface CloudReport {
  id: string;
  kind: ReportKind;
  itemName: string;
  message: string;
  env: string;
  status: ReportStatus;
  createdAtMs: number;
  reporterUid: string;
}

export interface SubmitReportInput {
  kind: ReportKind;
  itemName: string;
  message: string;
  env: string;
}

function makeReportId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `rpt_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export async function submitReportToFirestore(input: SubmitReportInput): Promise<string> {
  const kind: ReportKind = REPORT_KINDS.includes(input.kind) ? input.kind : 'bug';
  const itemName = input.itemName.trim().slice(0, REPORT_ITEM_MAX_LEN);
  const message = input.message.trim().slice(0, REPORT_MESSAGE_MAX_LEN);
  const env = input.env.trim().slice(0, REPORT_ENV_MAX_LEN);

  if (message.length < REPORT_MESSAGE_MIN_LEN || !/\S/.test(message)) {
    throw new Error(`内容は${REPORT_MESSAGE_MIN_LEN}文字以上で入力してください`);
  }

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('報告の送信にはGoogleログインが必要です');
  }
  const rawUid = user.uid;
  if (!REPORT_UID_PATTERN.test(rawUid) || rawUid.length === 0 || rawUid.length > 128) {
    throw new Error('アカウント情報を確認できませんでした。ログインし直してください');
  }
  const reporterUid = rawUid;

  const reportId = makeReportId();
  const path = `reports/${reportId}`;
  const rlRef = doc(db, 'rateLimits', reporterUid);
  const sentinelTs = Timestamp.fromMillis(Date.UTC(2000, 0, 1));
  try {
    const rlSnap = await getDoc(rlRef);
    const batch = writeBatch(db);
    batch.set(doc(db, 'reports', reportId), {
      kind,
      itemName,
      message,
      env,
      status: 'open',
      createdAt: serverTimestamp(),
      reporterUid,
    });
    if (rlSnap.exists()) {
      batch.update(rlRef, { lastReportAt: serverTimestamp() });
    } else {
      batch.set(rlRef, {
        ownerUid: reporterUid,
        lastScoreAt: sentinelTs,
        lastReportAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchReportsForAdmin(maxCount = 30): Promise<CloudReport[]> {
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(50, maxCount))),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCreated = data.createdAt as Timestamp | undefined;
      const createdAtMs =
        rawCreated && typeof rawCreated.toMillis === 'function' ? rawCreated.toMillis() : 0;
      const rawKind = String(data.kind ?? 'bug');
      const kind: ReportKind = (REPORT_KINDS as readonly string[]).includes(rawKind)
        ? (rawKind as ReportKind)
        : 'bug';
      const status: ReportStatus = data.status === 'resolved' ? 'resolved' : 'open';
      return {
        id: d.id,
        kind,
        itemName: typeof data.itemName === 'string' ? data.itemName : '',
        message: typeof data.message === 'string' ? data.message : '',
        env: typeof data.env === 'string' ? data.env : '',
        status,
        createdAtMs,
        reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resolveReportInFirestore(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'resolved',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReportInFirestore(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
