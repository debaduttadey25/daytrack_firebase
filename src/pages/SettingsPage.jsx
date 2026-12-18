import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Avatar from '../components/ui/Avatar';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import PageHeader from '../components/ui/PageHeader';
import { useAuth } from '../context/auth-context';
import { useAppData } from '../context/data-context';
import { useTheme } from '../context/theme-context';
import { useTimer } from '../context/timer-context';
import {
  APP_NAME,
  APP_TAGLINE,
  DEFAULT_SETTINGS,
  DEMO_ACCOUNT,
  NAV_ITEMS,
  isDemoAccountEmail,
} from '../lib/constants';
import {
  clamp,
  formatDuration,
  formatShortDate,
  fromDateKey,
} from '../lib/dateUtils';
import {
  BTN_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  FIELD_ERROR,
  INPUT,
  INPUT_ERROR,
  LABEL,
  TILE,
  TONE_BUBBLE,
} from '../lib/ui';

const THEME_OPTIONS = [
  {
    value: 'dark',
    label: 'Dark',
    icon: 'dark_mode',
    description: 'Navy surfaces with blue, purple, and teal accents.',
  },
  {
    value: 'light',
    label: 'Light',
    icon: 'light_mode',
    description: 'Bright surfaces for well-lit rooms and daytime work.',
  },
  {
    value: 'system',
    label: 'System',
    icon: 'brightness_auto',
    description: 'Follow your device appearance automatically.',
  },
];

const TARGET_PRESETS = [120, 240, 360, 480];

function SettingsCard({ icon, tone = 'primary', title, description, children }) {
  return (
    <section className={`${CARD} flex flex-col gap-5 p-5`}>
      <header className="flex items-start gap-3.5">
        <span
          className={`dt-icon-tile mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${
            TONE_BUBBLE[tone] || TONE_BUBBLE.primary
          }`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </span>
        <div className="min-w-0">
          <h3 className="font-headline text-title-lg text-on-surface">{title}</h3>
          {description ? (
            <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">{description}</p>
          ) : null}
        </div>
      </header>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const {
    data,
    todayKey,
    updateSettings,
    resetData,
    syncing,
    lastSyncedAt,
    saveError,
  } = useAppData();
  const timer = useTimer();

  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  const isDemoUser = isDemoAccountEmail(user?.email);

  /* ------------------------------- Profile ------------------------------- */
  const [profile, setProfile] = useState({
    name: user?.name || '',
    role: user?.role || '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  /* ----------------------------- Focus target ---------------------------- */
  const [targetMin, setTargetMin] = useState(Number(settings.dailyFocusTargetMin) || 360);

  /* -------------------------------- Reset -------------------------------- */
  const [resetOpen, setResetOpen] = useState(false);

  const storageSummary = useMemo(
    () => ({
      goals: data.goals.length,
      blocks: data.blocks.length,
      sessions: data.focusSessions.length,
      reflections: Object.keys(data.reflections || {}).length,
    }),
    [data],
  );

  const displayTheme = resolvedTheme === 'light' ? 'Light' : 'Dark';
  const targetDirty = clamp(Math.round(Number(targetMin) || 360), 30, 720) !== Number(settings.dailyFocusTargetMin);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    if (savingProfile) return;

    const nextErrors = {};
    const name = profile.name.trim();
    const role = profile.role.trim();

    if (name.length < 2) nextErrors.name = 'Name must be at least 2 characters.';
    else if (name.length > 80) nextErrors.name = 'Keep your name under 80 characters.';
    if (role.length > 60) nextErrors.role = 'Keep your role under 60 characters.';

    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      return;
    }

    setSavingProfile(true);
    setProfileError('');
    try {
      const updated = await updateProfile({ name, role });
      setProfile({ name: updated.name, role: updated.role });
      toast.success('Profile updated');
    } catch (error) {
      setProfileError(error?.message || 'Could not update your profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      toast.success('Signed out securely');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error?.message || 'Could not sign out. Please try again.');
    }
  };

  const syncStatusLabel = syncing
    ? 'Saving changes to Cloud Firestore…'
    : saveError
      ? saveError
      : lastSyncedAt
        ? `Synced to Cloud Firestore · ${new Date(lastSyncedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        : 'Connected to Cloud Firestore';

  const handleThemeChange = (nextTheme) => {
    if (nextTheme === theme) return;
    setTheme(nextTheme);
    const label = THEME_OPTIONS.find((option) => option.value === nextTheme)?.label || nextTheme;
    toast.success(`Appearance set to ${label}`);
  };

  const handleFocusTargetSave = () => {
    const safeTarget = clamp(Math.round(Number(targetMin) || 360), 30, 720);
    updateSettings({ dailyFocusTargetMin: safeTarget });
    setTargetMin(safeTarget);
    toast.success(`Daily focus target set to ${formatDuration(safeTarget)}`);
  };

  const handleNotificationsToggle = () => {
    const next = !settings.notificationsEnabled;
    updateSettings({ notificationsEnabled: next });
    toast.success(next ? 'Notifications turned on' : 'Notifications muted');
  };

  const handlePlanChange = (plan) => {
    if ((settings.plan || 'free') === plan) return;
    updateSettings({ plan });
    toast.success(
      plan === 'pro'
        ? 'Pro plan enabled — unlimited saved AI chats'
        : 'Free plan enabled — up to 4 saved AI chats per day',
    );
  };

  const handleExport = () => {
    try {
      const payload = {
        app: APP_NAME,
        exportedAt: new Date().toISOString(),
        data,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `daytrack-export-${todayKey}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Backup exported as JSON');
    } catch {
      toast.error('Your browser blocked the export. Please try again.');
    }
  };

  const handleConfirmReset = () => {
    resetData();
    timer.reset();
    setTargetMin(Number(DEFAULT_SETTINGS.dailyFocusTargetMin) || 360);
    setResetOpen(false);
    toast.success(isDemoUser ? 'Demo workspace restored' : 'Workspace data cleared');
  };

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Tune your workspace, targets, and appearance. Changes sync to your account automatically."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-tertiary/30 bg-tertiary/10 px-3 py-1.5 font-label text-label-sm text-tertiary">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              cloud_done
            </span>
            Cloud synced · {displayTheme} theme active
          </span>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Left column */}
        <div className="flex flex-col gap-6 xl:col-span-7">
          {/* Profile */}
          <SettingsCard
            icon="manage_accounts"
            tone="primary"
            title="Profile"
            description="Shown across your workspace and greeting."
          >
            <form noValidate onSubmit={handleProfileSubmit} className="flex flex-col gap-4">
              <div className={`${TILE} flex items-center gap-4 p-4`}>
                <Avatar name={profile.name || user?.name || 'DayTrack User'} size="xl" />
                <div className="min-w-0">
                  <p className="truncate font-headline text-title-lg text-on-surface">
                    {profile.name || user?.name || 'DayTrack User'}
                  </p>
                  <p className="truncate font-body text-body-sm text-on-surface-variant">
                    {profile.role || user?.role || 'Productivity Enthusiast'}
                  </p>
                  <p className="mt-1.5 inline-flex max-w-full truncate rounded-md border border-outline-variant/70 bg-surface-container-lowest/60 px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                    {user?.email}
                  </p>
                </div>
              </div>

              {profileError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[12px] border border-error/30 bg-error/10 px-3.5 py-2.5 font-body text-body-sm text-error"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    error
                  </span>
                  <span>{profileError}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="settings-name" className={LABEL}>
                    Full name <span className="text-error">*</span>
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={profile.name}
                    onChange={(event) => {
                      setProfile((previous) => ({ ...previous, name: event.target.value }));
                      setProfileError('');
                      if (profileErrors.name) {
                        setProfileErrors((previous) => {
                          const next = { ...previous };
                          delete next.name;
                          return next;
                        });
                      }
                    }}
                    aria-invalid={Boolean(profileErrors.name)}
                    aria-describedby={profileErrors.name ? 'settings-name-error' : undefined}
                    className={`${INPUT} ${profileErrors.name ? INPUT_ERROR : ''}`}
                  />
                  {profileErrors.name ? (
                    <p id="settings-name-error" className={FIELD_ERROR}>
                      {profileErrors.name}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label htmlFor="settings-role" className={LABEL}>
                    Role or title
                  </label>
                  <input
                    id="settings-role"
                    type="text"
                    autoComplete="organization-title"
                    maxLength={60}
                    placeholder="Product Engineer"
                    value={profile.role}
                    onChange={(event) => {
                      setProfile((previous) => ({ ...previous, role: event.target.value }));
                      if (profileErrors.role) {
                        setProfileErrors((previous) => {
                          const next = { ...previous };
                          delete next.role;
                          return next;
                        });
                      }
                    }}
                    aria-invalid={Boolean(profileErrors.role)}
                    aria-describedby={profileErrors.role ? 'settings-role-error' : undefined}
                    className={`${INPUT} ${profileErrors.role ? INPUT_ERROR : ''}`}
                  />
                  {profileErrors.role ? (
                    <p id="settings-role-error" className={FIELD_ERROR}>
                      {profileErrors.role}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="settings-email" className={LABEL}>
                  Email address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={user?.email || ''}
                  readOnly
                  disabled
                  className={`${INPUT} cursor-not-allowed opacity-70`}
                />
                <p className="mt-1.5 font-body text-body-sm text-on-surface-variant">
                  Your email is your sign-in ID and cannot be changed here.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={handleSignOut} className={BTN_SECONDARY}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    logout
                  </span>
                  Sign Out
                </button>
                <button type="submit" disabled={savingProfile} className={BTN_PRIMARY}>
                  <span
                    className={`material-symbols-outlined text-[18px] ${savingProfile ? 'dt-spin' : ''}`}
                    aria-hidden="true"
                  >
                    {savingProfile ? 'progress_activity' : 'save'}
                  </span>
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </button>
              </div>
            </form>
          </SettingsCard>

          {/* Daily focus target */}
          <SettingsCard
            icon="timelapse"
            tone="tertiary"
            title="Daily Focus Target"
            description="Focus minutes needed to hit 100% of your daily focus goal."
          >
            <div className={`${TILE} p-4`}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-label text-label-sm uppercase tracking-[0.16em] text-on-surface-variant">
                    Current target
                  </p>
                  <p className="mt-1 font-display text-[30px] font-bold leading-none tracking-tight tabular-nums text-tertiary">
                    {formatDuration(settings.dailyFocusTargetMin)}
                  </p>
                </div>
                <p className="rounded-full border border-outline-variant/80 bg-surface-container-lowest/60 px-2.5 py-1 font-body text-body-sm tabular-nums text-on-surface-variant">
                  {formatDuration(targetMin)} selected · {clamp(Math.round((Number(targetMin) || 0) / 60) * 10, 0, 100) / 10}h per day
                </p>
              </div>

              <div className="mt-5">
                <label htmlFor="settings-target-range" className="sr-only">
                  Daily focus target in minutes
                </label>
                <input
                  id="settings-target-range"
                  type="range"
                  min={30}
                  max={720}
                  step={15}
                  value={clamp(Number(targetMin) || 360, 30, 720)}
                  onChange={(event) => setTargetMin(Number(event.target.value))}
                  className="h-2 w-full cursor-pointer accent-primary-container"
                  aria-valuetext={`${formatDuration(targetMin)} per day`}
                />
                <div className="mt-2 flex justify-between font-mono text-[10px] tabular-nums text-on-surface-variant">
                  <span>30m</span>
                  <span>4h</span>
                  <span>8h</span>
                  <span>12h</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {TARGET_PRESETS.map((minutes) => {
                  const active = Number(targetMin) === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setTargetMin(minutes)}
                      aria-pressed={active}
                      className={`rounded-[9px] border px-3 py-1.5 font-mono text-mono-md tabular-nums transition-colors duration-150 ${
                        active
                          ? 'border-primary/50 bg-primary/15 font-semibold text-primary'
                          : 'border-outline-variant bg-surface-container-high text-on-surface-variant hover:border-outline hover:text-on-surface'
                      }`}
                    >
                      {formatDuration(minutes)}
                    </button>
                  );
                })}
                <div className="ml-auto flex items-center gap-2">
                  <label htmlFor="settings-target-number" className="font-body text-body-sm text-on-surface-variant">
                    Minutes
                  </label>
                  <input
                    id="settings-target-number"
                    type="number"
                    min={30}
                    max={720}
                    step={15}
                    value={Number(targetMin) || ''}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) setTargetMin(clamp(next, 30, 720));
                    }}
                    className={`${INPUT} w-24 py-1.5 text-right font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleFocusTargetSave}
                disabled={!targetDirty}
                className={BTN_PRIMARY}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check
                </span>
                Save Target
              </button>
            </div>
          </SettingsCard>

          {/* Data */}
          <SettingsCard
            icon="database"
            tone="primary"
            title="Data & Storage"
            description="Your workspace is stored in Cloud Firestore and synced across your signed-in devices."
          >
            <p
              aria-live="polite"
              className={`flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 font-body text-body-sm ${
                saveError
                  ? 'border-error/30 bg-error/10 text-error'
                  : 'border-outline-variant/80 bg-surface-container/65 text-on-surface-variant'
              }`}
            >
              <span
                className={`material-symbols-outlined mt-0.5 text-[18px] ${
                  saveError ? 'text-error' : syncing ? 'dt-spin text-primary' : 'text-tertiary'
                }`}
                aria-hidden="true"
              >
                {saveError ? 'cloud_off' : syncing ? 'sync' : 'cloud_done'}
              </span>
              <span>{syncStatusLabel}</span>
            </p>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Goals', value: storageSummary.goals },
                { label: 'Time blocks', value: storageSummary.blocks },
                { label: 'Focus sessions', value: storageSummary.sessions },
                { label: 'Reflections', value: storageSummary.reflections },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`${TILE} p-3 text-center`}
                >
                  <dt className="font-label text-label-sm text-on-surface-variant">{item.label}</dt>
                  <dd className="mt-1 font-headline text-headline-md tabular-nums text-on-surface">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={handleExport} className={BTN_SECONDARY}>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  download
                </span>
                Export JSON Backup
              </button>
              <button type="button" onClick={() => setResetOpen(true)} className={BTN_DANGER}>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {isDemoUser ? 'restart_alt' : 'delete_sweep'}
                </span>
                {isDemoUser ? 'Reset Demo Data' : 'Clear Workspace Data'}
              </button>
            </div>

            <p className="font-body text-body-sm text-on-surface-variant">
              The exported file includes your goals, timetable blocks, focus sessions, reflections, and
              settings. Passwords and account credentials are never included.
            </p>
          </SettingsCard>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-6 xl:col-span-5">
          {/* Appearance */}
          <SettingsCard
            icon="palette"
            tone="secondary"
            title="Appearance"
            description="Choose how DayTrack looks on this device."
          >
            <div role="radiogroup" aria-label="Theme" className="flex flex-col gap-2.5">
              {THEME_OPTIONS.map((option) => {
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleThemeChange(option.value)}
                    className={`flex items-start gap-3.5 rounded-[14px] border p-4 text-left transition-all duration-150 ${
                      active
                        ? 'border-primary/50 bg-primary/10 ring-1 ring-primary/20'
                        : 'border-outline-variant/80 bg-surface-container/65 hover:border-primary/35 hover:bg-surface-container-high/70'
                    }`}
                  >
                    <span
                      className={`dt-icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                        active ? 'bg-primary/20 text-primary' : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[20px]">{option.icon}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-lg font-semibold text-on-surface">
                          {option.label}
                        </span>
                        {active ? (
                          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                            check_circle
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block font-body text-body-sm text-on-surface-variant">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {theme === 'system' ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                Currently following your device: <span className="text-on-surface">{displayTheme}</span>.
              </p>
            ) : null}
          </SettingsCard>

          {/* Notifications */}
          <SettingsCard
            icon="notifications"
            tone="warning"
            title="Notifications"
            description="In-app nudges about open goals, missed blocks, and focus progress."
          >
            <div className={`${TILE} flex items-center justify-between gap-4 p-4`}>
              <div className="min-w-0">
                <p id="notifications-label" className="font-label text-label-lg font-medium text-on-surface">
                  In-app notifications
                </p>
                <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                  {settings.notificationsEnabled
                    ? 'Shown in the header bell and updated as your day changes.'
                    : 'Muted — the bell will stay quiet.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.notificationsEnabled}
                aria-labelledby="notifications-label"
                onClick={handleNotificationsToggle}
                className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  settings.notificationsEnabled
                    ? 'border-primary/50 bg-primary-container'
                    : 'border-outline-variant bg-surface-container-highest'
                }`}
              >
                <span
                  className={`absolute left-[2px] top-1/2 h-4.5 w-4.5 -translate-y-1/2 rounded-full shadow-sm transition-transform duration-150 ${
                    settings.notificationsEnabled
                      ? 'translate-x-[20px] bg-white'
                      : 'translate-x-0 bg-on-surface-variant'
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </SettingsCard>

          {/* Plan */}
          <SettingsCard
            icon="workspace_premium"
            tone="tertiary"
            title="Plan & AI"
            description="Free accounts can save up to 4 AI chats per day. Pro saves unlimited chats."
          >
            <div role="radiogroup" aria-label="Workspace plan" className="flex flex-col gap-2.5">
              {[
                {
                  value: 'free',
                  label: 'Free',
                  icon: 'person',
                  description: 'Up to 4 saved AI chats per day.',
                },
                {
                  value: 'pro',
                  label: 'Pro',
                  icon: 'workspace_premium',
                  description: 'Unlimited saved AI chats every day.',
                },
              ].map((option) => {
                const active = settings.plan === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handlePlanChange(option.value)}
                    className={`flex items-start gap-3.5 rounded-[14px] border p-4 text-left transition-all duration-150 ${
                      active
                        ? option.value === 'pro'
                          ? 'border-tertiary/45 bg-tertiary/10 ring-1 ring-tertiary/20'
                          : 'border-primary/50 bg-primary/10 ring-1 ring-primary/20'
                        : 'border-outline-variant/80 bg-surface-container/65 hover:border-primary/35 hover:bg-surface-container-high/70'
                    }`}
                  >
                    <span
                      className={`dt-icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                        active
                          ? option.value === 'pro'
                            ? 'bg-tertiary/20 text-tertiary'
                            : 'bg-primary/20 text-primary'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[20px]">{option.icon}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-lg font-semibold text-on-surface">
                          {option.label}
                        </span>
                        {active ? (
                          <span
                            className="material-symbols-outlined text-[18px] text-primary"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block font-body text-body-sm text-on-surface-variant">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </SettingsCard>

          {/* About */}
          <SettingsCard
            icon="info"
            tone="primary"
            title="About DayTrack"
            description="Plan with intent, focus deeply, and review honestly."
          >
            <dl className={`${TILE} flex flex-col divide-y divide-outline-variant/70 text-body-sm`}>
              {[
                { label: 'App', value: `${APP_NAME} · ${APP_TAGLINE}` },
                { label: 'Version', value: '1.0.0' },
                { label: 'Data location', value: 'Cloud Firestore (Firebase)' },
                { label: 'Authentication', value: 'Firebase Authentication' },
                { label: 'Workspace date', value: formatShortDate(fromDateKey(todayKey)) },
                { label: 'Demo account', value: DEMO_ACCOUNT.email },
                { label: 'Navigation pages', value: `${NAV_ITEMS.length} sections` },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="font-label text-label-md text-on-surface-variant">{row.label}</dt>
                  <dd className="min-w-0 truncate text-right font-body text-body-sm text-on-surface">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="font-body text-body-sm text-on-surface-variant">
              Your workspace is stored in your Firebase account and protected by per-user Firestore
              security rules. Keep a JSON backup if you plan to reset your data.
            </p>
          </SettingsCard>
        </div>
      </div>

      {resetOpen ? (
        <ConfirmDialog
          open
          title={isDemoUser ? 'Reset workspace to demo data?' : 'Clear all workspace data?'}
          description={
            isDemoUser
              ? 'This replaces all goals, timetable blocks, focus sessions, reflections, and settings in the demo workspace with the original sample data. Export a backup first if you want to keep your changes.'
              : 'This removes all goals, timetable blocks, focus sessions, reflections, and settings from your Cloud Firestore workspace and resets your preferences to defaults. Your sign-in account stays active. Export a backup first if you want to keep your data.'
          }
          confirmLabel={isDemoUser ? 'Reset Data' : 'Clear Data'}
          cancelLabel="Cancel"
          onConfirm={handleConfirmReset}
          onCancel={() => setResetOpen(false)}
        />
      ) : null}
    </div>
  );
}
