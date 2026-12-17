import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/auth-context';
import { APP_NAME, APP_TAGLINE, DEMO_ACCOUNT } from '../lib/constants';
import { clamp, getFirstName } from '../lib/dateUtils';
import {
  BTN_PRIMARY,
  FIELD_ERROR,
  INPUT,
  INPUT_ERROR,
  LABEL,
} from '../lib/ui';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const STRENGTH_BARS = ['bg-error', 'bg-error', 'bg-warning', 'bg-primary-container', 'bg-tertiary'];
const STRENGTH_TEXT = ['', 'text-error', 'text-warning', 'text-primary', 'text-tertiary'];

function scorePassword(password) {
  if (!password) return { score: 0, label: '', tone: 0 };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;
  const score = clamp(points, 1, 4);
  return { score, label: STRENGTH_LABELS[score], tone: score };
}

function getDestination(location) {
  const from = location.state?.from;
  if (!from) return '/dashboard';
  if (typeof from === 'string') return from;
  return `${from.pathname || '/dashboard'}${from.search || ''}${from.hash || ''}`;
}

const FEATURES = [
  {
    icon: 'calendar_today',
    tone: 'primary',
    title: 'Time-block with intent',
    text: 'Lay out your day in focused blocks and adjust in a drag.',
  },
  {
    icon: 'timer',
    tone: 'secondary',
    title: 'Protect deep work',
    text: 'Run focus sessions that log straight into your daily score.',
  },
  {
    icon: 'auto_awesome',
    tone: 'tertiary',
    title: 'Ask AI about any block',
    text: 'Get a clear summary of your activity and notes in seconds.',
  },
];

const FEATURE_TONES = {
  primary: 'bg-primary/12 text-primary',
  secondary: 'bg-secondary/12 text-secondary',
  tertiary: 'bg-tertiary/12 text-tertiary',
};

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className={FIELD_ERROR} role="alert">
      {children}
    </p>
  );
}

function BrandMark({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className="dt-icon-tile flex h-10 w-10 items-center justify-center rounded-[12px] bg-gradient-to-br from-primary-container to-secondary-container text-white">
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          bolt
        </span>
      </span>
      <div className="flex flex-col">
        <span className="font-display text-[19px] font-bold leading-tight tracking-tight text-on-surface">
          {APP_NAME}
        </span>
        {!compact ? (
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
            {APP_TAGLINE}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('signin');
  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    remember: true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const isSignIn = mode === 'signin';
  const strength = scorePassword(values.password);

  const setField = (field, value) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFormError('');
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const switchMode = (nextMode) => {
    if (submitting || nextMode === mode) return;
    setMode(nextMode);
    setErrors({});
    setFormError('');
    setShowPassword(false);
    setShowConfirm(false);
    setValues((previous) => ({
      ...previous,
      password: '',
      confirm: '',
      ...(nextMode === 'signup' ? { name: '' } : {}),
    }));
  };

  const finishLogin = (user) => {
    toast.success(`Welcome back, ${getFirstName(user.name)}!`);
    navigate(getDestination(location), { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    const email = values.email.trim();

    if (!EMAIL_PATTERN.test(email)) nextErrors.email = 'Enter a valid email address.';

    if (isSignIn) {
      if (!values.password) nextErrors.password = 'Enter your password.';
    } else {
      if (values.name.trim().length < 2) nextErrors.name = 'Enter your full name.';
      if (values.password.length < 8) nextErrors.password = 'Use at least 8 characters.';
      else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
        nextErrors.password = 'Include at least one letter and one number.';
      }
      if (!values.confirm) nextErrors.confirm = 'Confirm your password.';
      else if (values.confirm !== values.password) nextErrors.confirm = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const user = isSignIn
        ? await login(email, values.password, values.remember)
        : await register({ name: values.name, email, password: values.password });
      setSubmitting(false);
      finishLogin(user);
    } catch (error) {
      setFormError(error?.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    if (submitting) return;
    setMode('signin');
    setErrors({});
    setFormError('');
    setValues((previous) => ({
      ...previous,
      email: DEMO_ACCOUNT.email,
      password: DEMO_ACCOUNT.password,
      remember: true,
    }));
    setSubmitting(true);

    try {
      const user = await login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password, true);
      setSubmitting(false);
      finishLogin(user);
    } catch (error) {
      setFormError(error?.message || 'Could not open the demo workspace. Please try again.');
      setSubmitting(false);
    }
  };

  const emailError = errors.email;
  const passwordError = errors.password;

  return (
    <div className="dt-app-bg relative flex min-h-screen overflow-hidden bg-surface font-body text-on-surface antialiased">
      {/* Ambient background */}
      <div
        className="pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-primary-container/20 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-48 -right-32 h-[36rem] w-[36rem] rounded-full bg-secondary-container/20 blur-[130px]"
        aria-hidden="true"
      />
      <div className="dt-grid-bg pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />

      <div className="relative z-10 mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* Brand & product narrative */}
        <section className="hidden flex-col justify-between gap-10 px-10 py-10 lg:flex xl:px-14 xl:py-12">
          <BrandMark />

          <div className="flex max-w-xl flex-col gap-7">
            <div className="flex flex-col gap-4">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low/70 px-3 py-1.5 text-[11px] font-medium tracking-wide text-on-surface-variant backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-tertiary" />
                </span>
                Your day, engineered
              </span>
              <h1 className="font-display text-display-lg text-on-surface">
                Design your day.
                <span className="block bg-gradient-to-r from-primary via-secondary to-tertiary bg-clip-text text-transparent">
                  Measure what matters.
                </span>
              </h1>
              <p className="max-w-lg font-body text-body-lg text-on-surface-variant">
                DayTrack turns intentions into time blocks, focus sessions into evidence, and every
                evening into a clearer plan for tomorrow.
              </p>
            </div>

            <ul className="flex flex-col gap-3">
              {FEATURES.map((feature) => (
                <li
                  key={feature.title}
                  className="flex items-start gap-3.5 rounded-xl border border-outline-variant/70 bg-surface-container-low/50 p-3 backdrop-blur-sm"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      FEATURE_TONES[feature.tone]
                    }`}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[19px]">{feature.icon}</span>
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="font-title text-title-md text-on-surface">{feature.title}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {feature.text}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            {/* Product preview card */}
            <div className="dt-card max-w-md rounded-2xl border border-outline-variant bg-surface-container-low/80 p-5 backdrop-blur">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-label text-label-md text-on-surface-variant">Example day snapshot</p>
                  <p className="mt-0.5 font-headline text-headline-md text-on-surface">Strong Day · 80%</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-tertiary/25 bg-tertiary/12 text-tertiary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    insights
                  </span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  { label: 'Goals', value: '6 / 8', bar: '75%', tone: 'bg-primary-container' },
                  { label: 'Focus', value: '4h 20m', bar: '72%', tone: 'bg-tertiary-container' },
                  { label: 'Utilization', value: '89%', bar: '89%', tone: 'bg-secondary-container' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-outline-variant bg-surface-container p-3">
                    <p className="font-label text-label-sm text-on-surface-variant">{stat.label}</p>
                    <p className="mt-1 font-headline text-title-lg tabular-nums text-on-surface">
                      {stat.value}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-container-highest">
                      <div className={`h-full rounded-full ${stat.tone}`} style={{ width: stat.bar }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 font-body text-body-sm text-on-surface-variant">
                Illustrative preview — your live goals, timetable, focus sessions, and reports load
                from Firebase after sign-in.
              </p>
            </div>
          </div>

          <p className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
              cloud_done
            </span>
            Cloud-synced by design — your workspace follows your account.
          </p>
        </section>

        {/* Auth panel */}
        <section className="flex flex-col items-center justify-center px-4 py-8 sm:px-8 lg:px-10">
          <div className="mb-6 lg:hidden">
            <BrandMark />
          </div>

          <div className="dt-card dt-slide-up w-full max-w-[430px] rounded-2xl border border-outline-variant bg-surface-container-low/95 p-6 backdrop-blur sm:p-8">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="dt-segmented grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                role="tab"
                id="tab-signin"
                aria-selected={isSignIn}
                aria-controls="auth-panel"
                disabled={submitting}
                onClick={() => switchMode('signin')}
                className={`rounded-[9px] px-3 py-2 font-label text-label-lg transition-all duration-150 disabled:opacity-60 ${
                  isSignIn
                    ? 'dt-segmented-active font-semibold text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                id="tab-signup"
                aria-selected={!isSignIn}
                aria-controls="auth-panel"
                disabled={submitting}
                onClick={() => switchMode('signup')}
                className={`rounded-[9px] px-3 py-2 font-label text-label-lg transition-all duration-150 disabled:opacity-60 ${
                  !isSignIn
                    ? 'dt-segmented-active font-semibold text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Create account
              </button>
            </div>

            <div className="mt-6">
              <h2 className="font-headline text-headline-md text-on-surface">
                {isSignIn ? 'Welcome back' : 'Start your first tracked day'}
              </h2>
              <p className="mt-1.5 font-body text-body-md text-on-surface-variant">
                {isSignIn
                  ? 'Sign in to pick up your goals, timetable, and focus streak.'
                  : 'Create your account and sync your workspace across devices. It takes less than a minute.'}
              </p>
            </div>

            {isSignIn ? (
              <div className="mt-5 rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 to-secondary/[0.04] p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary" aria-hidden="true">
                    <span className="material-symbols-outlined text-[18px]">bolt</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-label text-label-md font-semibold text-on-surface">Explore the demo workspace</p>
                    <p className="mt-1 break-all font-mono text-[11px] leading-4 text-on-surface-variant">
                      {DEMO_ACCOUNT.email} · {DEMO_ACCOUNT.password}
                    </p>
                    <button
                      type="button"
                      onClick={handleDemoLogin}
                      disabled={submitting}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-surface-container-low/80 px-3 py-1.5 font-label text-label-md font-semibold text-primary transition-colors hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                      Continue with demo
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            <form
              id="auth-panel"
              role="tabpanel"
              aria-labelledby={isSignIn ? 'tab-signin' : 'tab-signup'}
              noValidate
              onSubmit={handleSubmit}
              className="mt-5 flex flex-col gap-4"
            >
              {formError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-error/25 bg-error/10 px-3 py-2.5 font-body text-body-sm text-error"
                >
                  <span className="material-symbols-outlined mt-0.5 text-[18px]" aria-hidden="true">
                    error
                  </span>
                  <span>{formError}</span>
                </div>
              ) : null}

              {!isSignIn ? (
                <div>
                  <label htmlFor="auth-name" className={LABEL}>
                    Full name
                  </label>
                  <div className="relative">
                    <span
                      className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      person
                    </span>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      placeholder="Jordan Lee"
                      value={values.name}
                      onChange={(event) => setField('name', event.target.value)}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'auth-name-error' : undefined}
                      className={`${INPUT} pl-10 ${errors.name ? INPUT_ERROR : ''}`}
                    />
                  </div>
                  <FieldError id="auth-name-error">{errors.name}</FieldError>
                </div>
              ) : null}

              <div>
                <label htmlFor="auth-email" className={LABEL}>
                  Email address
                </label>
                <div className="relative">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck="false"
                    placeholder="you@example.com"
                    value={values.email}
                    onChange={(event) => setField('email', event.target.value)}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'auth-email-error' : undefined}
                    className={`${INPUT} pl-10 ${emailError ? INPUT_ERROR : ''}`}
                  />
                </div>
                <FieldError id="auth-email-error">{emailError}</FieldError>
              </div>

              <div>
                <label htmlFor="auth-password" className={LABEL}>
                  Password
                </label>
                <div className="relative">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignIn ? 'current-password' : 'new-password'}
                    placeholder={isSignIn ? 'Enter your password' : 'At least 8 characters'}
                    value={values.password}
                    onChange={(event) => setField('password', event.target.value)}
                    aria-invalid={Boolean(passwordError)}
                    aria-describedby={
                      passwordError
                        ? 'auth-password-error'
                        : !isSignIn
                          ? 'auth-password-hint'
                          : undefined
                    }
                    className={`${INPUT} pl-10 pr-11 ${passwordError ? INPUT_ERROR : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <FieldError id="auth-password-error">{passwordError}</FieldError>

                {!isSignIn && values.password ? (
                  <div className="mt-2" aria-live="polite">
                    <div className="flex items-center gap-2">
                      <div className="flex flex-1 gap-1">
                        {[1, 2, 3, 4].map((bar) => (
                          <span
                            key={bar}
                            className={`h-1 flex-1 rounded-full ${
                              bar <= strength.score ? STRENGTH_BARS[strength.tone] : 'bg-surface-container-highest'
                            }`}
                          />
                        ))}
                      </div>
                      <span className={`font-label text-label-sm ${STRENGTH_TEXT[strength.tone]}`}>
                        {strength.label}
                      </span>
                    </div>
                  </div>
                ) : null}

                {!isSignIn && !passwordError ? (
                  <p id="auth-password-hint" className="mt-1.5 font-body text-body-sm text-on-surface-variant">
                    Use 8+ characters with at least one letter and one number.
                  </p>
                ) : null}
              </div>

              {!isSignIn ? (
                <div>
                  <label htmlFor="auth-confirm" className={LABEL}>
                    Confirm password
                  </label>
                  <div className="relative">
                    <span
                      className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      lock_reset
                    </span>
                    <input
                      id="auth-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={values.confirm}
                      onChange={(event) => setField('confirm', event.target.value)}
                      aria-invalid={Boolean(errors.confirm)}
                      aria-describedby={errors.confirm ? 'auth-confirm-error' : undefined}
                      className={`${INPUT} pl-10 pr-11 ${errors.confirm ? INPUT_ERROR : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((visible) => !visible)}
                      aria-label={showConfirm ? 'Hide password confirmation' : 'Show password confirmation'}
                      aria-pressed={showConfirm}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {showConfirm ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  <FieldError id="auth-confirm-error">{errors.confirm}</FieldError>
                </div>
              ) : (
                <label className="flex w-fit cursor-pointer items-center gap-2 font-body text-body-sm text-on-surface-variant">
                  <input
                    type="checkbox"
                    checked={values.remember}
                    onChange={(event) => setField('remember', event.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded accent-primary-container"
                  />
                  Keep me signed in on this device
                </label>
              )}

              <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full py-2.5`}>
                {submitting ? (
                  <>
                    <span className="material-symbols-outlined dt-spin text-[18px]" aria-hidden="true">
                      progress_activity
                    </span>
                    {isSignIn ? 'Signing in…' : 'Creating account…'}
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {isSignIn ? 'login' : 'person_add'}
                    </span>
                    {isSignIn ? 'Sign in to DayTrack' : 'Create my workspace'}
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 border-t border-outline-variant pt-4 font-body text-body-sm text-on-surface-variant">
              <span className="material-symbols-outlined mt-0.5 text-[16px] text-tertiary" aria-hidden="true">
                shield
              </span>
              <p>
                Your workspace is synced securely with Firebase and protected by per-user security
                rules. Sign-in credentials are managed by Firebase Authentication and never stored
                in this browser.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center font-body text-body-sm text-on-surface-variant">
            © {new Date().getFullYear()} {APP_NAME} · Built for focused work
          </p>
        </section>
      </div>
    </div>
  );
}
