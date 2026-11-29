import { Component, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth';

class PageBoundary extends Component<{ children: ReactNode; home: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="page">
      <div className="card" role="alert">
        <h2>This page could not load</h2>
        <p>Try the page again or return to your portal.</p>
        <div className="toolbar">
          <button className="btn btn-primary" onClick={() => this.setState({ failed: false })}>Try again</button>
          <Link className="btn btn-ghost" to={this.props.home}>Return to portal</Link>
        </div>
      </div>
    </main>;
  }
}

export function RouteRecovery({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const role = useAuthStore(state => state.user?.role);
  const home = role === 'DOCTOR' ? '/doctor' : role === 'ADMIN' ? '/admin' : '/login';
  return <PageBoundary key={pathname} home={home}>{children}</PageBoundary>;
}
