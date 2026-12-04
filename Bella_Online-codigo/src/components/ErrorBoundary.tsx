import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Error inesperado en la aplicación.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary capturó un error:', error, errorInfo);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      let parsedDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          parsedDetail = `${parsed.error} (Operación: ${parsed.operationType ?? 'desconocida'} · Ruta: ${parsed.path ?? 'N/A'})`;
        }
      } catch {
        // Keep plain text message
      }

      return (
        <div className="min-h-screen bg-[#FAF8F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E7DDE1] rounded-xl p-8">
            <div className="flex items-center gap-3 text-[#9F1239] mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-semibold text-[#21171B]">
                Se interrumpió la operación
              </h1>
            </div>
            <p className="text-sm text-[#66545C] leading-relaxed mb-4">
              Ocurrió un error al comunicarse con los servicios de seguridad o persistencia de Bella Online.
            </p>
            <div className="bg-[#F7F3F4] border border-[#E7DDE1] rounded-lg p-3 text-xs font-mono text-[#4B3A42] break-words mb-6">
              {parsedDetail}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8C3B58] hover:bg-[#732E47] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCw className="w-4 h-4" />
              Recargar plataforma
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
