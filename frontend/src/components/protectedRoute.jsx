import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import Skeleton from './skeleton';

export default function ProtectedRoute({ children }) {
  const { user, loading, restoreError, retryRestore, discardSession } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <main id="main-content" tabIndex={-1}><Skeleton label="Restoring your session…" variant="workspace" layout="workspace" /></main>;
  if (restoreError) return <main className="center-page"><div className="panel form-stack">
    <h1>Session unavailable</h1><p className="form-error" role="alert">{restoreError}</p>
    <div className="actions"><button type="button" className="btn btn-primary" onClick={retryRestore}>Try again</button><button type="button" className="btn btn-secondary" onClick={discardSession}>Sign in again</button></div>
  </div></main>;
  if (!user) return <Navigate to="/login" state={{ from: pathname + search }} replace />;
  return children;
}
