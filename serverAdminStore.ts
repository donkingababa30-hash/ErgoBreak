import crypto from 'crypto';

export type ServerUserRole = 'student' | 'faculty' | 'administrator';

export type ServerStretchCategory =
  | 'Neck Stretches'
  | 'Shoulder Stretches'
  | 'Wrist Stretches'
  | 'Back Stretches'
  | 'Standing Exercises'
  | 'Eye-Rest Exercises'
  | 'Short Walking Activities';

export const SERVER_STRETCH_CATEGORIES: ServerStretchCategory[] = [
  'Neck Stretches',
  'Shoulder Stretches',
  'Wrist Stretches',
  'Back Stretches',
  'Standing Exercises',
  'Eye-Rest Exercises',
  'Short Walking Activities',
];

export const SERVER_CATEGORY_IMAGES: Record<ServerStretchCategory, string> = {
  'Neck Stretches': '/src/assets/images/stretch_neck_shoulder_1795939158440.jpg',
  'Shoulder Stretches': '/src/assets/images/stretch_shoulder_roll_1795940633977.jpg',
  'Wrist Stretches': '/src/assets/images/stretch_wrist_forearm_1795939159793.jpg',
  'Back Stretches': '/src/assets/images/stretch_spinal_twist_1795939160068.jpg',
  'Standing Exercises': '/src/assets/images/stretch_standing_reach_1795940634615.jpg',
  'Eye-Rest Exercises': '/src/assets/images/stretch_eye_posture_1795939159981.jpg',
  'Short Walking Activities': '/src/assets/images/stretch_short_walk_1795940633985.jpg',
};

export interface ServerUserAccount {
  id: string;
  fullName: string;
  email: string;
  role: ServerUserRole;
  department: string;
  status: 'Active' | 'Inactive';
  joinedDate: string;
  origin: 'sample' | 'session';
}

export interface ServerWellnessActivity {
  id: string;
  title: string;
  category: ServerStretchCategory;
  durationMinutes: number;
  difficulty: 'Gentle' | 'Moderate';
  targetArea: string;
  ergonomicBenefit: string;
  steps: string[];
  imagePath: string;
  published: boolean;
  origin: 'sample' | 'session';
}

export interface UsageSnapshot {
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

export interface AuthTokenPayload {
  role: ServerUserRole;
  displayName: string;
  department: string;
  userKey: string;
  iat: number;
  exp: number;
}

export interface AdminOverviewResponse {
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
      category: ServerStretchCategory;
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

const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AdminCredentialRecord {
  saltHex: string;
  hashHex: string;
}

let claimedAdminCredential: AdminCredentialRecord | null = null;

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function constantTimeHexEquals(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function getAdminAuthStatus(): {
  passcodeRequired: true;
  adminConfigured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
} {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { passcodeRequired: true, adminConfigured: true, source: 'env' };
  }
  if (claimedAdminCredential) {
    return { passcodeRequired: true, adminConfigured: true, source: 'claimed' };
  }
  return { passcodeRequired: true, adminConfigured: false, source: 'unconfigured' };
}

export function verifyOrClaimAdminPasscode(
  passcode: string
): { ok: true; claimedNow: boolean } | { ok: false; status: number; message: string } {
  const clean = passcode.trim();
  const envPass = process.env.ADMIN_PASSCODE?.trim();

  if (envPass) {
    const salt = 'ergobreak-env-verify';
    const expectedHash = hashPasscode(envPass, salt);
    const providedHash = hashPasscode(clean, salt);
    if (!clean || !constantTimeHexEquals(expectedHash, providedHash)) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid administrator passcode.',
      };
    }
    return { ok: true, claimedNow: false };
  }

  if (claimedAdminCredential) {
    const providedHash = hashPasscode(clean, claimedAdminCredential.saltHex);
    if (!clean || !constantTimeHexEquals(claimedAdminCredential.hashHex, providedHash)) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid administrator passcode.',
      };
    }
    return { ok: true, claimedNow: false };
  }

  if (clean.length < 6 || clean.length > 64) {
    return {
      ok: false,
      status: 400,
      message: 'First-run administrator passcode must be between 6 and 64 characters.',
    };
  }

  const saltHex = crypto.randomBytes(16).toString('hex');
  claimedAdminCredential = {
    saltHex,
    hashHex: hashPasscode(clean, saltHex),
  };
  return { ok: true, claimedNow: true };
}

export function makeUserKey(role: ServerUserRole, displayName: string): string {
  const cleanName = displayName.trim().toLowerCase() || role;
  return `${role}:${cleanName}`;
}

export function signSessionToken(payload: Omit<AuthTokenPayload, 'iat' | 'exp'>): string {
  const now = Date.now();
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    if (
      parsed.role !== 'student' &&
      parsed.role !== 'faculty' &&
      parsed.role !== 'administrator'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const INITIAL_ACCOUNTS: ServerUserAccount[] = [
  {
    id: 'usr-1',
    fullName: 'Maya Alvarez',
    email: 'm.alvarez@campus.edu',
    role: 'student',
    department: 'B.S. Computer Science',
    status: 'Active',
    joinedDate: '2026-09-04',
    origin: 'sample',
  },
  {
    id: 'usr-2',
    fullName: 'Liam Chen',
    email: 'l.chen@campus.edu',
    role: 'student',
    department: 'M.S. Environmental Systems',
    status: 'Active',
    joinedDate: '2026-09-10',
    origin: 'sample',
  },
  {
    id: 'usr-3',
    fullName: 'Dr. Elena Rostova',
    email: 'e.rostova@campus.edu',
    role: 'faculty',
    department: 'Department of Information Systems',
    status: 'Active',
    joinedDate: '2026-08-18',
    origin: 'sample',
  },
  {
    id: 'usr-4',
    fullName: 'Prof. David Okafor',
    email: 'd.okafor@campus.edu',
    role: 'faculty',
    department: 'School of Public Health',
    status: 'Active',
    joinedDate: '2026-08-22',
    origin: 'sample',
  },
  {
    id: 'usr-5',
    fullName: 'Hannah Park',
    email: 'h.park@campus.edu',
    role: 'student',
    department: 'B.A. Architecture',
    status: 'Inactive',
    joinedDate: '2026-09-12',
    origin: 'sample',
  },
  {
    id: 'usr-6',
    fullName: 'Samuel Reyes',
    email: 's.reyes@campus.edu',
    role: 'administrator',
    department: 'Campus Wellness & IT Operations',
    status: 'Active',
    joinedDate: '2026-08-01',
    origin: 'sample',
  },
];

const INITIAL_ACTIVITIES: ServerWellnessActivity[] = [
  {
    id: 'act-neck-tilt',
    title: 'Lateral Neck & Upper Trapezius Release',
    category: 'Neck Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Neck sides & upper neck muscles',
    ergonomicBenefit: 'Helps ease gentle neck stiffness from looking downward at laptop screens.',
    steps: [
      'Sit upright with both feet flat on the floor and shoulders relaxed away from your ears.',
      'Gently tilt your right ear toward your right shoulder without lifting the left shoulder.',
      'Hold comfortably for 20 seconds while breathing slowly, then return smoothly to center.',
      'Repeat on the left side for 20 seconds and finish with two calm breaths.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Neck Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-chin-tuck',
    title: 'Gentle Chin Tuck & Neck Alignment',
    category: 'Neck Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Back of neck & head posture',
    ergonomicBenefit: 'Encourages neutral head alignment after extended reading or coding.',
    steps: [
      'Sit tall facing forward with your gaze level at the horizon.',
      'Without tilting your chin up or down, gently glide your chin straight back slightly.',
      'Hold for 5 seconds feeling a light lengthening at the back of your neck, then relax.',
      'Repeat 5 unhurried times.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Neck Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-shoulder-rolls',
    title: 'Slow Shoulder Rolls & Scapular Squeeze',
    category: 'Shoulder Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Shoulders, upper back & chest',
    ergonomicBenefit: 'Counteracts rounded shoulder posture during long typing or grading blocks.',
    steps: [
      'Move slightly forward in your chair so your spine stays tall and comfortable.',
      'Lift both shoulders gently upward, roll them backward, and lower them slowly 5 times.',
      'Draw your shoulder blades lightly toward each other and hold for 8 seconds.',
      'Release slowly and repeat 3 times with steady breathing.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Shoulder Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-chest-opener',
    title: 'Seated Doorway-Style Chest & Shoulder Opener',
    category: 'Shoulder Stretches',
    durationMinutes: 3,
    difficulty: 'Gentle',
    targetArea: 'Front shoulders & chest',
    ergonomicBenefit: 'Opens tight anterior shoulder posture after note-taking or slide editing.',
    steps: [
      'Sit upright and place your fingertips lightly behind your ears or rest hands behind your hips.',
      'Gently draw elbows outward and backward until you feel a mild stretch across your chest.',
      'Keep ribs relaxed and breathe steadily for 20 seconds.',
      'Lower your arms gently and repeat twice.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Shoulder Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-wrist-flexor',
    title: 'Wrist Flexor & Forearm Release',
    category: 'Wrist Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Wrists, forearms & palms',
    ergonomicBenefit: 'Relieves light keyboard and trackpad tension during essay writing or coding.',
    steps: [
      'Extend your right arm forward at shoulder height with palm facing upward.',
      'Use your left hand to gently guide fingers downward until you feel a mild forearm stretch.',
      'Hold 15 seconds, then flip palm down and gently guide fingers toward your body for 15 seconds.',
      'Switch arms and repeat, finishing with gentle finger shakes.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Wrist Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-tendon-glides',
    title: 'Finger Tendon Glides & Wrist Circles',
    category: 'Wrist Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Hands, wrists & finger joints',
    ergonomicBenefit: 'Promotes comfortable wrist and finger mobility between typing sprints.',
    steps: [
      'Hold both hands upright with fingers straight and relaxed.',
      'Curl the top two finger joints into a gentle hook, hold 3 seconds, then open wide.',
      'Make a soft flat fist, open again, and slowly circle both wrists 5 times in each direction.',
      'Repeat 3 smooth cycles without forcing any joint.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Wrist Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-spinal-twist',
    title: 'Seated Thoracic Spinal Twist',
    category: 'Back Stretches',
    durationMinutes: 3,
    difficulty: 'Gentle',
    targetArea: 'Mid-back & upper spine',
    ergonomicBenefit: 'Restores comfortable torso mobility after uninterrupted seated sessions.',
    steps: [
      'Sit tall near the front edge of your chair with knees aligned over ankles.',
      'Inhale to lengthen your spine, then gently rotate your torso to the right.',
      'Rest your left hand lightly on your right knee and hold comfortably for 20 seconds.',
      'Return slowly to center and repeat gently toward the left side.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Back Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-seated-cat-cow',
    title: 'Seated Cat-Cow Back Mobility',
    category: 'Back Stretches',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Lower & mid-back',
    ergonomicBenefit: 'Gently alternates flexion and extension to ease mid-day back stiffness.',
    steps: [
      'Sit near the edge of your chair with hands resting lightly on your knees.',
      'Inhale, lift your chest slightly, and draw shoulder blades back into a gentle arch.',
      'Exhale, tuck your chin lightly, and round your mid-back smoothly.',
      'Flow slowly between positions for 6 calm breaths.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Back Stretches'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-standing-reach',
    title: 'Standing Overhead Reach & Hip Reset',
    category: 'Standing Exercises',
    durationMinutes: 3,
    difficulty: 'Moderate',
    targetArea: 'Hips, lower back & full posture',
    ergonomicBenefit: 'Breaks prolonged seated hip flexion and re-engages upright standing balance.',
    steps: [
      'Stand beside your desk with feet hip-width apart and knees soft.',
      'Reach both arms overhead comfortably, lengthening gently upward without arching your lower back.',
      'Hold for 3 deep breaths, then slowly lower your arms and roll gently onto your toes and heels 5 times.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Standing Exercises'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-calf-raises',
    title: 'Desk-Side Calf Raises & Weight Shift',
    category: 'Standing Exercises',
    durationMinutes: 2,
    difficulty: 'Moderate',
    targetArea: 'Calves, ankles & legs',
    ergonomicBenefit: 'Encourages gentle lower-body movement after prolonged desk sitting.',
    steps: [
      'Stand comfortably beside a sturdy desk or chair back for light balance if needed.',
      'Slowly lift both heels off the floor onto the balls of your feet, pause 2 seconds, and lower.',
      'Complete 10 slow repetitions, then shift weight gently side to side for 20 seconds.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Standing Exercises'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-202020-eye',
    title: '20-20-20 Window Distance Gaze',
    category: 'Eye-Rest Exercises',
    durationMinutes: 1,
    difficulty: 'Gentle',
    targetArea: 'Eyes & visual focus',
    ergonomicBenefit: 'Gives close-focus eye muscles a gentle rest after continuous screen reading.',
    steps: [
      'Look away from your monitor toward an object or window view at least 20 feet away.',
      'Blink naturally several times and allow your gaze to soften without squinting.',
      'Maintain the distant view comfortably for 20 to 30 seconds.',
      'Take two slow exhales before returning to your screen.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Eye-Rest Exercises'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-palming-blink',
    title: 'Soft Blink & Warm Palm Eye Rest',
    category: 'Eye-Rest Exercises',
    durationMinutes: 2,
    difficulty: 'Gentle',
    targetArea: 'Eyes & brow tension',
    ergonomicBenefit: 'Supports relaxed blinking and reduces screen glare fatigue between study blocks.',
    steps: [
      'Sit comfortably away from your keyboard and blink softly 10 times.',
      'Rub your clean palms together lightly for a few seconds until pleasantly warm.',
      'Close your eyes and cup your palms lightly over closed eyelids without pressing on the eyes.',
      'Take 4 slow, quiet breaths before lowering your hands.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Eye-Rest Exercises'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-hallway-walk',
    title: '3-Minute Water Refill & Hallway Walk',
    category: 'Short Walking Activities',
    durationMinutes: 3,
    difficulty: 'Moderate',
    targetArea: 'Full body & circulation',
    ergonomicBenefit: 'Combines light walking away from screens with a practical water refill break.',
    steps: [
      'Stand up from your desk and leave your phone or laptop behind for 3 minutes.',
      'Walk at a relaxed, comfortable pace down a hallway, around the room, or toward a water fountain.',
      'Let your arms swing naturally and keep your gaze lifted toward the room or outdoors.',
      'Refill your water glass or bottle before returning to your workspace.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Short Walking Activities'],
    published: true,
    origin: 'sample',
  },
  {
    id: 'act-outdoor-steps',
    title: '5-Minute Campus Loop or Stair Landing Walk',
    category: 'Short Walking Activities',
    durationMinutes: 5,
    difficulty: 'Moderate',
    targetArea: 'Legs, posture & mental reset',
    ergonomicBenefit: 'Refreshes focus between heavy reading sessions or back-to-back online meetings.',
    steps: [
      'Step outside your study area or walk an indoor campus corridor for 5 minutes.',
      'Maintain an easy conversational pace—avoid rushing or checking messages while walking.',
      'Notice natural daylight or distant scenery to rest your eyes as you walk.',
      'Pause briefly to take one deep breath before resuming your work block.',
    ],
    imagePath: SERVER_CATEGORY_IMAGES['Short Walking Activities'],
    published: true,
    origin: 'sample',
  },
];

const BASELINE_USAGE: UsageSnapshot = {
  studySessionsCount: 1,
  workSessionsCount: 1,
  studyWorkMinutesTotal: 95,
  completedBreaksCount: 2,
  postponedBreaksCount: 0,
  skippedBreaksCount: 0,
  completedStretchesCount: 3,
  hydrationLogsCount: 5,
  hydrationTotalMl: 1700,
  aiCheckinsCount: 0,
};

let serverAccounts: ServerUserAccount[] = INITIAL_ACCOUNTS.map((a) => ({ ...a }));
let serverActivities: ServerWellnessActivity[] = INITIAL_ACTIVITIES.map((a) => ({
  ...a,
  steps: [...a.steps],
}));
const clientUsageByUser = new Map<string, UsageSnapshot>();

export function listAccounts(): ServerUserAccount[] {
  return serverAccounts.map((a) => ({ ...a }));
}

export function isUserDisabledByIdentity(role: ServerUserRole, displayName: string): boolean {
  const cleanIdentity = displayName.trim().toLowerCase();
  if (!cleanIdentity) return false;
  const match = serverAccounts.find(
    (a) =>
      a.role === role &&
      (a.fullName.trim().toLowerCase() === cleanIdentity ||
        a.email.trim().toLowerCase() === cleanIdentity)
  );
  return match ? match.status === 'Inactive' : false;
}

export function createAccount(input: {
  fullName: string;
  email: string;
  role: ServerUserRole;
  department: string;
  status: 'Active' | 'Inactive';
}): { ok: true; account: ServerUserAccount } | { ok: false; status: number; message: string } {
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const department = input.department.trim();

  if (!fullName || !email || !department) {
    return { ok: false, status: 400, message: 'Full name, email, and department are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, message: 'Please provide a valid campus email address.' };
  }
  if (serverAccounts.some((a) => a.email.toLowerCase() === email)) {
    return { ok: false, status: 409, message: `An account with email "${email}" already exists.` };
  }

  const account: ServerUserAccount = {
    id: `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    fullName: fullName.slice(0, 60),
    email: email.slice(0, 80),
    role: input.role,
    department: department.slice(0, 80),
    status: input.status,
    joinedDate: new Date().toISOString().slice(0, 10),
    origin: 'session',
  };
  serverAccounts = [account, ...serverAccounts];
  return { ok: true, account };
}

export function updateAccount(
  id: string,
  patch: Partial<{
    fullName: string;
    email: string;
    role: ServerUserRole;
    department: string;
    status: 'Active' | 'Inactive';
  }>,
  actorName: string
): { ok: true; account: ServerUserAccount } | { ok: false; status: number; message: string } {
  const idx = serverAccounts.findIndex((a) => a.id === id);
  if (idx === -1) {
    return { ok: false, status: 404, message: 'Account not found.' };
  }
  const existing = serverAccounts[idx];
  const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : existing.email;
  const nextName = patch.fullName !== undefined ? patch.fullName.trim() : existing.fullName;
  const nextDept =
    patch.department !== undefined ? patch.department.trim() : existing.department;
  const nextRole = patch.role ?? existing.role;
  const nextStatus = patch.status ?? existing.status;

  if (!nextName || !nextEmail || !nextDept) {
    return { ok: false, status: 400, message: 'Full name, email, and department cannot be empty.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    return { ok: false, status: 400, message: 'Please provide a valid campus email address.' };
  }
  if (serverAccounts.some((a) => a.id !== id && a.email.toLowerCase() === nextEmail)) {
    return { ok: false, status: 409, message: `Another account already uses "${nextEmail}".` };
  }

  const activeAdmins = serverAccounts.filter(
    (a) => a.role === 'administrator' && a.status === 'Active'
  );
  const wouldRemoveLastActiveAdmin =
    existing.role === 'administrator' &&
    existing.status === 'Active' &&
    activeAdmins.length <= 1 &&
    (nextRole !== 'administrator' || nextStatus !== 'Active');

  if (wouldRemoveLastActiveAdmin) {
    return {
      ok: false,
      status: 400,
      message: 'At least one active administrator account must remain enabled.',
    };
  }

  if (
    existing.role === 'administrator' &&
    existing.fullName.trim().toLowerCase() === actorName.trim().toLowerCase() &&
    (nextStatus === 'Inactive' || nextRole !== 'administrator')
  ) {
    return {
      ok: false,
      status: 400,
      message: 'You cannot disable or demote your own active administrator account.',
    };
  }

  const updated: ServerUserAccount = {
    ...existing,
    fullName: nextName.slice(0, 60),
    email: nextEmail.slice(0, 80),
    role: nextRole,
    department: nextDept.slice(0, 80),
    status: nextStatus,
  };
  serverAccounts = serverAccounts.map((a) => (a.id === id ? updated : a));
  return { ok: true, account: updated };
}

export function deleteAccount(
  id: string,
  actorName: string
): { ok: true; deletedId: string } | { ok: false; status: number; message: string } {
  const existing = serverAccounts.find((a) => a.id === id);
  if (!existing) {
    return { ok: false, status: 404, message: 'Account not found.' };
  }
  if (
    existing.role === 'administrator' &&
    existing.fullName.trim().toLowerCase() === actorName.trim().toLowerCase()
  ) {
    return {
      ok: false,
      status: 400,
      message: 'You cannot delete the currently signed-in administrator account.',
    };
  }
  const activeAdmins = serverAccounts.filter(
    (a) => a.role === 'administrator' && a.status === 'Active'
  );
  if (
    existing.role === 'administrator' &&
    existing.status === 'Active' &&
    activeAdmins.length <= 1
  ) {
    return {
      ok: false,
      status: 400,
      message: 'At least one active administrator account must remain in the directory.',
    };
  }

  serverAccounts = serverAccounts.filter((a) => a.id !== id);
  return { ok: true, deletedId: id };
}

export function listActivities(includeUnpublished: boolean): ServerWellnessActivity[] {
  const list = includeUnpublished
    ? serverActivities
    : serverActivities.filter((a) => a.published);
  return list.map((a) => ({ ...a, steps: [...a.steps] }));
}

export function createActivity(input: {
  title: string;
  category: ServerStretchCategory;
  durationMinutes: number;
  difficulty: 'Gentle' | 'Moderate';
  targetArea: string;
  ergonomicBenefit: string;
  steps: string[];
  published: boolean;
}): { ok: true; activity: ServerWellnessActivity } | { ok: false; status: number; message: string } {
  const title = input.title.trim();
  const targetArea = input.targetArea.trim();
  const ergonomicBenefit = input.ergonomicBenefit.trim();
  const steps = input.steps.map((s) => s.trim()).filter(Boolean).slice(0, 12);

  if (!title || !targetArea || !ergonomicBenefit || steps.length === 0) {
    return {
      ok: false,
      status: 400,
      message: 'Title, target area, description, and at least one step-by-step instruction are required.',
    };
  }

  const activity: ServerWellnessActivity = {
    id: `act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title: title.slice(0, 80),
    category: input.category,
    durationMinutes: Math.max(1, Math.min(30, Math.round(input.durationMinutes) || 2)),
    difficulty: input.difficulty,
    targetArea: targetArea.slice(0, 70),
    ergonomicBenefit: ergonomicBenefit.slice(0, 200),
    steps: steps.map((s) => s.slice(0, 220)),
    imagePath: SERVER_CATEGORY_IMAGES[input.category],
    published: input.published,
    origin: 'session',
  };
  serverActivities = [activity, ...serverActivities];
  return { ok: true, activity };
}

export function updateActivity(
  id: string,
  patch: Partial<{
    title: string;
    category: ServerStretchCategory;
    durationMinutes: number;
    difficulty: 'Gentle' | 'Moderate';
    targetArea: string;
    ergonomicBenefit: string;
    steps: string[];
    published: boolean;
  }>
): { ok: true; activity: ServerWellnessActivity } | { ok: false; status: number; message: string } {
  const existing = serverActivities.find((a) => a.id === id);
  if (!existing) {
    return { ok: false, status: 404, message: 'Wellness activity not found.' };
  }

  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextCategory = patch.category ?? existing.category;
  const nextTarget =
    patch.targetArea !== undefined ? patch.targetArea.trim() : existing.targetArea;
  const nextBenefit =
    patch.ergonomicBenefit !== undefined
      ? patch.ergonomicBenefit.trim()
      : existing.ergonomicBenefit;
  const nextSteps =
    patch.steps !== undefined
      ? patch.steps.map((s) => s.trim()).filter(Boolean).slice(0, 12)
      : existing.steps;

  if (!nextTitle || !nextTarget || !nextBenefit || nextSteps.length === 0) {
    return {
      ok: false,
      status: 400,
      message: 'Title, target area, description, and at least one step are required.',
    };
  }

  const updated: ServerWellnessActivity = {
    ...existing,
    title: nextTitle.slice(0, 80),
    category: nextCategory,
    durationMinutes:
      patch.durationMinutes !== undefined
        ? Math.max(1, Math.min(30, Math.round(patch.durationMinutes) || 2))
        : existing.durationMinutes,
    difficulty: patch.difficulty ?? existing.difficulty,
    targetArea: nextTarget.slice(0, 70),
    ergonomicBenefit: nextBenefit.slice(0, 200),
    steps: nextSteps.map((s) => s.slice(0, 220)),
    imagePath: SERVER_CATEGORY_IMAGES[nextCategory],
    published: patch.published !== undefined ? Boolean(patch.published) : existing.published,
  };

  serverActivities = serverActivities.map((a) => (a.id === id ? updated : a));
  return { ok: true, activity: updated };
}

export function deleteActivity(
  id: string
): { ok: true; deletedId: string } | { ok: false; status: number; message: string } {
  const exists = serverActivities.some((a) => a.id === id);
  if (!exists) {
    return { ok: false, status: 404, message: 'Wellness activity not found.' };
  }
  serverActivities = serverActivities.filter((a) => a.id !== id);
  return { ok: true, deletedId: id };
}

export function recordUserUsageSnapshot(userKey: string, snapshot: UsageSnapshot): void {
  clientUsageByUser.set(userKey, snapshot);
}

export function getAdminOverview(): AdminOverviewResponse {
  const totalUsers = serverAccounts.length;
  const activeUsers = serverAccounts.filter((a) => a.status === 'Active').length;
  const totalStudents = serverAccounts.filter((a) => a.role === 'student').length;
  const activeStudents = serverAccounts.filter(
    (a) => a.role === 'student' && a.status === 'Active'
  ).length;
  const totalFaculty = serverAccounts.filter((a) => a.role === 'faculty').length;
  const activeFaculty = serverAccounts.filter(
    (a) => a.role === 'faculty' && a.status === 'Active'
  ).length;
  const totalAdministrators = serverAccounts.filter((a) => a.role === 'administrator').length;
  const activeAdministrators = serverAccounts.filter(
    (a) => a.role === 'administrator' && a.status === 'Active'
  ).length;

  const publishedActivities = serverActivities.filter((a) => a.published).length;
  const categoryBreakdown = SERVER_STRETCH_CATEGORIES.map((category) => {
    const items = serverActivities.filter((a) => a.category === category);
    return {
      category,
      total: items.length,
      published: items.filter((a) => a.published).length,
    };
  });

  const aggregated = Array.from(clientUsageByUser.values()).reduce<UsageSnapshot>(
    (acc, cur) => ({
      studySessionsCount: acc.studySessionsCount + cur.studySessionsCount,
      workSessionsCount: acc.workSessionsCount + cur.workSessionsCount,
      studyWorkMinutesTotal: acc.studyWorkMinutesTotal + cur.studyWorkMinutesTotal,
      completedBreaksCount: acc.completedBreaksCount + cur.completedBreaksCount,
      postponedBreaksCount: acc.postponedBreaksCount + cur.postponedBreaksCount,
      skippedBreaksCount: acc.skippedBreaksCount + cur.skippedBreaksCount,
      completedStretchesCount: acc.completedStretchesCount + cur.completedStretchesCount,
      hydrationLogsCount: acc.hydrationLogsCount + cur.hydrationLogsCount,
      hydrationTotalMl: acc.hydrationTotalMl + cur.hydrationTotalMl,
      aiCheckinsCount: acc.aiCheckinsCount + cur.aiCheckinsCount,
    }),
    { ...BASELINE_USAGE }
  );

  return {
    accountsSummary: {
      totalUsers,
      activeUsers,
      disabledUsers: totalUsers - activeUsers,
      totalStudents,
      activeStudents,
      totalFaculty,
      activeFaculty,
      totalAdministrators,
      activeAdministrators,
    },
    librarySummary: {
      totalActivities: serverActivities.length,
      publishedActivities,
      archivedActivities: serverActivities.length - publishedActivities,
      categoryBreakdown,
    },
    usageSummary: {
      recordedStudySessions: aggregated.studySessionsCount,
      recordedWorkSessions: aggregated.workSessionsCount,
      totalStudyWorkSessions: aggregated.studySessionsCount + aggregated.workSessionsCount,
      totalStudyWorkMinutes: aggregated.studyWorkMinutesTotal,
      completedBreaks: aggregated.completedBreaksCount,
      postponedBreaks: aggregated.postponedBreaksCount,
      skippedBreaks: aggregated.skippedBreaksCount,
      completedWellnessActivities: aggregated.completedStretchesCount,
      hydrationLogsCount: aggregated.hydrationLogsCount,
      hydrationTotalMl: aggregated.hydrationTotalMl,
      aiRecommendationsCount: aggregated.aiCheckinsCount,
    },
    generatedAt: new Date().toISOString(),
  };
}
