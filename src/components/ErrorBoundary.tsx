import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isWebGlError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    isWebGlError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const msg = error?.message?.toLowerCase() ?? '';
    const isWebGlError = msg.includes('webgl') || msg.includes('context lost');
    return { hasError: true, isWebGlError };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleReset = (): void => {
    this.setState({ hasError: false, isWebGlError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="fixed inset-0 flex items-center justify-center bg-[#08111a] text-slate-100 p-4"
        role="alert"
      >
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1826]/95 p-6 shadow-2xl text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-extrabold tracking-tight text-white">
            画面の表示中に問題が発生しました
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {this.state.isWebGlError
              ? '3D描画の初期化に失敗しました。ブラウザや端末のハードウェアアクセラレーションをご確認のうえ、再読み込みしてください。'
              : '予期せぬエラーが起きました。ページを再読み込みすると回復する場合があります。'}
          </p>
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ページを再読み込み
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-white/10 active:scale-[0.98] cursor-pointer"
            >
              元の画面へ戻る
            </button>
          </div>
        </div>
      </div>
    );
  }
}
