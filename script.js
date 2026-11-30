let students = [];
let attendanceData = {}; 
let currentDate = todayISO();
let chart = null;
let lastReport = null; // most recent report, used for CSV export

document.addEventListener('DOMContentLoaded', function() {
  const dateInput = document.getElementById('attendanceDate');
  dateInput.value = currentDate;
  dateInput.max = currentDate; // attendance cannot be marked for future dates
  loadAttendanceForDate();
  const monthAgo = new Date();
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  document.getElementById('reportFrom').value = toISODate(monthAgo);
  document.getElementById('reportTo').value = currentDate;
  document.getElementById('filterFrom').value = toISODate(monthAgo);
  document.getElementById('filterTo').value = currentDate;
  loadStudents();
});

// Local date as YYYY-MM-DD. toISOString() uses UTC, which shows the wrong
// day for anyone ahead of/behind UTC around midnight.
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function todayISO() {
  return toISODate(new Date());
}

function formatDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadStudents() {
  const savedStudents = localStorage.getItem('students');
  if (savedStudents) {
    students = JSON.parse(savedStudents);
    refreshAll();
  } else {
    fetch('students.json')
      .then(response => response.json())
      .then(data => {
        students = data;
        localStorage.setItem('students', JSON.stringify(students));
        refreshAll();
      })
      .catch(() => {
        students = [];
        refreshAll();
      });
  }
}

// Re-render everything that depends on the student list.
function refreshAll() {
  displayStudents();
  populateClassFilters();
  displayAttendanceForm();
}

function getClasses() {
  return [...new Set(students.map(s => s.class))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }));
}

// Fills every <select class="class-filter"> with the classes that exist,
// keeping whatever the user had selected.
function populateClassFilters() {
  document.querySelectorAll('.class-filter').forEach(select => {
    const selected = select.value;
    select.innerHTML = '<option value="">All classes</option>' +
      getClasses().map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    select.value = getClasses().includes(selected) ? selected : '';
  });
}

function displayStudents() {
  const container = document.getElementById('studentList');
  if (students.length === 0) {
    container.innerHTML = '<p>No students found. Add some students first.</p>';
    return;
  }
  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Class</th>
          <th>Overall Attendance</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${students.map(student => {
          const stats = calculateAttendance(student.id);
          return `
          <tr>
            <td>${student.id}</td>
            <td>${student.name}</td>
            <td>${student.class}</td>
            <td>
              ${percentageBadge(stats.percentage)}
              <small class="pct-detail">${stats.present}/${stats.markedDays} days</small>
            </td>
            <td>
              <button onclick="editStudent('${student.id}')">Edit</button>
              <button class="danger" onclick="deleteStudent('${student.id}')">Delete</button>
            </td>
          </tr>
        `;
        }).join('')}
      </tbody>
    </table>
  `;
}

document.getElementById('studentForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const id = document.getElementById('studentId').value;
  const name = document.getElementById('studentName').value;
  const cls = document.getElementById('studentClass').value;

  const studentIndex = students.findIndex(s => s.id === id);
  const newStudent = { id, name, class: cls };

  if (studentIndex > -1) {
    students[studentIndex] = newStudent;
    showMessage('Student updated successfully!', 'success');
  } else {
    students.push(newStudent);
    showMessage('Student added successfully!', 'success');
  }

  localStorage.setItem('students', JSON.stringify(students));
  refreshAll();
  closeAddStudentModal();
  document.getElementById('studentForm').reset();
});

function loadAttendanceForDate() {
  currentDate = document.getElementById('attendanceDate').value;
  const savedAttendance = localStorage.getItem('attendanceData');
  if (savedAttendance) {
    attendanceData = JSON.parse(savedAttendance);
  }
  displayAttendanceForm();
}

function studentsForMarking() {
  const cls = document.getElementById('markClassFilter').value;
  return cls ? students.filter(s => s.class === cls) : students;
}

function displayAttendanceForm() {
  const container = document.getElementById('attendanceForm');
  if (students.length === 0) {
    container.innerHTML = '<p>Add students first to mark attendance.</p>';
    updateAttendanceSummary();
    return;
  }

  const list = studentsForMarking();
  const day = attendanceData[currentDate] || {};

  container.innerHTML = `
    <h3>Attendance for ${formatDate(currentDate)}</h3>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Class</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(student => {
          const status = day[student.id]; // 'present' | 'absent' | undefined (not marked)
          const id = escapeHtml(student.id);
          return `
            <tr class="${status ? 'row-' + status : 'row-unmarked'}">
              <td>${id}</td>
              <td>${escapeHtml(student.name)}</td>
              <td>${escapeHtml(student.class)}</td>
              <td>
                <div class="status-toggle">
                  <button type="button" class="toggle-btn ${status === 'present' ? 'active present' : ''}"
                    onclick="updateAttendance('${id}', 'present')">✔ Present</button>
                  <button type="button" class="toggle-btn ${status === 'absent' ? 'active absent' : ''}"
                    onclick="updateAttendance('${id}', 'absent')">✖ Absent</button>
                  ${status ? '' : '<span class="not-marked">Not marked</span>'}
                </div>
              </td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
  updateAttendanceSummary();
}

function updateAttendanceSummary() {
  const box = document.getElementById('attendanceSummary');
  const list = studentsForMarking();
  const day = attendanceData[currentDate] || {};
  const present = list.filter(s => day[s.id] === 'present').length;
  const absent = list.filter(s => day[s.id] === 'absent').length;
  const unmarked = list.length - present - absent;
  box.innerHTML = `
    <span class="chip chip-present">Present: ${present}</span>
    <span class="chip chip-absent">Absent: ${absent}</span>
    <span class="chip chip-unmarked">Not marked: ${unmarked}</span>
    <span class="chip">Total: ${list.length}</span>
  `;
}

function saveAttendance() {
  localStorage.setItem('attendanceData', JSON.stringify(attendanceData));
  displayStudents(); // keep overall attendance % up to date
}

function updateAttendance(studentId, status) {
  if (!attendanceData[currentDate]) {
    attendanceData[currentDate] = {};
  }
  attendanceData[currentDate][studentId] = status;
  saveAttendance();
  displayAttendanceForm();
}

function markAll(status) {
  const list = studentsForMarking();
  if (list.length === 0) {
    showMessage('No students to mark.', 'error');
    return;
  }
  if (!attendanceData[currentDate]) {
    attendanceData[currentDate] = {};
  }
  list.forEach(s => { attendanceData[currentDate][s.id] = status; });
  saveAttendance();
  displayAttendanceForm();
  showMessage(`Marked ${list.length} student(s) ${status} for ${formatDate(currentDate)}.`, 'success');
}

// ---- Date-based attendance filtering ----

// Validates a from/to pair. Returns an error message, or null if valid.
function validateDateRange(from, to) {
  if (!from || !to) return 'Please select both a start and an end date.';
  if (from > to) return 'The start date must be on or before the end date.';
  return null;
}

// Dates that have attendance recorded, between from and to inclusive.
// ISO dates (YYYY-MM-DD) sort correctly as plain strings.
function recordedDatesBetween(from, to) {
  return Object.keys(attendanceData)
    .filter(date => date >= from && date <= to)
    .sort();
}

function setQuickRange(range) {
  const today = new Date();
  let from = new Date(today);
  if (range === 'week') {
    from.setDate(today.getDate() - 6);
  } else if (range === 'month') {
    from = new Date(today.getFullYear(), today.getMonth(), 1);
  }
  document.getElementById('filterFrom').value = toISODate(from);
  document.getElementById('filterTo').value = toISODate(today);
  filterAttendance();
}

function filterAttendance() {
  const from = document.getElementById('filterFrom').value;
  const to = document.getElementById('filterTo').value;
  const cls = document.getElementById('filterClass').value;
  const status = document.getElementById('filterStatus').value;
  const container = document.getElementById('filterResults');

  const error = validateDateRange(from, to);
  if (error) {
    showMessage(error, 'error');
    return;
  }

  const rows = [];
  recordedDatesBetween(from, to).reverse().forEach(date => {
    Object.entries(attendanceData[date]).forEach(([studentId, st]) => {
      const student = students.find(s => s.id === studentId);
      if (!student) return; // student was deleted
      if (cls && student.class !== cls) return;
      if (status && st !== status) return;
      rows.push({ date, student, status: st });
    });
  });

  if (rows.length === 0) {
    container.innerHTML = '<p class="empty">No attendance records match this filter.</p>';
    return;
  }

  container.innerHTML = `
    <p class="result-count">${rows.length} record(s) found</p>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>ID</th>
          <th>Name</th>
          <th>Class</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(r => `
          <tr>
            <td>${formatDate(r.date)}</td>
            <td>${escapeHtml(r.student.id)}</td>
            <td>${escapeHtml(r.student.name)}</td>
            <td>${escapeHtml(r.student.class)}</td>
            <td><span class="chip chip-${r.status}">${r.status === 'present' ? 'Present' : 'Absent'}</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// ---- Attendance percentage calculation ----

const ATTENDANCE_THRESHOLD = 75; // minimum acceptable attendance %

// Attendance stats for one student between from and to (inclusive).
// Omit from/to for all-time stats.
//
// Only days on which this student was actually marked count. The original
// version divided by every calendar day in the range, so weekends, holidays
// and days before a student was enrolled all dragged the percentage down.
function calculateAttendance(studentId, from = '0000-00-00', to = '9999-12-31') {
  let present = 0;
  let absent = 0;
  recordedDatesBetween(from, to).forEach(date => {
    const status = attendanceData[date][studentId];
    if (status === 'present') present++;
    else if (status === 'absent') absent++;
  });
  const markedDays = present + absent;
  return {
    present,
    absent,
    markedDays,
    // null = no attendance recorded yet (avoids dividing by zero / NaN%)
    percentage: markedDays === 0 ? null : Math.round((present / markedDays) * 1000) / 10
  };
}

function percentageClass(pct) {
  if (pct === null) return 'pct-none';
  if (pct >= ATTENDANCE_THRESHOLD) return 'pct-good';
  if (pct >= 50) return 'pct-warn';
  return 'pct-bad';
}

function formatPercentage(pct) {
  return pct === null ? '—' : `${pct}%`;
}

function percentageBadge(pct) {
  return `<span class="pct-badge ${percentageClass(pct)}">${formatPercentage(pct)}</span>`;
}

function generateReport() {
  const fromDate = document.getElementById('reportFrom').value;
  const toDate = document.getElementById('reportTo').value;
  const cls = document.getElementById('reportClass').value;

  const error = validateDateRange(fromDate, toDate);
  if (error) {
    showMessage(error, 'error');
    return;
  }

  const sessionDays = recordedDatesBetween(fromDate, toDate).length;
  const reportRows = students
    .filter(s => !cls || s.class === cls)
    .map(s => {
      const stats = calculateAttendance(s.id, fromDate, toDate);
      return { ...s, ...stats, presentDays: stats.present, attendance: stats.percentage };
    })
    .sort((a, b) => (b.attendance ?? -1) - (a.attendance ?? -1));

  lastReport = { fromDate, toDate, cls, sessionDays, rows: reportRows };
  document.getElementById('exportCsvBtn').disabled = reportRows.length === 0;

  displayReportSummary(lastReport);
  displayReportTable(reportRows, sessionDays);
  createAttendanceChart(reportRows);
}

function displayReportSummary(report) {
  const box = document.getElementById('reportSummary');
  const withData = report.rows.filter(r => r.attendance !== null);
  const average = withData.length
    ? Math.round(withData.reduce((sum, r) => sum + r.attendance, 0) / withData.length * 10) / 10
    : null;
  const below = withData.filter(r => r.attendance < ATTENDANCE_THRESHOLD).length;
  const perfect = withData.filter(r => r.attendance === 100).length;

  box.innerHTML = `
    <h3>Attendance Report: ${formatDate(report.fromDate)} to ${formatDate(report.toDate)}
      ${report.cls ? `· Class ${escapeHtml(report.cls)}` : '· All classes'}</h3>
    <div class="stat-cards">
      <div class="stat-card"><span class="stat-value">${report.rows.length}</span><span class="stat-label">Students</span></div>
      <div class="stat-card"><span class="stat-value">${report.sessionDays}</span><span class="stat-label">Days recorded</span></div>
      <div class="stat-card"><span class="stat-value">${formatPercentage(average)}</span><span class="stat-label">Average attendance</span></div>
      <div class="stat-card warn"><span class="stat-value">${below}</span><span class="stat-label">Below ${ATTENDANCE_THRESHOLD}%</span></div>
      <div class="stat-card good"><span class="stat-value">${perfect}</span><span class="stat-label">Perfect (100%)</span></div>
    </div>
  `;
}

function displayReportTable(rows, sessionDays) {
  const container = document.getElementById('reportTable');
  if (rows.length === 0) {
    container.innerHTML = '<p class="empty">No students in this selection.</p>';
    return;
  }
  if (sessionDays === 0) {
    container.innerHTML = '<p class="empty">No attendance was recorded in this date range.</p>';
    return;
  }
  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>ID</th>
          <th>Name</th>
          <th>Class</th>
          <th>Present</th>
          <th>Absent</th>
          <th>Days Marked</th>
          <th>Percentage</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((r, i) => `
          <tr class="${r.attendance !== null && r.attendance < ATTENDANCE_THRESHOLD ? 'row-low' : ''}">
            <td>${i + 1}</td>
            <td>${escapeHtml(r.id)}</td>
            <td>${escapeHtml(r.name)}</td>
            <td>${escapeHtml(r.class)}</td>
            <td>${r.present}</td>
            <td>${r.absent}</td>
            <td>${r.markedDays}</td>
            <td>${percentageBadge(r.attendance)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <p class="legend">Rows highlighted in red are below the ${ATTENDANCE_THRESHOLD}% attendance requirement.</p>
  `;
}

function createAttendanceChart(rows) {
  const chartBox = document.getElementById('chartContainer');
  const chartRows = rows.filter(r => r.attendance !== null);

  if (chart) {
    chart.destroy();
    chart = null;
  }
  if (chartRows.length === 0 || typeof Chart === 'undefined') {
    chartBox.hidden = true;
    return;
  }
  chartBox.hidden = false;

  const colours = chartRows.map(r =>
    r.attendance >= ATTENDANCE_THRESHOLD ? 'rgba(56, 161, 105, 0.7)'
      : r.attendance >= 50 ? 'rgba(214, 158, 46, 0.7)'
      : 'rgba(229, 62, 62, 0.7)');

  chart = new Chart(document.getElementById('attendanceChart'), {
    type: 'bar',
    data: {
      labels: chartRows.map(r => r.name),
      datasets: [{
        label: 'Attendance %',
        data: chartRows.map(r => r.attendance),
        backgroundColor: colours,
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => {
              const r = chartRows[ctx.dataIndex];
              return `${r.attendance}% (${r.present}/${r.markedDays} days)`;
            }
          }
        }
      },
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%' } }
      }
    }
  });
}

function exportReportCSV() {
  if (!lastReport || lastReport.rows.length === 0) {
    showMessage('Generate a report first.', 'error');
    return;
  }
  const quote = v => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['ID', 'Name', 'Class', 'Present', 'Absent', 'Days Marked', 'Attendance %'];
  const lines = lastReport.rows.map(r => [
    r.id, r.name, r.class, r.present, r.absent, r.markedDays,
    r.attendance === null ? '' : r.attendance
  ].map(quote).join(','));
  const csv = [header.map(quote).join(','), ...lines].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `attendance-report_${lastReport.fromDate}_to_${lastReport.toDate}${lastReport.cls ? '_' + lastReport.cls : ''}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
  showMessage('Report exported as CSV.', 'success');
}

function openAddStudentModal(editStudent = null) {
  const modal = document.getElementById('addStudentModal');
  if (editStudent) {
    const student = students.find(s => s.id === editStudent);
    if (student) {
      document.getElementById('studentId').value = student.id;
      document.getElementById('studentName').value = student.name;
      document.getElementById('studentClass').value = student.class;
    }
  }
  modal.style.display = 'block';
}

function closeAddStudentModal() {
  document.getElementById('addStudentModal').style.display = 'none';
  document.getElementById('studentForm').reset();
}

window.onclick = function(event) {
  const modal = document.getElementById('addStudentModal');
  if (event.target == modal) {
    closeAddStudentModal();
  }
}

function editStudent(id) {
  openAddStudentModal(id);
}

function deleteStudent(id) {
  if (confirm('Are you sure you want to delete this student?')) {
    students = students.filter(s => s.id !== id);
    localStorage.setItem('students', JSON.stringify(students));
    refreshAll();
    showMessage('Student deleted successfully!', 'success');
  }
}

function showMessage(text, type) {
  const successMsg = document.getElementById('successMsg');
  const errorMsg = document.getElementById('errorMsg');
  
  if (type === 'success') {
    successMsg.textContent = text;
    successMsg.style.display = 'block';
    errorMsg.style.display = 'none';
    setTimeout(() => successMsg.style.display = 'none', 3000);
  } else {
    errorMsg.textContent = text;
    errorMsg.style.display = 'block';
    successMsg.style.display = 'none';
    setTimeout(() => errorMsg.style.display = 'none', 5000);
  }
}
