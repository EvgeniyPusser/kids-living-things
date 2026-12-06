// The local server (npm start, localhost:4300). The same methods as backend-cloud.js.
// Account features that need email (confirmation, password reset, email change) exist only online.
async function call(method, path, body, headers = {}) {
  const init = { method, headers: { ...headers }, credentials: 'same-origin' };
  if (body instanceof Blob) init.body = body;
  else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['Content-Type'] = 'application/json'; }
  let res;
  try { res = await fetch('/api' + path, init); } catch { throw new Error('offline'); }
  // Our server always answers JSON. Anything else means the page was opened without it (PyCharm preview, a file).
  if (!(res.headers.get('Content-Type') || '').includes('application/json')) throw new Error('noServer');
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'error');
  return data;
}
const get = path => call('GET', path);
const post = (path, body = {}) => call('POST', path, body);
const del = path => call('DELETE', path);
const id = value => encodeURIComponent(value);
const query = params => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  return q.toString() ? '?' + q : '';
};

export const backend = {
  // accounts
  session: () => get('/session'),
  logout: () => post('/logout'),
  teacherRegister: values => post('/teacher/register', values),
  teacherLogin: values => post('/teacher/login', values),
  studentJoin: values => post('/student/join', values),
  studentLogin: values => post('/student/login', values),
  deleteAccount: () => del('/account'),
  changePassword: values => post('/student/password', values),
  // classes
  classes: () => get('/classes'),
  classInfo: classId => get('/classes/' + id(classId)),
  createClass: values => post('/classes', values),
  newCode: classId => post('/classes/' + id(classId) + '/code'),
  setJoin: (classId, open) => post('/classes/' + id(classId) + '/join', { open }),
  closeClass: classId => post('/classes/' + id(classId) + '/close'),
  students: classId => get('/classes/' + id(classId) + '/students'),
  setConsent: (classId, studentId, consent) => post('/classes/' + id(classId) + '/students/' + id(studentId) + '/consent', { consent }),
  resetPassword: (classId, studentId, password) => post('/classes/' + id(classId) + '/students/' + id(studentId) + '/password', { password }),
  // works
  myWorks: () => get('/works/mine'),
  work: workId => get('/works/' + id(workId)),
  saveWork: (work, workId, version) => post('/works', { work, id: workId, version }),
  uploadPicture: (workId, blob, face) => call('POST', '/works/' + id(workId) + '/picture', blob, { 'Content-Type': blob.type, ...(face ? { 'X-Face': '1' } : {}) }),
  faceQueue: () => get('/faces'),
  faceDecide: (workId, approve) => post('/faces/' + id(workId), { approve: !!approve }),
  publish: workId => post('/works/' + id(workId) + '/publish'),
  unpublish: workId => post('/works/' + id(workId) + '/unpublish'),
  setHelp: (workId, on) => post('/works/' + id(workId) + '/help', { on }),
  deleteWork: workId => del('/works/' + id(workId)),
  // gallery
  gallery: params => get('/gallery' + query(params)),
  lineage: workId => get('/works/' + id(workId) + '/lineage'),
  reviews: workId => get('/works/' + id(workId) + '/reviews'),
  addReview: (workId, text) => post('/works/' + id(workId) + '/reviews', { text }),
  deleteReview: reviewId => del('/reviews/' + id(reviewId)),
  notifications: () => get('/notifications'),
  readNotifications: () => post('/notifications/read'),
  report: values => post('/reports', values),
  verify: number => get('/verify/' + id(number)),
  // admin
  adminTeachers: status => get('/admin/teachers' + query({ status })),
  approveTeacher: teacherId => post('/admin/teachers/' + id(teacherId) + '/approve'),
  adminReports: () => get('/admin/reports'),
  resolveReport: reportId => post('/admin/reports/' + id(reportId) + '/resolve'),
  hideWork: (workId, hidden) => post('/admin/works/' + id(workId) + '/hide', { hidden }),
  hideReview: (reviewId, hidden) => post('/admin/reviews/' + id(reviewId) + '/hide', { hidden }),
  exportData: () => get('/admin/export'),
  // pictures: <img data-pic> elements get their address here (online they come from the database as data).
  pictureSource: (workId, stamp) => '/api/works/' + id(workId) + '/picture' + (stamp ? '?v=' + encodeURIComponent(stamp) : ''),
  // Only online: email confirmation, password reset by email, email change.
  staffJoin: () => Promise.reject(new Error('cloudOnly')),
  forgotPassword: () => Promise.reject(new Error('cloudOnly')),
  resendConfirmation: () => Promise.reject(new Error('cloudOnly')),
  staffPassword: () => Promise.reject(new Error('cloudOnly')),
  changeEmail: () => Promise.reject(new Error('cloudOnly'))
};
