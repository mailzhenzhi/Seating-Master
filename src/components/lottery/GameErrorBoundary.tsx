import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw, Zap } from 'lucide-react';

interface Props {
  children: ReactNode;
  gameName?: string;
  onRetry?: () => void;
  onFallbackDirectDraw?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class GameErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('GameComponent error caught by boundary:', error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-6 text-center bg-slate-50 border-2 border-amber-300 rounded-2xl shadow-lg max-w-md my-auto animate-in fade-in duration-200">
          <div className="w-12 h-12 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-600 mb-3">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900">
            {this.props.gameName || '遊戲'} 組件載入或繪製時發生異常
          </h3>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            系統已阻擋畫面空白卡死，通常為瀏覽器 Canvas 或動態模組載入延遲所致。您可以重新整理或改為直接抽籤。
          </p>

          <div className="mt-5 flex items-center gap-2.5 flex-wrap justify-center">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>重新載入遊戲</span>
            </button>

            {this.props.onFallbackDirectDraw && (
              <button
                type="button"
                onClick={this.props.onFallbackDirectDraw}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>直接開獎入座</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
