// Online: the same methods as backend-local.js, on Supabase (the Living Things project, kids_* functions from
// supabase/migrations/20261130120000_kids.sql). Adults sign in with Supabase Auth (email confirmation, password
// reset and email change by letter); children have a session token from kids_student_join / kids_student_login,
// kept in this browser and sent with every call as p_token.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm';

const client = createClient('https://ojrkjqzgusanpmxnjuxa.supabase.co', 'sb_publishable_49T1pFfTmlCXRwZIi5cyKw_tk12WK6k', {
  auth: { flowType: 'pkce', storageKey: 'kids-auth' }
});

const tokenKey = 'kids-token';
const token = () => { try { return localStorage.getItem(tokenKey); } catch { return null; } };
const keepToken = value => { try { value ? localStorage.setItem(tokenKey, value) : localStorage.removeItem(tokenKey); } catch { /* private mode */ } };

const authErrors = {
  invalid_credentials: 'wrongPassword', email_not_confirmed: 'confirmEmail', user_already_exists: 'emailTaken',
  email_exists: 'emailTaken', weak_password: 'passwordShort', validation_failed: 'emailInvalid', same_password: 'samePasswordStaff',
  over_request_rate_limit: 'rate', over_email_send_rate_limit: 'rate', email_address_invalid: 'emailInvalid'
};
function authResult({ data, error }) {
  if (error) throw new Error(authErrors[error.code] || (error.status === 0 ? 'offline' : 'error'));
  return data;
}

// kids_<name>(p_token, ...args). Our functions refuse with the error key as the message (signIn, missing, rate...).
async function rpc(name, args = {}, { withToken = true } = {}) {
  let result;
  try {
    result = await client.rpc('kids_' + name, withToken ? { p_token: token(), ...args } : args);
  } catch {
    throw new Error('offline');
  }
  const { data, error } = result;
  if (error) {
    if (error.code === 'P0001' && /^[a-zA-Z]+$/.test(error.message)) throw new Error(error.message);
    if (error.code === '22P02') throw new Error('missing'); // a malformed id in the address
    if (!error.code) throw new Error('offline');
    throw new Error('error');
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}

// Links in letters come back to this page; kids-next says which screen to open (app.js reads it).
function returnURL(next) {
  const url = new URL(location.pathname, location.origin);
  if (next) url.searchParams.set('kids-next', next);
  return url.href;
}
const clean = (value, max = 254) => typeof value === 'string' ? value.trim().slice(0, max) : '';

async function authUser() {
  return authResult(await client.auth.getSession()).session?.user ?? null;
}

async function session() {
  const result = await rpc('session');
  if (result.user || !result.profileMissing) return { user: result.user };
  // Signed up on this site: the teacher's details are in the sign-up form's metadata, so the profile is made now.
  const meta = (await authUser())?.user_metadata ?? {};
  if (meta.kids_school) {
    try { return { user: (await rpc('staff_join', { p_name: meta.name, p_school: meta.kids_school, p_city: meta.kids_city }, { withToken: false })).user }; }
    catch { /* fall through: the teacher fills the form */ }
  }
  return { user: null, profileMissing: true };
}

async function signOutAdult() {
  if (await authUser()) await client.auth.signOut();
}

async function childSignedIn(result) {
  await signOutAdult();
  keepToken(result.token);
  return session();
}

// A picture comes from the database as base64; cached per work and version so the gallery does not ask twice.
const pictures = new Map();
async function pictureSource(workId, stamp) {
  const key = workId + '@' + (stamp || '');
  if (!pictures.has(key)) {
    pictures.set(key, rpc('picture', { p_id: workId }).then(({ type, data }) => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type }));
    }).catch(error => { pictures.delete(key); throw error; }));
  }
  return pictures.get(key);
}

const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = () => reject(new Error('pictureInvalid'));
  reader.readAsDataURL(blob);
});

export const backend = {
  // accounts
  session,
  async logout() {
    if (token()) { try { await rpc('logout'); } catch { /* the token goes anyway */ } keepToken(null); }
    await signOutAdult();
    return {};
  },
  // Sign-up sends a confirmation letter; the account is ready after the link in it is opened.
  async teacherRegister(values) {
    keepToken(null);
    const data = authResult(await client.auth.signUp({
      email: clean(values.email), password: values.password,
      options: { data: { name: clean(values.name, 120), kids_school: clean(values.school, 120), kids_city: clean(values.city, 120) },
        emailRedirectTo: returnURL('#/teacher') }
    }));
    // For an address that already has an account Supabase answers as if it worked but sends nothing.
    if (data.user && !data.user.identities?.length) throw new Error('emailTakenPortal');
    if (!data.session) return { user: null, confirm: true };
    return session();
  },
  async teacherLogin(values) {
    keepToken(null);
    authResult(await client.auth.signInWithPassword({ email: clean(values.email), password: values.password }));
    return session();
  },
  staffJoin: values => rpc('staff_join', { p_name: values.name, p_school: values.school, p_city: values.city }, { withToken: false }),
  async forgotPassword(values) {
    authResult(await client.auth.resetPasswordForEmail(clean(values.email), { redirectTo: returnURL('#/new-password') }));
    return { sent: true };
  },
  async resendConfirmation(values) {
    authResult(await client.auth.resend({ type: 'signup', email: clean(values.email), options: { emailRedirectTo: returnURL('#/teacher') } }));
    return { sent: true };
  },
  // From the account page the current password is checked first; after a reset link there is none to check.
  async staffPassword(values) {
    const user = await authUser();
    if (!user) throw new Error('signIn');
    if (values.current !== undefined) {
      const { error } = await client.auth.signInWithPassword({ email: user.email, password: values.current });
      if (error) throw new Error(error.code === 'invalid_credentials' ? 'wrongPasswordCurrent' : authErrors[error.code] || 'error');
    }
    authResult(await client.auth.updateUser({ password: values.password }));
    return {};
  },
  // The address changes only after the link Supabase sends (to the old and the new address) is opened.
  async changeEmail(values) {
    const user = await authUser();
    if (!user) throw new Error('signIn');
    const { error } = await client.auth.signInWithPassword({ email: user.email, password: values.current });
    if (error) throw new Error(error.code === 'invalid_credentials' ? 'wrongPasswordCurrent' : authErrors[error.code] || 'error');
    authResult(await client.auth.updateUser({ email: clean(values.email) }, { emailRedirectTo: returnURL('#/account') }));
    return { pending: true };
  },
  staffEmail: async () => (await authUser())?.email ?? null,
  studentJoin: async values => childSignedIn(await rpc('student_join', { p_code: values.joinCode, p_nickname: values.nickname, p_password: values.password }, { withToken: false })),
  studentLogin: async values => childSignedIn(await rpc('student_login', { p_login: values.loginName, p_nickname: values.nickname, p_password: values.password }, { withToken: false })),
  async deleteAccount() {
    await rpc('delete_account');
    if (token()) keepToken(null); else await signOutAdult();
    return {};
  },
  changePassword: values => rpc('student_password', { p_current: values.current ?? null, p_password: values.password }),
  // classes
  classes: () => rpc('classes_list'),
  classInfo: classId => rpc('class', { p_id: classId }),
  createClass: values => rpc('create_class', { p_name: values.name, p_school: values.school, p_age: values.age }),
  newCode: classId => rpc('new_code', { p_id: classId }),
  setJoin: (classId, open) => rpc('set_join', { p_id: classId, p_open: !!open }),
  closeClass: classId => rpc('close_class', { p_id: classId }),
  students: classId => rpc('class_students', { p_id: classId }),
  setConsent: (classId, studentId, consent) => rpc('set_consent', { p_class: classId, p_student: studentId, p_consent: !!consent }),
  resetPassword: (classId, studentId, password) => rpc('reset_password', { p_class: classId, p_student: studentId, p_password: password }),
  // works
  myWorks: () => rpc('my_works'),
  work: workId => rpc('work', { p_id: workId }),
  saveWork: (work, workId, version) => rpc('save_work', { p_work: work, p_id: workId ?? null, p_version: version ?? null }),
  async uploadPicture(workId, blob, face) {
    if (blob.size > 400 * 1024) throw new Error('large');
    return rpc('set_picture', { p_id: workId, p_type: blob.type, p_data: await toBase64(blob), p_face: !!face });
  },
  faceQueue: () => rpc('face_queue'),
  faceDecide: (workId, approve) => rpc('face_decide', { p_id: workId, p_approve: !!approve }),
  pictureSource,
  publish: workId => rpc('publish', { p_id: workId }),
  unpublish: workId => rpc('unpublish', { p_id: workId }),
  setHelp: (workId, on) => rpc('set_help', { p_id: workId, p_on: !!on }),
  deleteWork: workId => rpc('delete_work', { p_id: workId }),
  // gallery
  gallery: (params = {}) => rpc('gallery', { p_area: params.area || '', p_property: params.property || '', p_q: params.q || '',
    p_page: Number.parseInt(params.page, 10) || 1 }),
  lineage: workId => rpc('lineage', { p_id: workId }),
  reviews: workId => rpc('reviews', { p_id: workId }),
  addReview: (workId, text) => rpc('add_review', { p_id: workId, p_text: text }),
  deleteReview: reviewId => rpc('delete_review', { p_id: reviewId }),
  notifications: () => rpc('notifications'),
  readNotifications: () => rpc('read_notifications'),
  report: values => rpc('report', { p_work: values.work || null, p_review: values.review || null, p_reason: values.reason, p_note: values.note || '' }),
  verify: number => rpc('verify', { p_number: number }),
  // admin
  adminTeachers: status => rpc('admin_teachers', { p_status: status || 'pending' }),
  approveTeacher: teacherId => rpc('approve_teacher', { p_id: teacherId }),
  adminReports: () => rpc('admin_reports'),
  resolveReport: reportId => rpc('resolve_report', { p_id: reportId }),
  hideWork: (workId, hidden) => rpc('hide_work', { p_id: workId, p_hidden: !!hidden }),
  hideReview: (reviewId, hidden) => rpc('hide_review', { p_id: reviewId, p_hidden: !!hidden }),
  exportData: () => rpc('export')
};
