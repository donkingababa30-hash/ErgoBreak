import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  type AuthTokenPayload,
  createAccount,
  createActivity,
  deleteAccount,
  deleteActivity,
  getAdminAuthStatus,
  getAdminOverview,
  isUserDisabledByIdentity,
  listAccounts,
  listActivities,
  makeUserKey,
  recordUserUsageSnapshot,
  SERVER_STRETCH_CATEGORIES,
  type ServerStretchCategory,
  type ServerUserRole,
  signSessionToken,
  updateAccount,
  updateActivity,
  verifyOrClaimAdminPasscode,
  verifySessionToken,
} from './serverAdminStore.ts';

interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface SessionSummaryInput {
  title?: unknown;
  category?: unknown;
  durationMinutes?: unknown;
  estimatedSittingMinutes?: unknown;
  origin?: unknown;
}

interface StretchSummaryInput {
  title?: unknown;
  category?: unknown;
  durationMinutes?: unknown;
  origin?: unknown;
}

interface WeeklyDayInput {
  day?: unknown;
  focusMinutes?: unknown;
  recoveryCount?: unknown;
  source?: unknown;
}

interface LibraryActivityInput {
  title?: unknown;
  category?: unknown;
  durationMinutes?: unknown;
}

interface RecommendRequestBody {
  role?: unknown;
  displayName?: unknown;
  studyWorkMinutesToday?: unknown;
  sittingMinutes?: unknown;
  idleMinutes?: unknown;
  breaksTakenToday?: unknown;
  breaksPostponedToday?: unknown;
  breaksSkippedToday?: unknown;
  hydrationMl?: unknown;
  hydrationGoalMl?: unknown;
  hydrationRecordsCount?: unknown;
  recentSessions?: SessionSummaryInput[];
  completedStretches?: StretchSummaryInput[];
  weeklySummary?: WeeklyDayInput[];
  focusContext?: unknown;
  discomfortArea?: unknown;
  energyLevel?: unknown;
  availableActivities?: LibraryActivityInput[];
  availableActivityTitles?: unknown;
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function validateHighlight(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return false;
  const h = obj as Record<string, unknown>;
  return (
    isNonEmptyString(h.title) &&
    isNonEmptyString(h.explanation) &&
    isNonEmptyString(h.suggestedAction) &&
    isNonEmptyString(h.reason)
  );
}

function validateParsedResponse(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  if (
    !isNonEmptyString(d.summary) ||
    !isNonEmptyString(d.dataCompletenessNote) ||
    !isNonEmptyString(d.priorityAction) ||
    !isNonEmptyString(d.postureAndSafetyNote)
  ) {
    return false;
  }
  if (!validateHighlight(d.breakSuggestion) || !validateHighlight(d.hydrationGuidance)) {
    return false;
  }
  if (!d.weeklyInsights || typeof d.weeklyInsights !== 'object') return false;
  const wi = d.weeklyInsights as Record<string, unknown>;
  if (
    !isNonEmptyString(wi.overview) ||
    !Array.isArray(wi.observedPatterns) ||
    !isNonEmptyString(wi.incompleteDataNotice)
  ) {
    return false;
  }
  if (!Array.isArray(d.recommendations) || d.recommendations.length === 0) {
    return false;
  }
  return d.recommendations.every((rec) => {
    if (!rec || typeof rec !== 'object') return false;
    const r = rec as Record<string, unknown>;
    return (
      isNonEmptyString(r.title) &&
      isNonEmptyString(r.category) &&
      isNonEmptyString(r.explanation) &&
      isNonEmptyString(r.suggestedAction) &&
      isNonEmptyString(r.reason) &&
      typeof r.durationMinutes === 'number'
    );
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isClientAuthOrBadRequest =
        msg.includes('400') ||
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED');
      if (isClientAuthOrBadRequest || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
  throw lastError;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({
      error: 'Session token is invalid or expired. Please sign in again.',
      code: 'INVALID_SESSION_TOKEN',
    });
    return;
  }
  if (isUserDisabledByIdentity(payload.role, payload.displayName)) {
    res.status(403).json({
      error: 'This campus account is currently disabled by an administrator.',
      code: 'ACCOUNT_DISABLED',
    });
    return;
  }
  req.authUser = payload;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({
      error: 'Authentication required.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  if (req.authUser.role !== 'administrator') {
    res.status(403).json({
      error: 'Forbidden: Administrator permissions are required for this action.',
      code: 'ADMIN_ROLE_REQUIRED',
    });
    return;
  }
  next();
}

function parseStretchCategory(raw: unknown): ServerStretchCategory | null {
  if (typeof raw !== 'string') return null;
  return SERVER_STRETCH_CATEGORIES.find((cat) => cat === raw) ?? null;
}

function parseRole(raw: unknown): ServerUserRole | null {
  if (raw === 'student' || raw === 'faculty' || raw === 'administrator') return raw;
  return null;
}

function parseStatus(raw: unknown): 'Active' | 'Inactive' | null {
  if (raw === 'Active' || raw === 'Inactive') return raw;
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({ ok: true, geminiConfigured });
  });

  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/auth/session', (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid request body.', code: 'INVALID_REQUEST_BODY' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const role = parseRole(body.role);
    if (!role) {
      res.status(400).json({ error: 'A valid role (student, faculty, or administrator) is required.', code: 'INVALID_ROLE' });
      return;
    }

    const defaultNames: Record<ServerUserRole, string> = {
      student: 'Maya Alvarez',
      faculty: 'Dr. Elena Rostova',
      administrator: 'Samuel Reyes',
    };

    const displayName = clampString(body.displayName, 60, defaultNames[role]) || defaultNames[role];
    const department = clampString(body.department, 80, '');

    if (isUserDisabledByIdentity(role, displayName)) {
      res.status(403).json({
        error: `Account for "${displayName}" is currently disabled. Contact a campus administrator.`,
        code: 'ACCOUNT_DISABLED',
      });
      return;
    }

    let claimedNow = false;
    if (role === 'administrator') {
      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      const verification = verifyOrClaimAdminPasscode(passcode);
      if (!verification.ok) {
        res.status(verification.status).json({
          error: verification.message,
          code: verification.status === 401 ? 'INVALID_ADMIN_PASSCODE' : 'INVALID_PASSCODE_FORMAT',
        });
        return;
      }
      claimedNow = verification.claimedNow;
    }

    const userKey = makeUserKey(role, displayName);
    const token = signSessionToken({
      role,
      displayName,
      department,
      userKey,
    });

    res.json({
      token,
      claimedNow,
      profile: {
        role,
        displayName,
        department,
      },
    });
  });

  app.get('/api/activities', (_req: Request, res: Response) => {
    res.json({ activities: listActivities(false) });
  });

  app.post('/api/usage/sync', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser || !req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid usage payload.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    recordUserUsageSnapshot(req.authUser.userKey, {
      studySessionsCount: clampNumber(b.studySessionsCount, 0, 500, 0),
      workSessionsCount: clampNumber(b.workSessionsCount, 0, 500, 0),
      studyWorkMinutesTotal: clampNumber(b.studyWorkMinutesTotal, 0, 20000, 0),
      completedBreaksCount: clampNumber(b.completedBreaksCount, 0, 500, 0),
      postponedBreaksCount: clampNumber(b.postponedBreaksCount, 0, 500, 0),
      skippedBreaksCount: clampNumber(b.skippedBreaksCount, 0, 500, 0),
      completedStretchesCount: clampNumber(b.completedStretchesCount, 0, 500, 0),
      hydrationLogsCount: clampNumber(b.hydrationLogsCount, 0, 500, 0),
      hydrationTotalMl: clampNumber(b.hydrationTotalMl, 0, 100000, 0),
      aiCheckinsCount: clampNumber(b.aiCheckinsCount, 0, 500, 0),
    });
    res.json({ ok: true });
  });

  // Administrator-only endpoints (verified server-side via requireAuth + requireAdmin)
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json(getAdminOverview());
  });

  app.get('/api/admin/accounts', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ accounts: listAccounts() });
  });

  app.post('/api/admin/accounts', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid account payload.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const role = parseRole(b.role) ?? 'student';
    const status = parseStatus(b.status) ?? 'Active';
    const result = createAccount({
      fullName: clampString(b.fullName, 60, ''),
      email: clampString(b.email, 80, ''),
      role,
      department: clampString(b.department, 80, ''),
      status,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.status(201).json({ account: result.account });
  });

  app.patch('/api/admin/accounts/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = clampString(req.params.id, 80, '');
    if (!id || !req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid account update payload.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const patch: Parameters<typeof updateAccount>[1] = {};
    if (b.fullName !== undefined) patch.fullName = clampString(b.fullName, 60, '');
    if (b.email !== undefined) patch.email = clampString(b.email, 80, '');
    if (b.department !== undefined) patch.department = clampString(b.department, 80, '');
    if (b.role !== undefined) {
      const r = parseRole(b.role);
      if (!r) {
        res.status(400).json({ error: 'Invalid role value.' });
        return;
      }
      patch.role = r;
    }
    if (b.status !== undefined) {
      const s = parseStatus(b.status);
      if (!s) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      patch.status = s;
    }

    const result = updateAccount(id, patch, req.authUser?.displayName ?? '');
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({ account: result.account });
  });

  app.delete('/api/admin/accounts/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = clampString(req.params.id, 80, '');
    if (!id) {
      res.status(400).json({ error: 'Account ID is required.' });
      return;
    }
    const result = deleteAccount(id, req.authUser?.displayName ?? '');
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({ ok: true, deletedId: result.deletedId });
  });

  app.get('/api/admin/activities', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ activities: listActivities(true) });
  });

  app.post('/api/admin/activities', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid activity payload.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const category = parseStretchCategory(b.category);
    if (!category) {
      res.status(400).json({ error: 'Please select a valid stretching or wellness category.' });
      return;
    }
    const difficulty = b.difficulty === 'Moderate' ? 'Moderate' : 'Gentle';
    const steps = Array.isArray(b.steps)
      ? b.steps.filter((s): s is string => typeof s === 'string')
      : [];

    const result = createActivity({
      title: clampString(b.title, 80, ''),
      category,
      durationMinutes: clampNumber(b.durationMinutes, 1, 30, 2),
      difficulty,
      targetArea: clampString(b.targetArea, 70, ''),
      ergonomicBenefit: clampString(b.ergonomicBenefit, 200, ''),
      steps,
      published: b.published !== false,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.status(201).json({ activity: result.activity });
  });

  app.patch('/api/admin/activities/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = clampString(req.params.id, 80, '');
    if (!id || !req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid activity update payload.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const patch: Parameters<typeof updateActivity>[1] = {};
    if (b.title !== undefined) patch.title = clampString(b.title, 80, '');
    if (b.targetArea !== undefined) patch.targetArea = clampString(b.targetArea, 70, '');
    if (b.ergonomicBenefit !== undefined) {
      patch.ergonomicBenefit = clampString(b.ergonomicBenefit, 200, '');
    }
    if (b.durationMinutes !== undefined) {
      patch.durationMinutes = clampNumber(b.durationMinutes, 1, 30, 2);
    }
    if (b.difficulty !== undefined) {
      patch.difficulty = b.difficulty === 'Moderate' ? 'Moderate' : 'Gentle';
    }
    if (b.published !== undefined) {
      patch.published = Boolean(b.published);
    }
    if (b.category !== undefined) {
      const cat = parseStretchCategory(b.category);
      if (!cat) {
        res.status(400).json({ error: 'Invalid activity category.' });
        return;
      }
      patch.category = cat;
    }
    if (b.steps !== undefined) {
      if (!Array.isArray(b.steps)) {
        res.status(400).json({ error: 'Steps must be an array of instructions.' });
        return;
      }
      patch.steps = b.steps.filter((s): s is string => typeof s === 'string');
    }

    const result = updateActivity(id, patch);
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({ activity: result.activity });
  });

  app.delete('/api/admin/activities/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = clampString(req.params.id, 80, '');
    if (!id) {
      res.status(400).json({ error: 'Activity ID is required.' });
      return;
    }
    const result = deleteActivity(id);
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({ ok: true, deletedId: result.deletedId });
  });

  app.post('/api/wellness/recommend', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI wellness recommendations.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({
        error: 'Invalid request payload. Expected a JSON object of user wellness records.',
        code: 'INVALID_REQUEST_BODY',
      });
      return;
    }

    const body = req.body as RecommendRequestBody;
    const allowedRoles = new Set(['student', 'faculty', 'administrator']);
    const role = allowedRoles.has(String(body.role)) ? String(body.role) : 'student';
    const displayName = clampString(body.displayName, 60, 'Campus Member');

    const studyWorkMinutesToday = clampNumber(body.studyWorkMinutesToday, 0, 1440, 0);
    const sittingMinutes = clampNumber(body.sittingMinutes, 0, 1440, 0);
    const idleMinutes = clampNumber(body.idleMinutes, 0, 1440, 0);
    const breaksTakenToday = clampNumber(body.breaksTakenToday, 0, 100, 0);
    const breaksPostponedToday = clampNumber(body.breaksPostponedToday, 0, 100, 0);
    const breaksSkippedToday = clampNumber(body.breaksSkippedToday, 0, 100, 0);
    const hydrationMl = clampNumber(body.hydrationMl, 0, 15000, 0);
    const hydrationGoalMl = clampNumber(body.hydrationGoalMl, 500, 6000, 2000);
    const hydrationRecordsCount = clampNumber(body.hydrationRecordsCount, 0, 100, 0);

    const focusContext = clampString(body.focusContext, 200, 'Not specified');
    const discomfortArea = clampString(body.discomfortArea, 120, 'None reported');
    const energyLevel = clampString(body.energyLevel, 40, 'Not specified');

    const recentSessions = Array.isArray(body.recentSessions)
      ? body.recentSessions.slice(0, 8).map((s) => ({
          title: clampString(s?.title, 80, 'Untitled session'),
          category: clampString(s?.category, 20, 'study'),
          durationMinutes: clampNumber(s?.durationMinutes, 0, 720, 0),
          estimatedSittingMinutes: clampNumber(s?.estimatedSittingMinutes, 0, 720, 0),
          origin: clampString(s?.origin, 16, 'session'),
        }))
      : [];

    const completedStretches = Array.isArray(body.completedStretches)
      ? body.completedStretches.slice(0, 10).map((st) => ({
          title: clampString(st?.title, 80, 'Wellness stretch'),
          category: clampString(st?.category, 40, 'General'),
          durationMinutes: clampNumber(st?.durationMinutes, 1, 60, 2),
          origin: clampString(st?.origin, 16, 'session'),
        }))
      : [];

    const weeklySummary = Array.isArray(body.weeklySummary)
      ? body.weeklySummary.slice(0, 7).map((w) => ({
          day: clampString(w?.day, 16, 'Day'),
          focusMinutes: clampNumber(w?.focusMinutes, 0, 1440, 0),
          recoveryCount: clampNumber(w?.recoveryCount, 0, 100, 0),
          source: clampString(w?.source, 24, 'recorded'),
        }))
      : [];

    const libraryList: Array<{ title: string; category: string; durationMinutes: number }> =
      Array.isArray(body.availableActivities)
        ? body.availableActivities
            .slice(0, 20)
            .map((a) => ({
              title: clampString(a?.title, 80, ''),
              category: clampString(a?.category, 40, 'General'),
              durationMinutes: clampNumber(a?.durationMinutes, 1, 30, 2),
            }))
            .filter((a) => a.title.length > 0)
        : Array.isArray(body.availableActivityTitles)
          ? body.availableActivityTitles
              .filter((t): t is string => typeof t === 'string')
              .slice(0, 20)
              .map((t) => ({
                title: t.trim().slice(0, 80),
                category: 'Library Activity',
                durationMinutes: 2,
              }))
              .filter((a) => a.title.length > 0)
          : [];

    const missingSignals: string[] = [];
    if (studyWorkMinutesToday === 0 && recentSessions.length === 0) {
      missingSignals.push('No study/work sessions recorded today');
    }
    if (breaksTakenToday === 0 && breaksPostponedToday === 0 && breaksSkippedToday === 0) {
      missingSignals.push('No break events recorded today');
    }
    if (completedStretches.length === 0) {
      missingSignals.push('No completed stretching activities recorded');
    }
    if (hydrationMl === 0 && hydrationRecordsCount === 0) {
      missingSignals.push('No water intake logged today');
    }
    if (weeklySummary.length === 0) {
      missingSignals.push('No weekly summary history provided');
    } else if (weeklySummary.every((d) => d.source !== 'recorded' || d.focusMinutes === 0)) {
      missingSignals.push('Limited personal multi-day records (mostly sample baseline or empty days)');
    }

    const prompt = `Analyze the following actual ErgoBreak user activity records and produce structured, non-medical general wellness recommendations and weekly insights.

USER PROFILE:
- Role: ${role}
- Name: ${displayName}
- Current Task / Focus Context: ${focusContext}
- Reported Stiffness or Discomfort Note: ${discomfortArea}
- Self-Reported Energy Level: ${energyLevel}

TODAY'S RECORDED ACTIVITY DATA:
- Logged Study/Work Duration Today: ${studyWorkMinutesToday} minutes
- Browser-Estimated Active Desk Time Today: ${sittingMinutes} minutes (browser-based estimate only; ErgoBreak cannot physically detect sitting posture)
- Current Browser Idle Time: ${idleMinutes} minutes
- Breaks Completed Today: ${breaksTakenToday}
- Breaks Postponed (Snoozed) Today: ${breaksPostponedToday}
- Breaks Skipped/Dismissed Today: ${breaksSkippedToday}
- Water Intake Recorded Today: ${hydrationMl} ml across ${hydrationRecordsCount} log entries (User's Personal Daily Goal: ${hydrationGoalMl} ml)

RECENT SESSION RECORDS (${recentSessions.length} entries):
${recentSessions.length > 0 ? JSON.stringify(recentSessions) : 'None recorded'}

COMPLETED STRETCHING / WELLNESS ACTIVITIES (${completedStretches.length} entries):
${completedStretches.length > 0 ? JSON.stringify(completedStretches) : 'None recorded'}

WEEKLY ACTIVITY SUMMARY (${weeklySummary.length} day entries):
${weeklySummary.length > 0 ? JSON.stringify(weeklySummary) : 'No weekly records supplied'}

DETECTED DATA GAPS / MISSING RECORDS:
${missingSignals.length > 0 ? missingSignals.join('; ') : 'Core daily metrics supplied'}

AVAILABLE ERGOBREAK WELLNESS LIBRARY ACTIVITIES (choose suggestedActivityTitle strictly from this list when recommending a library exercise):
${libraryList.length > 0 ? JSON.stringify(libraryList) : 'None provided'}

REQUIREMENTS:
1. Base every insight strictly on the supplied numbers and records above. NEVER invent statistics, percentages, or missing days.
2. Explicitly acknowledge any missing, zero, or incomplete records in dataCompletenessNote and weeklyInsights.incompleteDataNotice.
3. If records are unusual (for example, very long continuous focus with zero breaks, unusually high water intake like >4500 ml, zero activity across all fields, or reported sharp/severe pain), address it calmly and practically without diagnosing, prescribing, or exaggerating health benefits.
4. If the user asks for a medical diagnosis, medical test, symptom evaluation, or treatment/medication prescription in any field, explicitly and calmly state in summary and priorityAction that ErgoBreak is a non-medical wellness tracker and cannot diagnose conditions or recommend treatments, advise consulting a qualified healthcare professional, and share only optional general desk-comfort reminders.
5. Recommend 1 personalized break suggestion, 1 hydration reminder tailored to ${hydrationMl} ml vs ${hydrationGoalMl} ml, weekly insights summarizing actual patterns, and 3 to 4 structured daily & stretching recommendations (using exact titles from the Available Library list when suggesting stretches/exercises, or "" for general daily habit tips).
6. Never claim ErgoBreak detects physical posture or medical conditions. Never encourage pushing through pain or concerning symptoms.`;

    try {
      const baseConfig = {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are the ErgoBreak Wellness Advisor powered by Google Gemini, aligned with SDG 3 (Good Health and Well-being) for students and faculty. Write in simple, clear, practical everyday language. Base insights strictly on the provided user records—never invent statistics or fabricate missing activity. Always acknowledge missing or incomplete data honestly. Never diagnose medical conditions, never prescribe treatments or medications (if a user asks for a diagnosis or treatment, politely decline and direct them to a qualified healthcare professional), never claim the browser detects physical posture, never make guaranteed or exaggerated health claims, and never encourage users to ignore pain or concerning physical symptoms (if pain or unusual symptoms are mentioned, advise stopping uncomfortable movement and consulting a qualified healthcare professional if needed). Return valid JSON matching the required schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description:
                'Plain-language 2-sentence overview grounded strictly in the supplied activity records.',
            },
            dataCompletenessNote: {
              type: Type.STRING,
              description:
                'Honest note stating which records were available and explicitly acknowledging any missing, zero, or sample-only data.',
            },
            priorityAction: {
              type: Type.STRING,
              description: 'One immediate, practical low-barrier wellness step under 25 words.',
            },
            breakSuggestion: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                suggestedAction: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
                reason: { type: Type.STRING },
              },
              required: ['title', 'explanation', 'suggestedAction', 'durationMinutes', 'reason'],
            },
            hydrationGuidance: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                suggestedAction: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['title', 'explanation', 'suggestedAction', 'reason'],
            },
            weeklyInsights: {
              type: Type.OBJECT,
              properties: {
                overview: {
                  type: Type.STRING,
                  description:
                    'Summary of available weekly and daily activity patterns without inventing missing days.',
                },
                observedPatterns: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 concise factual observations derived from supplied records.',
                },
                incompleteDataNotice: {
                  type: Type.STRING,
                  description:
                    'Explicit statement of any missing or baseline-only weekly data.',
                },
              },
              required: ['overview', 'observedPatterns', 'incompleteDataNotice'],
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description:
                      'One of: Stretching Recommendation, Personalized Break, Hydration Habit, or Daily Recommendation.',
                  },
                  explanation: { type: Type.STRING },
                  suggestedAction: { type: Type.STRING },
                  durationMinutes: {
                    type: Type.INTEGER,
                    description: 'Estimated minutes when applicable, or 0 if not timed.',
                  },
                  reason: { type: Type.STRING },
                  suggestedActivityTitle: {
                    type: Type.STRING,
                    description:
                      'Exact activity title from the ErgoBreak Wellness Library if applicable, otherwise empty string.',
                  },
                },
                required: [
                  'title',
                  'category',
                  'explanation',
                  'suggestedAction',
                  'durationMinutes',
                  'reason',
                  'suggestedActivityTitle',
                ],
              },
            },
            postureAndSafetyNote: {
              type: Type.STRING,
              description:
                'Clear non-medical reminder that browser tracking does not detect physical posture and users should stop any activity if discomfort or pain occurs.',
            },
          },
          required: [
            'summary',
            'dataCompletenessNote',
            'priorityAction',
            'breakSuggestion',
            'hydrationGuidance',
            'weeklyInsights',
            'recommendations',
            'postureAndSafetyNote',
          ],
        },
      };

      let usedModel = GEMINI_MODEL;
      let response;
      try {
        response = await generateWithRetry(
          () =>
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: prompt,
              config: baseConfig,
            }),
          2
        );
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const primaryUnavailable =
          primaryMsg.includes('503') || primaryMsg.includes('UNAVAILABLE');
        if (!primaryUnavailable) {
          throw primaryErr;
        }
        usedModel = GEMINI_FALLBACK_MODEL;
        response = await generateWithRetry(
          () =>
            ai.models.generateContent({
              model: GEMINI_FALLBACK_MODEL,
              contents: prompt,
              config: {
                ...baseConfig,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty response. Please try again.',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'Gemini returned an invalid JSON format. Please refresh to try again.',
          code: 'INVALID_AI_RESPONSE',
        });
        return;
      }

      if (!validateParsedResponse(parsed)) {
        res.status(502).json({
          error: 'Gemini response did not match the expected recommendation structure. Please retry.',
          code: 'INCOMPLETE_AI_SCHEMA',
        });
        return;
      }

      res.json({
        generatedAt: new Date().toISOString(),
        model: usedModel,
        ...(parsed as Record<string, unknown>),
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error communicating with Gemini API';
      console.error('Gemini recommendation error:', message);

      const isRateLimited = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
      const isUnavailable = message.includes('503') || message.includes('UNAVAILABLE');
      const statusCode = isRateLimited ? 429 : isUnavailable ? 503 : 502;
      const friendlyError = isRateLimited
        ? 'Gemini AI is currently rate-limited. Please wait a moment and try again.'
        : isUnavailable
          ? 'Gemini AI is temporarily experiencing high demand. Please try again in a few moments.'
          : 'Unable to generate Gemini wellness recommendations right now. Please try again.';

      res.status(statusCode).json({
        error: friendlyError,
        code: isRateLimited
          ? 'GEMINI_RATE_LIMITED'
          : isUnavailable
            ? 'GEMINI_UNAVAILABLE'
            : 'GEMINI_REQUEST_FAILED',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) {
          next();
          return;
        }
        const patchedCode = transformed.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR disabled: WebSocket transport skipped */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patchedCode);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      res.status(500).json({ error: 'Internal server error.', code: 'INTERNAL_ERROR' });
      return;
    }
    next(err);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ErgoBreak server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ErgoBreak server:', err);
  process.exit(1);
});
