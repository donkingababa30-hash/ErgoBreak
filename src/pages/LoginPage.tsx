import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Leaf,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { LOGIN_HERO_IMAGE } from '../data/sampleData';
import { ActiveSessionProfile, UserRole } from '../types/ergobreak';
import {
  AdminStatusResponse,
  ApiRequestError,
  createServerSession,
  fetchAdminAuthStatus,
} from '../utils/adminApi';

interface LoginPageProps {
  onEnterWorkspace: (
    profile: ActiveSessionProfile,
    token: string,
    options?: { claimedAdminPasscode?: boolean }
  ) => void;
  externalNotice?: string | null;
}

const ROLE_PRESETS: Record<
  UserRole,
  {
    title: string;
    ctaLabel: string;
    subtitle: string;
    sampleName: string;
    sampleDept: string;
    deptLabel: string;
    icon: typeof GraduationCap;
    accessHint: string;
  }
> = {
  student: {
    title: 'Student Workspace',
    ctaLabel: 'Open Student Workspace',
    subtitle: 'Track study blocks, sitting time, hydration, stretches, and AI break tips.',
    sampleName: 'Maya Alvarez',
    sampleDept: 'B.S. Computer Science',
    deptLabel: 'Program / Year (Optional)',
    icon: GraduationCap,
    accessHint: 'Workspace preview',
  },
  faculty: {
    title: 'Faculty Workspace',
    ctaLabel: 'Open Faculty Workspace',
    subtitle: 'Pace lecture prep, grading, research sessions, and movement recovery.',
    sampleName: 'Dr. Elena Rostova',
    sampleDept: 'Department of Information Systems',
    deptLabel: 'Department / Unit (Optional)',
    icon: BookOpen,
    accessHint: 'Workspace preview',
  },
  administrator: {
    title: 'Administrator Console',
    ctaLabel: 'Sign In to Admin Console',
    subtitle: 'Manage campus accounts, wellness library activities, and system usage metrics.',
    sampleName: 'Samuel Reyes',
    sampleDept: 'Campus Wellness & IT Operations',
    deptLabel: 'Unit / Office (Optional)',
    icon: ShieldCheck,
    accessHint: 'Passcode required',
  },
};

export function LoginPage({ onEnterWorkspace, externalNotice }: LoginPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(externalNotice ?? null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    if (externalNotice) {
      setErrorMsg(externalNotice);
    }
  }, [externalNotice]);

  useEffect(() => {
    let active = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (active) setAdminStatus(status);
      })
      .catch(() => {
        // Silent fallback; submission validates server status explicitly
      });
    return () => {
      active = false;
    };
  }, [selectedRole]);

  const activePreset = ROLE_PRESETS[selectedRole];

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setPasscode('');
    setShowPasscode(false);
    setErrorMsg(null);
    setNameError(null);
  };

  const handleFillSample = () => {
    setDisplayName(activePreset.sampleName);
    setDepartment(activePreset.sampleDept);
    setNameError(null);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNameError(null);

    const cleanName = displayName.trim();
    const cleanDept = department.trim();

    if (!cleanName) {
      setNameError('Please enter your name or choose "Fill sample profile" below.');
      return;
    }

    if (selectedRole === 'administrator' && !passcode.trim()) {
      setErrorMsg(
        adminStatus?.adminConfigured
          ? 'Please enter the administrator passcode to access the Administrator Console.'
          : 'Please create an administrator passcode (6+ characters) for first-time setup.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await createServerSession({
        role: selectedRole,
        displayName: cleanName,
        department: cleanDept,
        passcode: selectedRole === 'administrator' ? passcode : undefined,
      });
      onEnterWorkspace(result.profile, result.token, {
        claimedAdminPasscode: result.claimedNow,
      });
    } catch (err: unknown) {
      if (err instanceof ApiRequestError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to verify session with the server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isFirstRunAdminSetup =
    selectedRole === 'administrator' && adminStatus !== null && !adminStatus.adminConfigured;

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#141F1A] flex flex-col">
      <header className="w-full border-b border-[#E3E9E5] bg-white px-5 sm:px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#EAF4EF] border border-[#CFE2D7] text-[#236347] flex items-center justify-center">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[#141F1A] whitespace-nowrap shrink-0">
              ErgoBreak
            </span>
          </div>
          <span className="text-xs font-medium text-[#5A6861] whitespace-nowrap shrink-0">
            SDG 3 · Academic Wellness
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-5xl surface-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Context Column */}
          <div className="lg:col-span-5 bg-[#EAF4EF] flex flex-col border-b lg:border-b-0 lg:border-r border-[#DCE6E0]">
            <div className="h-44 sm:h-52 w-full overflow-hidden bg-[#DCECE4]">
              {!heroImgFailed ? (
                <img
                  src={LOGIN_HERO_IMAGE}
                  alt="Minimalist daylight study desk with laptop, water glass, and indoor plant"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-center text-[#236347]">
                  <p className="text-sm font-medium">ErgoBreak Calm Academic Workspace</p>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#236347]">
                  SDG 3 · Good Health and Well-being
                </p>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#141F1A] text-balance leading-snug">
                  Healthier study and work rhythms for campus life
                </h1>
                <p className="text-sm text-[#3F4E46] leading-relaxed">
                  Pace focused screen sessions, estimate sitting time, take timely movement breaks, log daily hydration, and request non-medical Google Gemini wellness guidance.
                </p>
              </div>

              <div className="border-t border-[#CBE0D4] pt-4 space-y-2.5 text-xs text-[#3F4E46] leading-relaxed">
                <p className="font-semibold text-[#174631]">How workspace access works</p>
                <p>
                  <strong className="text-[#141F1A]">Student &amp; Faculty:</strong> Profile-based workspace preview (no student/faculty password required; checked against disabled directory accounts).
                </p>
                <p>
                  <strong className="text-[#141F1A]">Administrator Console:</strong> Protected by a server-verified passcode and signed administrator session token.
                </p>
              </div>
            </div>
          </div>

          {/* Right Selection & Entry Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-9 flex flex-col justify-center bg-white">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-xl font-semibold text-[#141F1A]">
                    Choose a workspace
                  </h2>
                  <p className="text-sm text-[#5A6861]">
                    Select your role and enter your name to open ErgoBreak.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFillSample}
                  title={`Populate ${activePreset.sampleName} sample profile`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#F2F8F5] hover:bg-[#E5F2EB] border border-[#CFE2D7] rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Fill sample profile
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 rounded-xl"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label="Workspace role">
                {(['student', 'faculty', 'administrator'] as UserRole[]).map((role) => {
                  const preset = ROLE_PRESETS[role];
                  const Icon = preset.icon;
                  const active = selectedRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleRoleSelect(role)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all duration-150 cursor-pointer flex items-start gap-3.5 ${
                        active
                          ? 'bg-[#F2F8F5] border-[#2E7D5B] shadow-[0_1px_2px_rgba(46,125,91,0.08)]'
                          : 'bg-white border-[#E3E9E5] hover:border-[#B9CBC1] hover:bg-[#FAFBF9]'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors mt-0.5 ${
                          active ? 'bg-[#2E7D5B] text-white' : 'bg-[#F1F5F3] text-[#43524A]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#141F1A]">
                            {preset.title}
                          </span>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              role === 'administrator' ? 'text-[#236347]' : 'text-[#6B7770]'
                            }`}
                          >
                            {preset.accessHint}
                          </span>
                        </div>
                        <p className="text-xs text-[#5A6861] leading-relaxed">
                          {preset.subtitle}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-1 transition-colors ${
                          active ? 'border-[#2E7D5B] bg-[#2E7D5B]' : 'border-[#C5D1CA] bg-white'
                        }`}
                      >
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#37433D]">
                    Display name <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    maxLength={60}
                    placeholder={`e.g., ${activePreset.sampleName}`}
                    aria-invalid={Boolean(nameError)}
                    className={`input-field px-3.5 py-2.5 ${
                      nameError ? 'border-[#DC2626]' : ''
                    }`}
                  />
                  {nameError && (
                    <p className="text-[11px] text-[#B91C1C] leading-snug">{nameError}</p>
                  )}
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#37433D]">
                    {activePreset.deptLabel}
                  </span>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    maxLength={80}
                    placeholder={`e.g., ${activePreset.sampleDept}`}
                    className="input-field px-3.5 py-2.5"
                  />
                </label>
              </div>

              {selectedRole === 'administrator' && (
                <div className="bg-[#FAFBF9] border border-[#DCE5DF] rounded-xl p-4 space-y-2">
                  <label className="block space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E563C]">
                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                      {isFirstRunAdminSetup ? (
                        <>
                          Set Administrator Passcode (First-Run Setup){' '}
                          <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                        </>
                      ) : (
                        <>
                          Administrator Passcode{' '}
                          <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                        </>
                      )}
                    </span>
                    <div className="relative">
                      <input
                        type={showPasscode ? 'text' : 'password'}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        maxLength={64}
                        autoComplete={isFirstRunAdminSetup ? 'new-password' : 'current-password'}
                        placeholder={
                          isFirstRunAdminSetup
                            ? 'Create a passcode (6+ characters)'
                            : 'Enter administrator passcode'
                        }
                        className="input-field pl-3.5 pr-10 py-2.5 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((prev) => !prev)}
                        aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        title={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-[#5A6861] hover:bg-[#EEF2F0] cursor-pointer"
                      >
                        {showPasscode ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>
                  <p className="text-[11px] text-[#5A6861] leading-relaxed">
                    {isFirstRunAdminSetup
                      ? 'No administrator passcode is configured yet. Setting one now protects the Administrator Console for this server session.'
                      : 'Verified on the server before issuing an administrator session token.'}
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-[#EEF2F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-[#6B7770]">
                  Sample baseline data remains labeled and separate from your entries.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      {activePreset.ctaLabel}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
