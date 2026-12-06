import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ProtectedBrandLogo } from './ProtectedBrandLogo';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado na aplicação.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('REFLIX ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#050507] px-4 text-[#f2f3f5]">
          <div className="glass-panel max-w-md rounded-3xl p-7 text-center">
            <div className="mx-auto flex justify-center">
              <ProtectedBrandLogo surface="dark" className="h-12 w-12" />
            </div>
            <h1 className="mt-4 font-display text-lg font-semibold">
              Algo deu errado ao carregar o REFLIX
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#98989d]">
              Ocorreu uma falha inesperada ou permissão negada ao acessar os dados. Tente recarregar a página.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-[#007aff] px-5 text-sm font-medium text-white hover:bg-[#0062cc]"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
