import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Keep runtime/render failures visible instead of leaving users with an empty page.
 * The lightweight inline handler in index.html covers failures that happen before
 * this module and React have finished loading.
 */
class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[VISTA LIVE] React render failure:', error, info.componentStack);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <main
          style={{
            minHeight: '100vh',
            boxSizing: 'border-box',
            padding: '48px 24px',
            background: '#111518',
            color: '#F1F1EC',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <h1 style={{ margin: 0, color: '#E47771', fontSize: 22 }}>VISTA LIVE could not render</h1>
          <pre
            style={{
              maxWidth: 900,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              textAlign: 'left',
              background: '#1B2226',
              border: '1px solid #39444a',
              borderRadius: 12,
              padding: 16,
              color: '#F1F1EC',
              font: '12px ui-monospace, monospace',
            }}
          >
            {this.state.error.stack || this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#62B8AB',
              color: '#111518',
              border: 0,
              borderRadius: 9,
              padding: '10px 16px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload VISTA LIVE
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('VISTA LIVE startup failed: #root element is missing from index.html.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
