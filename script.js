let students = [];
let attendanceData = {}; 
let currentDate = todayISO();
let chart = null;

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
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${students.map(student => `
          <tr>
            <td>${student.id}</td>
            <td>${student.name}</td>
            <td>${student.class}</td>
            <td>
              <button onclick="editStudent('${student.id}')">Edit</button>
              <button class="danger" onclick="deleteStudent('${student.id}')">Delete</button>
            </td>
          </tr>
        `).join('')}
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

function generateReport() {
  const fromDate = document.getElementById('reportFrom').value;
  const toDate = document.getElementById('reportTo').value;
  
  if (!fromDate || !toDate) {
    showMessage('Please select date range.', 'error');
    return;
  }

  const dateRange = getDatesBetween(fromDate, toDate);
  const presentCounts = {};
  const totalDays = dateRange.length;

  students.forEach(student => {
    let present = 0;
    dateRange.forEach(date => {
      if (attendanceData[date]?.[student.id] === 'present') {
        present++;
      }
    });
    presentCounts[student.id] = present;
  });

  const sortedStudents = students.map(s => ({
    ...s,
    attendance: Math.round((presentCounts[s.id] / totalDays) * 100)
  })).sort((a, b) => b.attendance - a.attendance);

  displayReportTable(sortedStudents, totalDays);
  createAttendanceChart(presentCounts, totalDays);
}

function getDatesBetween(start, end) {
  const dates = [];
  let current = new Date(start);
  const endDate = new Date(end);
  while (current <= endDate) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

function displayReportTable(studentsData, totalDays) {
  const container = document.getElementById('reportSection');
  const tableHtml = `
    <h3>Attendance Report (${totalDays} days)</h3>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Class</th>
          <th>Present Days</th>
          <th>Percentage</th>
        </tr>
      </thead>
      <tbody>
        ${studentsData.map(student => `
          <tr>
            <td>${student.id}</td>
            <td>${student.name}</td>
            <td>${student.class}</td>
            <td>${student.presentDays || 0}</td>
            <td>${student.attendance}%</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  container.innerHTML = tableHtml + (document.getElementById('chartContainer') ? '' : '<div id="chartContainer"><canvas id="attendanceChart"></canvas></div>');
}

function createAttendanceChart(presentCounts, totalDays) {
  const ctx = document.getElementById('attendanceChart')?.getContext('2d');
  if (!ctx) return;

  const labels = students.map(s => s.name);
  const data = students.map(s => (presentCounts[s.id] / totalDays) * 100);

  if (chart) {
    chart.destroy();
  }

  chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Attendance %',
        data: data,
        backgroundColor: 'rgba(102, 126, 234, 0.6)',
        borderColor: 'rgba(102, 126, 234, 1)',
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          max: 100
        }
      }
    }
  });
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
