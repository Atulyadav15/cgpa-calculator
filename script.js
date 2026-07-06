const STORE_KEY = 'gradewise_v1';
let state = loadState();

function loadState() {
  try { const r = localStorage.getItem(STORE_KEY); if (r) return JSON.parse(r); } catch(e) {}
  return { semesters: {}, history: [] };
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch(e) {} }

let navOpen = window.innerWidth > 768;

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const pg = document.getElementById('page-' + page);
  if (pg) pg.classList.add('active');
  const link = document.querySelector('.nav-link[data-page="' + page + '"]');
  if (link) link.classList.add('active');
  if (window.innerWidth <= 768) closeNav();
  if (page === 'history') renderHistory();
  if (page === 'whatif') updateWhatIfPage();
}

function toggleNav() {
  if (window.innerWidth <= 768) {
    const nav = document.getElementById('sidenav');
    const ov = document.getElementById('overlay');
    if (nav.classList.contains('open')) { nav.classList.remove('open'); ov.classList.remove('show'); }
    else { nav.classList.add('open'); ov.classList.add('show'); }
  } else {
    navOpen = !navOpen;
    const nav = document.getElementById('sidenav');
    const main = document.getElementById('main');
    const widget = document.getElementById('cgpa-widget');
    if (navOpen) { nav.classList.remove('closed'); main.classList.remove('nav-closed'); widget.classList.remove('nav-closed'); }
    else { nav.classList.add('closed'); main.classList.add('nav-closed'); widget.classList.add('nav-closed'); }
  }
}
function closeNav() { document.getElementById('sidenav').classList.remove('open'); document.getElementById('overlay').classList.remove('show'); }

const GRADE_LABELS = {10:'O',9:'A+',8:'A',7:'B+',6:'B',5:'C',4:'P',0:'F'};
const GRADE_COLORS = {10:'chip-green',9:'chip-green',8:'chip-blue',7:'chip-blue',6:'chip-amber',5:'chip-amber',4:'chip-amber',0:'chip-red'};
function gradeLabel(g) { return GRADE_LABELS[g] || g; }
function gradeChip(g) { return '<span class="chip ' + (GRADE_COLORS[g]||'chip-blue') + '">' + gradeLabel(g) + ' (' + g + ')</span>'; }
function calcGPA(subjects) {
  if (!subjects || !subjects.length) return { gpa: null, totalCredits: 0 };
  let ws = 0, tc = 0;
  subjects.forEach(s => { ws += s.grade * s.credit; tc += s.credit; });
  return { gpa: tc ? ws / tc : 0, totalCredits: tc };
}
function calcCGPA(hist) {
  if (!hist || !hist.length) return null;
  let ws = 0, tc = 0;
  hist.forEach(h => { ws += h.gpa * h.totalCredits; tc += h.totalCredits; });
  return tc ? ws / tc : 0;
}
function fmt(n) { return n != null ? n.toFixed(2) : '\u2014'; }

function currentSemKey() { return 'sem_' + document.getElementById('sem-select').value; }
function currentSubjects() { return state.semesters[currentSemKey()] || []; }
function setSubjects(arr) { state.semesters[currentSemKey()] = arr; saveState(); }
function switchSemester() { renderSubjectList(); updateStats(); }

const LETTER_POINTS = { O: 10, 'A+': 9, A: 8, 'B+': 7, B: 6, C: 5, P: 4, F: 0 };
const POINTS_LABEL = { 10: 'O', 9: 'A+', 8: 'A', 7: 'B+', 6: 'B', 5: 'C', 4: 'P', 0: 'F' };

function resolveGradeInput(val) {
  if (!val || typeof val !== 'string') return null;
  const s = val.trim();
  if (s === '') return null;
  const upper = s.toUpperCase();

  if (LETTER_POINTS[upper] !== undefined) return LETTER_POINTS[upper];
  if (LETTER_POINTS[s] !== undefined) return LETTER_POINTS[s];

  const num = parseFloat(s);
  if (!isNaN(num) && num >= 0 && num <= 100) {
    if (num >= 90) return 10;
    if (num >= 80) return 9;
    if (num >= 70) return 8;
    if (num >= 60) return 7;
    if (num >= 55) return 6;
    if (num >= 50) return 5;
    if (num >= 40) return 4;
    return 0;
  }

  return null;
}

function onGradeInput() {
  const el = document.getElementById('inp-grade');
  const badge = document.getElementById('grade-badge');
  const v = el.value;
  if (!v.trim()) { badge.textContent = ''; return; }
  const pts = resolveGradeInput(v);
  badge.textContent = pts !== null ? (POINTS_LABEL[pts] || pts) + ' (' + pts + ')' : '?';
  badge.style.color = pts !== null ? 'var(--accent3)' : '#f87171';
}

function addSubject() {
  const name = document.getElementById('inp-name').value.trim();
  const credit = parseFloat(document.getElementById('inp-credit').value);
  const gradeInput = document.getElementById('inp-grade').value;

  if (!name) return toast('\u26A0\uFE0F Enter a subject name', 'warn');
  if (!credit || credit <= 0) return toast('\u26A0\uFE0F Enter valid credit hours', 'warn');

  const grade = resolveGradeInput(gradeInput);
  if (grade === null) return toast('\u26A0\uFE0F Enter valid marks (0\u2013100) or grade (O, A+, A, B+, B, C, P, F)', 'warn');

  const subjects = currentSubjects();
  subjects.push({ name, credit, grade, id: Date.now() });
  setSubjects(subjects);
  document.getElementById('inp-name').value = '';
  document.getElementById('inp-credit').value = '';
  document.getElementById('inp-grade').value = '';
  document.getElementById('grade-badge').textContent = '';
  document.getElementById('inp-name').focus();
  renderSubjectList(); updateStats(); toast('\u2705 Subject added!');
}

function removeSubject(id) {
  setSubjects(currentSubjects().filter(s => s.id !== id));
  renderSubjectList(); updateStats(); toast('\uD83D\uDDD1\uFE0F Subject removed');
}
function clearSemester() {
  if (!confirm('Clear all subjects in this semester?')) return;
  setSubjects([]); renderSubjectList(); updateStats(); toast('\uD83D\uDDD1\uFE0F Semester cleared');
}

function renderSubjectList() {
  const list = document.getElementById('subject-list');
  const empty = document.getElementById('empty-subjects');
  const subjects = currentSubjects();
  list.querySelectorAll('.subject-row').forEach(r => r.remove());
  empty.style.display = subjects.length ? 'none' : 'block';
  subjects.forEach(s => {
    const row = document.createElement('div');
    row.className = 'subject-row';
    row.innerHTML = '<span title="' + s.name + '" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + s.name + '</span>'
      + '<span style="color:var(--text2)">' + s.credit + ' cr</span>'
      + gradeChip(s.grade)
      + '<button class="btn btn-danger btn-icon" onclick="removeSubject(' + s.id + ')" title="Remove">\u2715</button>';
    list.appendChild(row);
  });
}

function updateStats() {
  const subjects = currentSubjects();
  const { gpa, totalCredits } = calcGPA(subjects);
  document.getElementById('sem-gpa').textContent = gpa != null ? fmt(gpa) : '\u2014';
  document.getElementById('total-subjects').textContent = subjects.length;
  const cgpa = calcCGPA(state.history);
  let allCredits = 0;
  Object.values(state.semesters).forEach(arr => arr.forEach(s => allCredits += s.credit));
  document.getElementById('total-credits').textContent = allCredits;
  if (cgpa != null) {
    document.getElementById('cgpa-val').textContent = fmt(cgpa);
    document.getElementById('widget-cgpa').textContent = fmt(cgpa);
    document.getElementById('cgpa-widget').style.display = 'flex';
    const pct = Math.min((cgpa / 10) * 100, 100);
    document.getElementById('cgpa-progress-bar').style.width = pct + '%';
    document.getElementById('progress-label').textContent = 'Your CGPA is ' + fmt(cgpa) + ' / 10.0 (' + pct.toFixed(1) + '%)';
    document.getElementById('cgpa-progress-card').style.display = 'block';
  } else {
    document.getElementById('cgpa-val').textContent = '\u2014';
    document.getElementById('widget-cgpa').textContent = '\u2014';
    document.getElementById('cgpa-progress-card').style.display = 'none';
  }
  const chip = document.getElementById('sem-gpa-chip');
  if (gpa != null && subjects.length) { chip.textContent = 'GPA: ' + fmt(gpa); chip.style.display = 'inline-flex'; }
  else chip.style.display = 'none';
}

function saveSemesterToHistory() {
  const subjects = currentSubjects();
  if (!subjects.length) return toast('\u26A0\uFE0F No subjects to save', 'warn');
  const { gpa, totalCredits } = calcGPA(subjects);
  const semNum = document.getElementById('sem-select').value;
  state.history.push({ id: Date.now(), semLabel: 'Semester ' + semNum, semNum: parseInt(semNum), subjects: [...subjects], gpa, totalCredits, savedAt: new Date().toLocaleString() });
  saveState(); updateStats(); toast('\uD83D\uDCBE Semester ' + semNum + ' saved to history!', 'success');
}

function renderHistory() {
  const content = document.getElementById('history-content');
  const empty = document.getElementById('history-empty');
  content.querySelectorAll('.semester-block').forEach(b => b.remove());
  const sum = document.getElementById('history-summary');
  if (sum) sum.remove();
  if (!state.history.length) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  const cgpa = calcCGPA(state.history);
  const totalCr = state.history.reduce((a, h) => a + h.totalCredits, 0);
  const summaryEl = document.createElement('div');
  summaryEl.id = 'history-summary'; summaryEl.className = 'card'; summaryEl.style.marginBottom = '20px';
  summaryEl.innerHTML = '<div class="card-title"><div class="dot"></div>Overall Summary</div>'
    + '<div class="stats-grid" style="margin-bottom:0">'
    + '<div class="stat-card blue"><div class="stat-label">Overall CGPA</div><div class="stat-value">' + fmt(cgpa) + '</div></div>'
    + '<div class="stat-card green"><div class="stat-label">Total Credits</div><div class="stat-value">' + totalCr + '</div></div>'
    + '<div class="stat-card amber"><div class="stat-label">Semesters Saved</div><div class="stat-value">' + state.history.length + '</div></div>'
    + '</div>';
  content.insertBefore(summaryEl, content.firstChild);
  state.history.forEach((h) => {
    const block = document.createElement('div');
    block.className = 'semester-block';
    const subRows = h.subjects.map(s => '<tr><td>' + s.name + '</td><td>' + s.credit + '</td><td>' + gradeLabel(s.grade) + ' (' + s.grade + ')</td><td>' + fmt(s.grade * s.credit) + '</td></tr>').join('');
    block.innerHTML = '<div class="semester-head" onclick="toggleSemBlock(\'hbody-' + h.id + '\', this)">'
      + '<h3>' + h.semLabel + ' <span style="font-size:0.75rem;color:var(--text3);font-weight:400;margin-left:6px;">' + h.savedAt + '</span></h3>'
      + '<div class="meta"><span>GPA: ' + fmt(h.gpa) + '</span><span>' + h.totalCredits + ' credits</span><span>' + h.subjects.length + ' subjects</span></div>'
      + '<span class="chevron">\u25BC</span></div>'
      + '<div class="semester-body" id="hbody-' + h.id + '">'
      + '<table class="history-table"><thead><tr><th>Subject</th><th>Credits</th><th>Grade</th><th>Grade Pts</th></tr></thead><tbody>' + subRows + '</tbody></table>'
      + '<div style="display:flex;gap:10px;margin-top:14px;"><button class="btn btn-danger btn-sm" onclick="deleteHistoryEntry(' + h.id + ')">\uD83D\uDDD1\uFE0F Delete Entry</button></div></div>';
    content.appendChild(block);
  });
}

function toggleSemBlock(bodyId, head) {
  const body = document.getElementById(bodyId);
  const chev = head.querySelector('.chevron');
  body.classList.toggle('open'); chev.classList.toggle('rotated');
}
function deleteHistoryEntry(id) {
  if (!confirm('Delete this history entry?')) return;
  state.history = state.history.filter(h => h.id !== id);
  saveState(); renderHistory(); updateStats(); toast('\uD83D\uDDD1\uFE0F Entry deleted');
}
function clearHistory() {
  if (!confirm('Clear ALL history? This cannot be undone.')) return;
  state.history = []; saveState(); renderHistory(); updateStats(); toast('\uD83D\uDDD1\uFE0F History cleared');
}

function downloadHistory() {
  if (!state.history.length) return toast('\u26A0\uFE0F No history to download', 'warn');
  let csv = 'Semester,Subject,Credits,Grade,Grade Points,Weighted Points,Semester GPA,Saved At\n';
  state.history.forEach(h => h.subjects.forEach(s => {
    csv += '"' + h.semLabel + '","' + s.name + '",' + s.credit + ',"' + gradeLabel(s.grade) + '",' + s.grade + ',' + (s.grade*s.credit) + ',' + fmt(h.gpa) + ',"' + h.savedAt + '"\n';
  }));
  const cgpa = calcCGPA(state.history);
  csv += '\n"CGPA Summary","","","","","","' + fmt(cgpa) + '",""\n';
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'GradeWise_History.csv'; a.click(); URL.revokeObjectURL(url);
  toast('\u2B07\uFE0F CSV downloaded!', 'success');
}
function downloadHistoryJSON() {
  if (!state.history.length) return toast('\u26A0\uFE0F No history to download', 'warn');
  const data = { exportedAt: new Date().toISOString(), cgpa: calcCGPA(state.history), semesters: state.history };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'GradeWise_History.json'; a.click(); URL.revokeObjectURL(url);
  toast('\u2B07\uFE0F JSON downloaded!', 'success');
}

let wiRows = [];
function updateWhatIfPage() {
  const cgpa = calcCGPA(state.history);
  const totalCr = state.history.reduce((a, h) => a + h.totalCredits, 0);
  document.getElementById('wi-current-cgpa').textContent = cgpa != null ? fmt(cgpa) : '\u2014';
  document.getElementById('wi-done-credits').textContent = totalCr;
  renderWiRows(); calculateWhatIf();
}
function addWiRow() { wiRows.push({id: Date.now(), credits: 20, gpa: 8.0}); renderWiRows(); document.getElementById('wi-result-block').style.display = 'none'; }
function renderWiRows() {
  const container = document.getElementById('wi-rows');
  const empty = document.getElementById('wi-empty');
  container.querySelectorAll('.whatif-row').forEach(r => r.remove());
  empty.style.display = wiRows.length ? 'none' : 'block';
  wiRows.forEach((row, i) => {
    const div = document.createElement('div'); div.className = 'whatif-row'; div.id = 'wirow-' + row.id;
    div.innerHTML = '<span style="font-size:0.88rem;color:var(--text2)">Future Semester ' + (i+1) + '</span>'
      + '<div><label style="font-size:0.72rem;">Credits</label><input type="number" min="1" max="40" value="' + row.credits + '" onchange="wiRows[' + i + '].credits=parseFloat(this.value)||0" style="padding:7px 10px;font-size:0.85rem;" /></div>'
      + '<div><label style="font-size:0.72rem;">Expected GPA</label><input type="number" min="0" max="10" step="0.01" value="' + row.gpa + '" onchange="wiRows[' + i + '].gpa=Math.min(10,Math.max(0,parseFloat(this.value)||0))" style="padding:7px 10px;font-size:0.85rem;" /></div>'
      + '<button class="btn btn-danger btn-icon" onclick="removeWiRow(' + row.id + ')">\u2715</button>';
    container.appendChild(div);
  });
}
function removeWiRow(id) { wiRows = wiRows.filter(r => r.id !== id); renderWiRows(); calculateWhatIf(); }
function clearWhatIf() { wiRows = []; renderWiRows(); document.getElementById('wi-result-block').style.display = 'none'; document.getElementById('wi-sim-cgpa').textContent = '\u2014'; }
function updateWiTarget(v) { document.getElementById('wi-target-val').textContent = parseFloat(v).toFixed(1); calculateWhatIf(); }
function calculateWhatIf() {
  if (!wiRows.length) { document.getElementById('wi-result-block').style.display = 'none'; document.getElementById('wi-sim-cgpa').textContent = '\u2014'; return; }
  const hist = state.history;
  const existingWS = hist.reduce((a, h) => a + h.gpa * h.totalCredits, 0);
  const existingCr = hist.reduce((a, h) => a + h.totalCredits, 0);
  const futureWS = wiRows.reduce((a, r) => a + r.gpa * r.credits, 0);
  const futureCr = wiRows.reduce((a, r) => a + r.credits, 0);
  const totalWS = existingWS + futureWS;
  const totalCr = existingCr + futureCr;
  const finalCGPA = totalCr ? totalWS / totalCr : 0;
  document.getElementById('wi-sim-cgpa').textContent = fmt(finalCGPA);
  document.getElementById('wi-final-cgpa').textContent = fmt(finalCGPA);
  const target = parseFloat(document.getElementById('wi-target').value);
  document.getElementById('wi-verdict').textContent = finalCGPA >= target
    ? '\uD83C\uDF89 You will meet your target CGPA of ' + target.toFixed(1) + '! Keep it up!'
    : '\uD83D\uDCC9 You\'ll be ' + (target - finalCGPA).toFixed(2) + ' points below your target of ' + target.toFixed(1) + '. Try boosting future GPA.';
  const pct = Math.min((finalCGPA / 10) * 100, 100);
  document.getElementById('wi-progress').style.width = pct + '%';
  document.getElementById('wi-result-block').style.display = 'block';
  const el = document.getElementById('wi-final-cgpa');
  el.style.animation = 'none'; el.offsetHeight; el.style.animation = 'pulse 0.6s ease';
}

let toastTimeout;
function toast(msg, type) {
  type = type || 'info';
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = type==='warn' ? 'rgba(245,158,11,0.4)' : type==='success' ? 'rgba(16,185,129,0.4)' : 'rgba(99,179,237,0.3)';
  el.classList.add('show'); clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove('show'), 2800);
}

document.getElementById('inp-name').addEventListener('keydown', e => { if (e.key==='Enter') document.getElementById('inp-credit').focus(); });
document.getElementById('inp-credit').addEventListener('keydown', e => { if (e.key==='Enter') document.getElementById('inp-grade').focus(); });
document.getElementById('inp-grade').addEventListener('keydown', e => { if (e.key==='Enter') addSubject(); });
window.addEventListener('resize', () => { if (window.innerWidth > 768) { document.getElementById('overlay').classList.remove('show'); document.getElementById('sidenav').classList.remove('open'); } });

renderSubjectList(); updateStats();


