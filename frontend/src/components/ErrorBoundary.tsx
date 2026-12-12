import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./ui/button";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Avoid logging sensitive data; keep error reporting minimal.
    console.error("HomeCare UI error:", error.message, info.componentStack?.slice(0, 200));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#f4f8fd] px-4 text-center">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0b1f3a]">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600">
              An unexpected display error occurred. Your saved records are safe.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="h-4 w-4" /> Reload page
              </Button>
              <Button variant="outline" onClick={() => (window.location.href = "/")}>
                Return home
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
