import {
  ActiveSessionProfile,
  StretchCategory,
  UserAccount,
  UserRole,
  WellnessActivity,
} from '../types/ergobreak';

export interface AdminStatusResponse {
  passcodeRequired: boolean;
  adminConfigured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

export interface SessionCreateResponse {
  token: string;
  claimedNow: boolean;
  profile: ActiveSessionProfile;
}

export interface AdminOverviewData {
  accountsSummary: {
    totalUsers: number;
    activeUsers: number;
    disabledUsers: number;
    totalStudents: number;
    activeStudents: number;
    totalFaculty: number;
    activeFaculty: number;
    totalAdministrators: number;
    activeAdministrators: number;
  };
  librarySummary: {
    totalActivities: number;
    publishedActivities: number;
    archivedActivities: number;
    categoryBreakdown: Array<{
      category: StretchCategory;
      total: number;
      published: number;
    }>;
  };
  usageSummary: {
    recordedStudySessions: number;
    recordedWorkSessions: number;
    totalStudyWorkSessions: number;
    totalStudyWorkMinutes: number;
    completedBreaks: number;
    postponedBreaks: number;
    skippedBreaks: number;
    completedWellnessActivities: number;
    hydrationLogsCount: number;
    hydrationTotalMl: number;
    aiRecommendationsCount: number;
  };
  generatedAt: string;
}

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function parseJsonResponse<T>(res: Response, fallbackMessage: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.error === 'string' && data.error ? data.error : fallbackMessage;
    throw new ApiRequestError(
      msg,
      res.status,
      typeof data?.code === 'string' ? data.code : undefined
    );
  }
  return data as T;
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchAdminAuthStatus(): Promise<AdminStatusResponse> {
  const res = await fetch('/api/auth/admin-status');
  return parseJsonResponse<AdminStatusResponse>(
    res,
    'Unable to check administrator sign-in status.'
  );
}

export async function createServerSession(input: {
  role: UserRole;
  displayName: string;
  department: string;
  passcode?: string;
}): Promise<SessionCreateResponse> {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<SessionCreateResponse>(res, 'Unable to start workspace session.');
}

export async function fetchPublishedActivities(): Promise<WellnessActivity[]> {
  const res = await fetch('/api/activities');
  const data = await parseJsonResponse<{ activities: WellnessActivity[] }>(
    res,
    'Unable to load wellness library activities.'
  );
  return data.activities;
}

export async function syncUserUsage(
  token: string,
  payload: {
    studySessionsCount: number;
    workSessionsCount: number;
    studyWorkMinutesTotal: number;
    completedBreaksCount: number;
    postponedBreaksCount: number;
    skippedBreaksCount: number;
    completedStretchesCount: number;
    hydrationLogsCount: number;
    hydrationTotalMl: number;
    aiCheckinsCount: number;
  }
): Promise<void> {
  const res = await fetch('/api/usage/sync', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  await parseJsonResponse<{ ok: boolean }>(res, 'Unable to sync session usage.');
}

export async function fetchAdminOverview(token: string): Promise<AdminOverviewData> {
  const res = await fetch('/api/admin/overview', {
    headers: authHeaders(token),
  });
  return parseJsonResponse<AdminOverviewData>(res, 'Unable to load system overview.');
}

export async function fetchAdminAccounts(token: string): Promise<UserAccount[]> {
  const res = await fetch('/api/admin/accounts', {
    headers: authHeaders(token),
  });
  const data = await parseJsonResponse<{ accounts: UserAccount[] }>(
    res,
    'Unable to load registered accounts.'
  );
  return data.accounts;
}

export async function createAdminAccount(
  token: string,
  account: Omit<UserAccount, 'id' | 'joinedDate' | 'origin'>
): Promise<UserAccount> {
  const res = await fetch('/api/admin/accounts', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(account),
  });
  const data = await parseJsonResponse<{ account: UserAccount }>(
    res,
    'Unable to create user account.'
  );
  return data.account;
}

export async function updateAdminAccount(
  token: string,
  id: string,
  patch: Partial<Pick<UserAccount, 'fullName' | 'email' | 'role' | 'department' | 'status'>>
): Promise<UserAccount> {
  const res = await fetch(`/api/admin/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ account: UserAccount }>(
    res,
    'Unable to update user account.'
  );
  return data.account;
}

export async function deleteAdminAccount(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/accounts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  await parseJsonResponse<{ ok: boolean }>(res, 'Unable to delete user account.');
}

export async function fetchAdminActivities(token: string): Promise<WellnessActivity[]> {
  const res = await fetch('/api/admin/activities', {
    headers: authHeaders(token),
  });
  const data = await parseJsonResponse<{ activities: WellnessActivity[] }>(
    res,
    'Unable to load wellness activities.'
  );
  return data.activities;
}

export async function createAdminActivity(
  token: string,
  activity: Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>
): Promise<WellnessActivity> {
  const res = await fetch('/api/admin/activities', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(activity),
  });
  const data = await parseJsonResponse<{ activity: WellnessActivity }>(
    res,
    'Unable to add wellness activity.'
  );
  return data.activity;
}

export async function updateAdminActivity(
  token: string,
  id: string,
  patch: Partial<Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>>
): Promise<WellnessActivity> {
  const res = await fetch(`/api/admin/activities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ activity: WellnessActivity }>(
    res,
    'Unable to update wellness activity.'
  );
  return data.activity;
}

export async function deleteAdminActivity(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/activities/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  await parseJsonResponse<{ ok: boolean }>(res, 'Unable to delete wellness activity.');
}
