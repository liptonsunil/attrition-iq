import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';

export default function SignInPage({ onSignIn }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedId = identifier.trim();
    if (!trimmedId || !password.trim()) {
      setError('Please enter a name or email and a password, or use Demo Sign In.');
      return;
    }

    const displayName = trimmedId.includes('@')
      ? trimmedId
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : trimmedId;

    onSignIn({
      displayName,
      identifier: trimmedId,
      signedInAt: new Date().toISOString(),
    });
  };

  const handleDemoSignIn = () => {
    onSignIn({
      displayName: 'Alex Morgan',
      identifier: 'alex.morgan@attritioniq.demo',
      signedInAt: new Date().toISOString(),
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between bg-slate-900 px-8 py-10 text-slate-200 lg:w-[44%] lg:px-12 lg:py-14">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-xl font-semibold tracking-tight text-white">
                AttritionIQ
              </span>
              <span className="block text-xs font-medium text-slate-400">
                Workforce Attrition &amp; Retention Intelligence
              </span>
            </div>
          </div>

          <div className="mt-12 max-w-md space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Predict flight risk early and model retention strategies.
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              Explore department turnover trends, inspect individual model-derived risk
              associations, upload HR spreadsheets or documents, and run real-time retention
              simulations.
            </p>
          </div>
        </div>

        <div className="mt-10 space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Demo-ready access — no sign-up or verification required</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Preloaded with 1,200 synthetic HR records and a trained Scikit-learn pipeline.
          </p>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Sign in to AttritionIQ</h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter any name or email to access the workforce analytics workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="signin-identifier"
                className="block text-xs font-medium text-slate-700"
              >
                Email or Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signin-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g. jordan.lee@company.com"
                  autoComplete="username"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signin-password"
                className="block text-xs font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signin-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter any password"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium text-slate-400 uppercase">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleDemoSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
          >
            <Sparkles className="h-4 w-4 text-blue-600" />
            Demo Sign In (One Click)
          </button>
        </div>
      </div>
    </div>
  );
}
