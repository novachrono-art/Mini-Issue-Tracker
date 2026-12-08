import { useState } from 'react';
import { Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthPage() {
  const { login, register, isSubmitting, authError, clearError } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState('');

  const isRegister = mode === 'register';

  function handleModeSwitch(nextMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    setValidationError('');
    clearError();
  }

  function validateForm() {
    if (isRegister) {
      const trimmedName = name.trim();
      if (trimmedName.length < 2 || trimmedName.length > 80) {
        return 'Name must be between 2 and 80 characters.';
      }
    }

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return 'Enter a valid email address.';
    }

    if (password.length < 8 || password.length > 128) {
      return 'Password must be between 8 and 128 characters.';
    }

    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearError();

    const clientError = validateForm();
    if (clientError) {
      setValidationError(clientError);
      return;
    }

    setValidationError('');

    try {
      if (isRegister) {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await login({
          email: email.trim(),
          password,
        });
      }
    } catch {
      // Error state is handled cleanly inside AuthContext
    }
  }

  const displayError = validationError || authError;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Mini Issue Tracker
          </span>
          <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
            Private Issue Workspace
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left editorial introduction */}
          <section className="lg:col-span-6 space-y-6">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-tight text-balance">
              Organize bugs, triage priorities, and ship work on schedule.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-lg">
              A focused workspace for tracking your issues end to end. Search titles
              instantly, filter by status or priority, and keep every ticket scoped to
              your account.
            </p>
            <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div>
                <p className="font-semibold text-slate-900">Scoped Access</p>
                <p className="text-slate-500 mt-1">
                  Every issue stays isolated to your signed-in account.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Instant Triage</p>
                <p className="text-slate-500 mt-1">
                  Filter by Open, In Progress, Resolved, or priority level.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Fast Search</p>
                <p className="text-slate-500 mt-1">
                  Debounced title queries backed by indexed lookups.
                </p>
              </div>
            </div>
          </section>

          {/* Right authentication card */}
          <section className="lg:col-span-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-md w-full mx-auto">
              {/* Segmented mode switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isRegister}
                  onClick={() => handleModeSwitch('login')}
                  className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    !isRegister
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isRegister}
                  onClick={() => handleModeSwitch('register')}
                  className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    isRegister
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create account
                </button>
              </div>

              <div className="mb-6">
                <h2 className="text-xl font-semibold text-slate-900">
                  {isRegister ? 'Create your workspace account' : 'Sign in to your workspace'}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {isRegister
                    ? 'Enter your details below to get started.'
                    : 'Use your registered email and password to continue.'}
                </p>
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{displayError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {isRegister && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      name="name"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full h-11 px-3.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full h-11 px-3.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full h-11 pl-3.5 pr-11 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1.5 h-8 w-8 flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 px-5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
                >
                  <span>
                    {isSubmitting
                      ? isRegister
                        ? 'Creating account...'
                        : 'Signing in...'
                      : isRegister
                        ? 'Create account'
                        : 'Sign in'}
                  </span>
                  {!isSubmitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </button>
              </form>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 text-xs text-slate-500 flex items-center justify-between">
          <span>Mini Issue Tracker</span>
          <span>HTTP-only cookie session</span>
        </div>
      </footer>
    </div>
  );
}
