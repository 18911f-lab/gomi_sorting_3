import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareWarning,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  type CloudReport,
  deleteReportInFirestore,
  fetchReportsForAdmin,
  getReportRateLimitStatus,
  recordReportSent,
  REPORT_DAILY_LIMIT,
  REPORT_ENV_MAX_LEN,
  REPORT_ITEM_MAX_LEN,
  REPORT_MESSAGE_MAX_LEN,
  REPORT_MESSAGE_MIN_LEN,
  type ReportKind,
  resolveReportInFirestore,
  submitReportToFirestore,
} from '../game/reportsDb';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from '../game/storage';
import type { GameMode } from '../game/types';
import { auth, isAdminUser, signInWithGoogle, signOutUser } from '../lib/firebase';
import { useEscapeClose } from './useEscapeClose';

export type { ReportKind };

interface StoredReport {
  id: string;
  createdAt: number;
  kind: ReportKind;
  itemName: string;
  message: string;
  text: string;
  synced?: boolean;
}

const GITHUB_ISSUES_URL = 'https://github.com/18911f-lab/gomi_sorting_3/issues/new';

const KIND_META: Array<{ id: ReportKind; label: string; placeholder: string; issuePrefix: string }> = [
  {
    id: 'sorting',
    label: '分別の誤り',
    placeholder: '例: 「〇〇」の区分が渋谷区の最新案内と違う／30cm基準の説明を補足してほしい など',
    issuePrefix: '[分別修正]',
  },
  {
    id: 'bug',
    label: '不具合',
    placeholder: '例: スマホで文字が重なる／特定の操作後に進まなくなる など（起きた手順があると助かります）',
    issuePrefix: '[不具合]',
  },
  {
    id: 'idea',
    label: 'ご意見・要望',
    placeholder: '例: こんな猫の衣装・モード・機能があったら嬉しい！ など',
    issuePrefix: '[要望]',
  },
];

function loadReports(): StoredReport[] {
  const data = readStorageJson<{ items?: StoredReport[] }>(STORAGE_KEYS.reports);
  return Array.isArray(data?.items) ? data.items.slice(0, 10) : [];
}

function saveReports(items: StoredReport[]): void {
  writeStorageJson(STORAGE_KEYS.reports, { items: items.slice(0, 10) });
}

function formatDateTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('ja-JP', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return '本日の無料送信上限に達しました。日本時間の夕方頃にリセットされます。今はコピーまたはGitHub Issueをご利用ください。';
  }
  if (raw.includes('offline') || raw.includes('Failed to fetch')) {
    return '通信エラーが発生しました。接続をご確認のうえ、もう一度お試しください。';
  }
  if (raw.includes('Googleログインが必要')) {
    return raw;
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return '送信が許可されませんでした。連投制限（30秒）やログイン状態をご確認のうえ、もう一度お試しください。';
  }
  return '送信に失敗しました。時間をおいて試すか、コピー・GitHub Issueをご利用ください。';
}

interface ReportModalProps {
  initialItemName?: string;
  initialKind?: ReportKind;
  currentMode?: GameMode;
  externalFormUrl?: string;
  onClose: () => void;
}

export function ReportModal({
  initialItemName = '',
  initialKind,
  currentMode,
  externalFormUrl,
  onClose,
}: ReportModalProps) {
  useEscapeClose(onClose);
  const [kind, setKind] = useState<ReportKind>(initialKind ?? 'sorting');
  const [itemName, setItemName] = useState(initialItemName);
  const [message, setMessage] = useState('');
  const [includeEnv, setIncludeEnv] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [history, setHistory] = useState<StoredReport[]>(() => loadReports());
  const [showHistory, setShowHistory] = useState(false);

  const [submitState, setSubmitState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [rateLimit, setRateLimit] = useState(() => getReportRateLimitStatus());

  // Admin moderation inbox state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminReports, setAdminReports] = useState<CloudReport[]>([]);
  const [adminFilter, setAdminFilter] = useState<'open' | 'all'>('open');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setItemName(initialItemName);
    if (initialItemName) setKind('sorting');
  }, [initialItemName]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (rateLimit.cooldownRemainingSec <= 0) return;
    const id = window.setTimeout(() => {
      setRateLimit(getReportRateLimitStatus());
    }, 1000);
    return () => window.clearTimeout(id);
  }, [rateLimit.cooldownRemainingSec]);

  const isAdmin = isAdminUser(user);
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const kindInfo = KIND_META.find((k) => k.id === kind) ?? KIND_META[0];
  const trimmedMsg = message.trim();
  const trimmedItem = itemName.trim();
  const isDuplicate =
    trimmedMsg.length >= REPORT_MESSAGE_MIN_LEN &&
    rateLimit.lastMessage !== '' &&
    trimmedMsg === rateLimit.lastMessage;
  const canSubmit =
    isVerifiedSignedIn &&
    trimmedMsg.length >= REPORT_MESSAGE_MIN_LEN &&
    /\S/.test(trimmedMsg) &&
    submitState !== 'sending' &&
    rateLimit.cooldownRemainingSec <= 0 &&
    !rateLimit.dailyLimitReached;

  const envString = useMemo(() => {
    if (!includeEnv || typeof window === 'undefined') return '';
    const parts = [
      `${window.innerWidth}x${window.innerHeight}`,
      currentMode ? `mode:${currentMode}` : 'mode:-',
      navigator.userAgent,
    ];
    return parts.join(' | ').slice(0, REPORT_ENV_MAX_LEN);
  }, [includeEnv, currentMode]);

  const formattedText = useMemo(() => {
    const lines = [
      `${kindInfo.issuePrefix} ${trimmedItem ? `${trimmedItem}: ` : ''}分別ダンク DX 報告`,
      '',
      `- 種類: ${kindInfo.label}`,
    ];
    if (trimmedItem) lines.push(`- 該当品目: ${trimmedItem}`);
    lines.push('', '## 内容', trimmedMsg || '（未入力）');
    if (includeEnv && typeof window !== 'undefined') {
      lines.push(
        '',
        '## 環境情報',
        `- 画面サイズ: ${window.innerWidth}×${window.innerHeight}`,
        currentMode ? `- モード: ${currentMode}` : '- モード: -',
        `- UA: ${navigator.userAgent}`,
      );
    }
    return lines.join('\n');
  }, [kindInfo, trimmedItem, trimmedMsg, includeEnv, currentMode]);

  const githubIssueUrl = useMemo(() => {
    const title = `${kindInfo.issuePrefix} ${trimmedItem || trimmedMsg.slice(0, 28) || '報告'}`;
    const params = new URLSearchParams({
      title,
      body: formattedText,
    });
    return `${GITHUB_ISSUES_URL}?${params.toString()}`;
  }, [kindInfo, trimmedItem, trimmedMsg, formattedText]);

  const recordLocalDraft = (synced: boolean, overrideId?: string) => {
    const entry: StoredReport = {
      id: overrideId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      kind,
      itemName: trimmedItem,
      message: trimmedMsg,
      text: formattedText,
      synced,
    };
    const next = [entry, ...history].slice(0, 10);
    setHistory(next);
    saveReports(next);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    // Honeypot check: basic bots that fill hidden inputs silently succeed without touching Firestore.
    if (honeypot.trim().length > 0) {
      setMessage('');
      setItemName('');
      setSubmitState('sent');
      return;
    }
    const latestLimit = getReportRateLimitStatus();
    if (latestLimit.cooldownRemainingSec > 0 || latestLimit.dailyLimitReached) {
      setRateLimit(latestLimit);
      return;
    }
    if (isDuplicate) {
      setSubmitState('error');
      setSubmitError('直前に送信した内容と同じです。少し内容を変えて送信してください。');
      return;
    }
    setSubmitState('sending');
    setSubmitError('');
    try {
      const reportId = await submitReportToFirestore({
        kind,
        itemName: trimmedItem,
        message: trimmedMsg,
        env: envString,
      });
      recordReportSent(trimmedMsg);
      setRateLimit(getReportRateLimitStatus());
      recordLocalDraft(true, reportId);
      setMessage('');
      setItemName('');
      setSubmitState('sent');
    } catch (err) {
      setSubmitState('error');
      setSubmitError(formatFriendlyError(err));
    }
  };

  const copyText = async (text: string, id: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyCurrent = async () => {
    if (trimmedMsg.length < REPORT_MESSAGE_MIN_LEN) return;
    await copyText(formattedText, 'current');
    recordLocalDraft(false);
  };

  const handleDeleteHistory = (id: string) => {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    saveReports(next);
  };

  const loadAdminReports = useCallback(async () => {
    if (!isAdminUser(auth.currentUser)) return;
    setAdminLoading(true);
    setAdminError('');
    try {
      const list = await fetchReportsForAdmin(30);
      setAdminReports(list);
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    if (showAdmin && authReady && isAdmin) {
      void loadAdminReports();
    }
  }, [showAdmin, authReady, isAdmin, loadAdminReports]);

  const handleAdminSignIn = async () => {
    setAdminError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      if (err instanceof Error && err.message.includes('popup-closed-by-user')) return;
      setAdminError('ログインに失敗しました。ポップアップ設定をご確認ください。');
    }
  };

  const handleAdminSignOut = async () => {
    setAdminReports([]);
    await signOutUser();
  };

  const handleResolveReport = async (id: string) => {
    setBusyId(id);
    setAdminError('');
    try {
      await resolveReportInFirestore(id);
      setAdminReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'resolved' } : r)),
      );
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCloudReport = async (id: string) => {
    setBusyId(id);
    setAdminError('');
    try {
      await deleteReportInFirestore(id);
      setAdminReports((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    } finally {
      setBusyId(null);
    }
  };

  const visibleAdminReports =
    adminFilter === 'open'
      ? adminReports.filter((r) => r.status === 'open')
      : adminReports;

  return (
    <div
      data-nested-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#060f19]/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="報告フォーム"
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0a1724] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-white leading-tight">報告フォーム</h2>
              <p className="text-[11px] font-bold text-slate-400">送信はGoogleログイン必須（コピー・Issueは不要）</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Report type selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 mb-3.5" role="tablist">
          {KIND_META.map((k) => {
            const active = k.id === kind;
            return (
              <button
                key={k.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setKind(k.id);
                  if (submitState === 'sent') setSubmitState('idle');
                }}
                className={`py-2 px-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {k.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="report-item-input" className="block text-xs font-bold text-slate-200 mb-1">
              該当品目（任意）
            </label>
            <input
              id="report-item-input"
              type="text"
              maxLength={REPORT_ITEM_MAX_LEN}
              value={itemName}
              onChange={(e) => {
                setItemName(e.target.value);
                if (submitState !== 'idle') setSubmitState('idle');
              }}
              placeholder="例: スプレー缶、電子レンジ、フライパン など"
              className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="report-message-input" className="text-xs font-bold text-slate-200">
                内容（必須・{REPORT_MESSAGE_MIN_LEN}文字以上）
              </label>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {message.length}/{REPORT_MESSAGE_MAX_LEN}
              </span>
            </div>
            <textarea
              id="report-message-input"
              rows={4}
              maxLength={REPORT_MESSAGE_MAX_LEN}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (submitState !== 'idle') setSubmitState('idle');
              }}
              placeholder={kindInfo.placeholder}
              className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none leading-relaxed"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeEnv}
              onChange={(e) => setIncludeEnv(e.target.checked)}
              className="rounded border-white/30 bg-slate-900 accent-amber-400"
            />
            画面サイズ・モード等の環境情報を添付する
          </label>

          {/* Off-screen honeypot field to block automated bot submissions */}
          <div className="absolute -left-[9999px] opacity-0 pointer-events-none" aria-hidden="true">
            <label htmlFor="report-website-field">Website</label>
            <input
              id="report-website-field"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
        </div>

        {/* Status feedback */}
        {submitState === 'sent' && (
          <div className="mt-3 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>報告を送信しました！ご報告ありがとうございます。</span>
          </div>
        )}
        {submitState === 'error' && submitError && (
          <div className="mt-3 rounded-xl border border-rose-400/45 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 leading-relaxed">
            {submitError}
          </div>
        )}
        {rateLimit.dailyLimitReached && (
          <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200 leading-relaxed">
            本日の送信上限（1日{REPORT_DAILY_LIMIT}件）に達しました。お急ぎの場合はコピーまたはGitHub Issueをご利用ください。
          </div>
        )}

        {/* Primary submit + secondary fallback actions */}
        <div className="mt-4 space-y-2">
          {!isVerifiedSignedIn ? (
            <button
              type="button"
              disabled={!authReady}
              onClick={() => void handleAdminSignIn()}
              className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-[0_4px_0_#92400e] cursor-pointer transition-all"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              Googleでログインして作者に送信
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed active:translate-y-0.5 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-[0_4px_0_#92400e] cursor-pointer transition-all"
            >
              {submitState === 'sending' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  送信中...
                </>
              ) : rateLimit.dailyLimitReached ? (
                <>本日の送信上限（{REPORT_DAILY_LIMIT}件）に達しました</>
              ) : rateLimit.cooldownRemainingSec > 0 ? (
                <>あと {rateLimit.cooldownRemainingSec} 秒で送信できます</>
              ) : (
                <>
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  作者に送信する
                </>
              )}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              disabled={trimmedMsg.length < REPORT_MESSAGE_MIN_LEN}
              onClick={handleCopyCurrent}
              className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed border border-white/15 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {copiedId === 'current' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              {copiedId === 'current' ? 'コピー済み' : '報告文をコピー'}
            </button>

            {trimmedMsg.length >= REPORT_MESSAGE_MIN_LEN ? (
              <a
                href={githubIssueUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => recordLocalDraft(false)}
                className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 font-bold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                GitHub Issue
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="py-2 px-3 rounded-xl bg-slate-800/60 border border-white/10 text-slate-400 font-bold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap opacity-45 cursor-not-allowed"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                GitHub Issue
              </button>
            )}
          </div>

          {externalFormUrl && (
            <a
              href={externalFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-400/35 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              外部のGoogleフォームを開く
            </a>
          )}

          <p className="text-[11px] text-slate-400 leading-relaxed pt-0.5">
            ※送信した報告はFirebaseへ保存され、作者・共同開発者のみ閲覧できます。お名前・メールアドレス等の個人情報は入力しないでください。
          </p>
        </div>

        {/* Local saved history */}
        {history.length > 0 && (
          <div className="mt-4 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
            >
              <span>送信・保存した控え ({history.length})</span>
              <span className="text-[11px] text-amber-300">{showHistory ? '閉じる' : '表示'}</span>
            </button>
            {showHistory && (
              <ul className="mt-2 space-y-2 max-h-40 overflow-y-auto pr-1">
                {history.map((h) => {
                  const meta = KIND_META.find((k) => k.id === h.kind)?.label ?? '報告';
                  return (
                    <li
                      key={h.id}
                      className="rounded-lg border border-white/10 bg-slate-900/75 px-3 py-2 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-200 truncate flex items-center gap-1.5">
                          <span className="truncate">
                            [{meta}] {h.itemName || h.message.slice(0, 18)}
                          </span>
                          {h.synced && (
                            <span className="shrink-0 text-[10px] text-emerald-300 font-bold">送信済</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{h.message}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(h.text, h.id)}
                          aria-label="コピー"
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          {copiedId === h.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistory(h.id)}
                          aria-label="削除"
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Creator / Admin Inbox section */}
        <div className="mt-4 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowAdmin((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-bold text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
              受信ボックス（作者用）
            </span>
            <span className="text-[11px]">{showAdmin ? '閉じる' : '開く'}</span>
          </button>

          {showAdmin && (
            <div className="mt-2.5 space-y-2.5">
              {!authReady ? (
                <div className="text-xs text-slate-400 flex items-center gap-2 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  確認中...
                </div>
              ) : !user ? (
                <button
                  type="button"
                  onClick={handleAdminSignIn}
                  className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  Googleでログインして確認
                </button>
              ) : !isAdmin ? (
                <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 text-xs text-slate-300 space-y-2">
                  <div>このアカウントは管理者として登録されていません。</div>
                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    className="inline-flex items-center gap-1 text-amber-300 font-bold hover:underline cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    ログアウト
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-white/10">
                      <button
                        type="button"
                        onClick={() => setAdminFilter('open')}
                        className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                          adminFilter === 'open' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        未対応
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminFilter('all')}
                        className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                          adminFilter === 'all' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        すべて
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void loadAdminReports()}
                        aria-label="更新"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={handleAdminSignOut}
                        aria-label="ログアウト"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {adminError && (
                    <div className="text-[11px] font-bold text-rose-300">{adminError}</div>
                  )}

                  {adminLoading && adminReports.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3 text-center">読み込み中...</div>
                  ) : visibleAdminReports.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3 text-center rounded-lg border border-white/10 bg-slate-900/50">
                      該当する報告はありません
                    </div>
                  ) : (
                    <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {visibleAdminReports.map((r) => {
                        const meta = KIND_META.find((k) => k.id === r.kind)?.label ?? '報告';
                        const isBusy = busyId === r.id;
                        return (
                          <li
                            key={r.id}
                            className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                              r.status === 'resolved'
                                ? 'border-white/10 bg-slate-900/45 opacity-75'
                                : 'border-amber-400/30 bg-slate-900/85'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-amber-300 truncate">
                                [{meta}]{r.itemName ? ` ${r.itemName}` : ''}
                              </span>
                              <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                                {formatDateTime(r.createdAtMs)}
                              </span>
                            </div>
                            <p className="text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                              {r.message}
                            </p>
                            {r.env && (
                              <p className="text-[10px] text-slate-400 truncate" title={r.env}>
                                {r.env}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              {r.status === 'open' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleResolveReport(r.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600/80 hover:bg-emerald-500 text-white font-bold text-[11px] disabled:opacity-50 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  対応済みにする
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-300">対応済み</span>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteCloudReport(r.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-rose-900/75 text-slate-300 hover:text-rose-200 font-bold text-[11px] disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                削除
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
