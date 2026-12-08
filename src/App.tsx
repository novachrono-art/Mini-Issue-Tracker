import { AuthProvider, ProtectedRoute } from './context/AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  return (
    <AuthProvider>
      <ProtectedRoute fallback={<AuthPage />}>
        <Dashboard />
      </ProtectedRoute>
    </AuthProvider>
  );
}
