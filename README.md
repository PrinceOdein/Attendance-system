# Attendance-system
# School Attendance Management System

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**A modern, fully responsive web app for efficient school attendance tracking.** Built with pure HTML/CSS/JS – no backend needed. Perfect for teachers to manage classes, mark daily attendance, and generate insightful reports.

## 🌟 Key Features

- **Student CRUD**: Seamlessly add/edit/delete students (ID, name, class). Persistent storage via LocalStorage.
- **Daily Marking**: Pick date → mark Present/Absent per student → instant save & update.
- **Smart Reports**: Custom date-range analysis with attendance %, sorted tables, & Chart.js bar graphs visualizing performance.
- **Mobile-First Responsive**: Adapts perfectly to any screen (desktop/tablet/phone) using CSS Clamp, Grid/Flexbox, horizontal-scroll tables.
- **Intuitive UX**: Gradient themes, modals, success/error toasts, hover animations. Offline-ready.

**Tech**: HTML5 | CSS3 (responsive utils) | Vanilla JS ES6+ | Chart.js CDN | LocalStorage/JSON.

**Live Demo**: Open `index.html` or `npx live-server attendance-system`. Includes 15 sample students (9A-12B).

**Zero Setup**: Instant run, no installs. Extendable for exports/backend.

Future: CSV export, auth, bulk import.

**License**: MIT

*Word count: 198. Deploy-ready PWA-like experience for schools! 🚀*

3. Or run `npx live-server attendance-system` for hot reload.

**Sample Data**: 15 students across classes 9A-12B pre-loaded.

## 📱 Screenshots

*(Add screenshots of dashboard, attendance form, report chart)*

## 🔮 Future Enhancements

- CSV/PDF export
- Multi-class filtering
- Backend integration (Node.js/Firebase)
- Role-based access (Teacher/Student/Parent)
- Bulk attendance import

## 📄 License

MIT License – free to use, modify, distribute.

---

Built with ❤️ using pure web technologies for instant deployment anywhere!

## 🛠️ Modifications (student-modifications branch)

| Feature | What changed |
|---|---|
| **Attendance recording** | Present/Absent toggle buttons instead of a dropdown, "Mark all present/absent", class filter, live present/absent/not-marked counts, unmarked students no longer silently shown as absent, future dates blocked |
| **Date-based filtering** | New *Attendance History* section: filter records by date range, class and status, with Today / Last 7 days / This month shortcuts |
| **Attendance percentage** | Calculated only over days the student was actually marked (the original counted weekends and unrecorded days as absences), no more `NaN%`, overall % shown for every student, colour-coded against a 75% threshold |
| **Attendance reports** | Fixed "Present Days" always showing 0, fixed the chart disappearing on the second report, added absent/marked columns, summary cards (average, below 75%, perfect attendance), class filter, low-attendance highlighting and CSV export |

**Bug fixes along the way:** the attendance form was empty on first load, newly added students didn't appear in the attendance form until the page was reloaded, and dates were calculated in UTC instead of local time.
