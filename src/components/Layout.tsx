import { ReactNode, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Clock,
  Droplets,
  Dumbbell,
  History,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { ActiveSessionProfile, PageId, UserRole } from '../types/ergobreak';
import { formatSecondsClock } from '../utils/sound';
import { ConfirmDialog } from './ConfirmDialog';

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

interface LayoutProps {
  profile: ActiveSessionProfile;
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  onSwitchRole: () => void;
  sessionSeconds: number;
  sessionStatus: 'idle' | 'running' | 'paused';
  breakSecondsLeft: number;
  breakDue: boolean;
  breakDueReason: string;
  suggestedBreakMinutes: number;
  suggestedActivityTitle: string;
  onTakeBreakFromBanner: () => void;
  onSnoozeBreakFromBanner: () => void;
  onDismissBreakBanner: () => void;
  toastMessage: string | null;
  onDismissToast: () => void;
  children: ReactNode;
}

const ROLE_NAV_GROUPS: Record<UserRole, NavGroup[]> = {
  student: [
    {
      heading: 'Workspace',
      items: [
        { id: 'student-dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'session-tracker', label: 'Study Sessions', icon: Timer },
      ],
    },
    {
      heading: 'Wellness Habits',
      items: [
        { id: 'break-reminders', label: 'Break Reminders', icon: Clock },
        { id: 'wellness-library', label: 'Stretching Library', icon: Dumbbell },
        { id: 'hydration-tracker', label: 'Hydration Tracker', icon: Droplets },
        { id: 'custom-reminders', label: 'Custom Reminders', icon: Bell },
      ],
    },
    {
      heading: 'Insights & Records',
      items: [
        { id: 'ai-recommendations', label: 'Gemini AI Advisor', icon: Sparkles },
        { id: 'activity-history', label: 'Activity History', icon: History },
      ],
    },
  ],
  faculty: [
    {
      heading: 'Workspace',
      items: [
        { id: 'faculty-dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'session-tracker', label: 'Work Sessions', icon: Timer },
      ],
    },
    {
      heading: 'Wellness Habits',
      items: [
        { id: 'break-reminders', label: 'Break Reminders', icon: Clock },
        { id: 'wellness-library', label: 'Stretching Library', icon: Dumbbell },
        { id: 'hydration-tracker', label: 'Hydration Tracker', icon: Droplets },
        { id: 'custom-reminders', label: 'Custom Reminders', icon: Bell },
      ],
    },
    {
      heading: 'Insights & Records',
      items: [
        { id: 'ai-recommendations', label: 'Gemini AI Advisor', icon: Sparkles },
        { id: 'activity-history', label: 'Activity History', icon: History },
      ],
    },
  ],
  administrator: [
    {
      heading: 'Administration',
      items: [
        { id: 'admin-dashboard', label: 'Admin Overview', icon: ShieldCheck },
        { id: 'account-management', label: 'Account Directory', icon: Users },
        { id: 'wellness-management', label: 'Wellness Library Editor', icon: Activity },
      ],
    },
    {
      heading: 'Library & Records',
      items: [
        { id: 'wellness-library', label: 'Library Preview', icon: Dumbbell },
        { id: 'activity-history', label: 'System Activity Log', icon: History },
      ],
    },
  ],
};

const PAGE_LABELS: Record<PageId, string> = {
  login: 'Workspace Selection',
  'student-dashboard': 'Student Dashboard',
  'faculty-dashboard': 'Faculty Dashboard',
  'session-tracker': 'Session Tracker',
  'break-reminders': 'Break Reminders',
  'wellness-library': 'Stretching & Wellness Library',
  'hydration-tracker': 'Hydration Tracker',
  'custom-reminders': 'Custom Reminders',
  'ai-recommendations': 'Gemini AI Advisor',
  'activity-history': 'Activity History',
  'admin-dashboard': 'Administrator Overview',
  'account-management': 'Account Directory',
  'wellness-management': 'Wellness Library Editor',
};

const ROLE_TITLES: Record<UserRole, string> = {
  student: 'Student Workspace',
  faculty: 'Faculty Workspace',
  administrator: 'Administrator Console',
};

export function Layout({
  profile,
  currentPage,
  onNavigate,
  onSwitchRole,
  sessionSeconds,
  sessionStatus,
  breakSecondsLeft,
  breakDue,
  breakDueReason,
  suggestedBreakMinutes,
  suggestedActivityTitle,
  onTakeBreakFromBanner,
  onSnoozeBreakFromBanner,
  onDismissBreakBanner,
  toastMessage,
  onDismissToast,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmSwitchOpen, setConfirmSwitchOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mobileOpen]);

  const navGroups = ROLE_NAV_GROUPS[profile.role];
  const primaryActionPage: PageId =
    profile.role === 'administrator' ? 'wellness-management' : 'session-tracker';
  const primaryActionLabel =
    profile.role === 'administrator'
      ? 'Manage Activities'
      : sessionStatus === 'running'
        ? `Session · ${formatSecondsClock(sessionSeconds)}`
        : sessionStatus === 'paused'
          ? `Paused · ${formatSecondsClock(sessionSeconds)}`
          : 'Start Session';

  const handleNavClick = (id: PageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const handleRequestSwitch = () => {
    if (profile.role !== 'administrator' && sessionStatus !== 'idle') {
      setMobileOpen(false);
      setConfirmSwitchOpen(true);
      return;
    }
    setMobileOpen(false);
    onSwitchRole();
  };

  const homePage: PageId =
    profile.role === 'student'
      ? 'student-dashboard'
      : profile.role === 'faculty'
        ? 'faculty-dashboard'
        : 'admin-dashboard';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E3E9E5]">
      <div className="px-5 py-4 border-b border-[#E3E9E5] flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleNavClick(homePage)}
          className="flex items-center gap-2.5 text-left cursor-pointer group rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-[#EAF4EF] border border-[#CFE2D7] text-[#236347] flex items-center justify-center transition-colors group-hover:bg-[#DCECE4]">
            <Leaf className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#141F1A] whitespace-nowrap shrink-0">
            ErgoBreak
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3.5 border-b border-[#EEF2F0] bg-[#FAFBF9]">
        <p className="text-xs font-medium text-[#2E7D5B]">{ROLE_TITLES[profile.role]}</p>
        <p className="text-sm font-semibold text-[#141F1A] truncate mt-0.5">
          {profile.displayName}
        </p>
        {profile.department && (
          <p className="text-xs text-[#5A6861] truncate">{profile.department}</p>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Primary Navigation">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-[#75827B]">{group.heading}</p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors duration-150 cursor-pointer text-left ${
                    active
                      ? 'bg-[#E7F3ED] text-[#174631] font-semibold border border-[#C7DFD2]'
                      : 'text-[#43524A] font-medium border border-transparent hover:bg-[#F3F6F4] hover:text-[#141F1A]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#236347]' : 'text-[#6B7770]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#E3E9E5] space-y-3 bg-[#FAFBF9]">
        <p className="text-xs text-[#5A6861] leading-relaxed px-1">
          {profile.role === 'administrator'
            ? 'Server-verified administrator access active.'
            : 'Workspace preview · Sample baseline records remain separated from your entries.'}
        </p>
        <button
          type="button"
          onClick={handleRequestSwitch}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Switch Workspace
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#141F1A] flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#141F1A]/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E3E9E5] px-4 sm:px-8 py-3 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 rounded-lg border border-[#E3E9E5] flex items-center justify-center text-[#37433D] hover:bg-[#F1F5F3] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#5A6861] min-w-0 truncate">
              <span className="hidden sm:inline whitespace-nowrap">{ROLE_TITLES[profile.role]}</span>
              <span className="hidden sm:inline text-[#A2B0A8]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#141F1A] truncate">
                {PAGE_LABELS[currentPage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {profile.role !== 'administrator' && (
              <button
                type="button"
                onClick={() => onNavigate('break-reminders')}
                title="View or adjust break reminder cadence"
                className="hidden md:inline-flex items-center gap-2 text-xs font-medium text-[#43524A] hover:text-[#141F1A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Clock className="w-3.5 h-3.5 text-[#2E7D5B]" aria-hidden="true" />
                <span>Next break</span>
                <span className="font-mono tabular-nums font-semibold text-[#141F1A]">
                  {formatSecondsClock(breakSecondsLeft)}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(primaryActionPage)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums"
            >
              {primaryActionLabel}
            </button>
          </div>
        </header>

        {breakDue && profile.role !== 'administrator' && (
          <div
            role="alert"
            className="bg-[#EAF4EF] border-b border-[#C5E0D2] px-4 sm:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-[#174631]">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Break reminder: Take a {suggestedBreakMinutes}-minute movement &amp; eye-rest pause
                </p>
                <p className="text-xs text-[#236347]">
                  {breakDueReason} · Suggested activity: {suggestedActivityTitle}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onTakeBreakFromBanner}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-md cursor-pointer whitespace-nowrap"
              >
                Take Break ({suggestedBreakMinutes}m)
              </button>
              <button
                type="button"
                onClick={onSnoozeBreakFromBanner}
                className="px-3 py-1.5 text-xs font-medium text-[#174631] bg-white border border-[#B6D9C7] hover:bg-[#F2F8F5] rounded-md cursor-pointer whitespace-nowrap"
              >
                Snooze 5m
              </button>
              <button
                type="button"
                onClick={() => onNavigate('break-reminders')}
                className="px-3 py-1.5 text-xs font-medium text-[#236347] hover:bg-[#D8ECE2] rounded-md cursor-pointer whitespace-nowrap"
              >
                Open Details
              </button>
              <button
                type="button"
                onClick={onDismissBreakBanner}
                className="px-3 py-1.5 text-xs font-medium text-[#43524A] hover:bg-[#D8ECE2] rounded-md cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-white border border-[#C7DFD2] rounded-xl shadow-md px-4 py-3 flex items-center gap-3 text-sm text-[#141F1A]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2E7D5B] shrink-0" aria-hidden="true" />
          <span className="flex-1 text-xs font-medium leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={onDismissToast}
            aria-label="Close notification"
            className="text-[#6B7770] hover:text-[#141F1A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmSwitchOpen}
        title="Leave active session timer?"
        description={`You currently have a ${sessionStatus} study/work session (${formatSecondsClock(sessionSeconds)}). Switching workspaces now will reset this unsaved active timer.`}
        confirmLabel="Discard Timer & Switch"
        tone="warning"
        onConfirm={() => {
          setConfirmSwitchOpen(false);
          onSwitchRole();
        }}
        onCancel={() => setConfirmSwitchOpen(false)}
      />
    </div>
  );
}
