/* ScholarFlow Student Management System - Frontend Controller */
(function () {
  "use strict";

  const state = {
    apiBaseUrl: window.APP_CONFIG.getApiBaseUrl(),
    activeSection: "dashboard",
    students: [],
    stats: null,
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    search: "",
    course: "",
    sortBy: "id",
    sortOrder: "asc",
    editingStudentId: null,
    deletingStudent: null,
    activeDetailsStudent: null,
    isLoadingStudents: false,
    searchDebounceTimer: null,
  };

  const GRADE_COLORS = {
    A: "#10b981",
    B: "#22d3ee",
    C: "#6366f1",
    D: "#f59e0b",
    F: "#f43f5e",
  };

  const GRADE_DESCRIPTIONS = {
    A: "90.0 – 100.0 (Distinction)",
    B: "80.0 – 89.9 (Merit)",
    C: "70.0 – 79.9 (Proficient)",
    D: "60.0 – 69.9 (Pass)",
    F: "0.0 – 59.9 (Needs Improvement)",
  };

  const el = {
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    openSidebarBtn: document.getElementById("openSidebarBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    navItems: document.querySelectorAll(".nav-item[data-section]"),
    sections: document.querySelectorAll(".view-section"),
    pageTitle: document.getElementById("pageTitle"),
    pageSubtitle: document.getElementById("pageSubtitle"),
    navStudentCount: document.getElementById("navStudentCount"),
    swaggerLink: document.getElementById("swaggerLink"),
    apiStatusDot: document.getElementById("apiStatusDot"),
    apiStatusLabel: document.getElementById("apiStatusLabel"),
    apiUrlPreview: document.getElementById("apiUrlPreview"),

    globalErrorBanner: document.getElementById("globalErrorBanner"),
    globalErrorTitle: document.getElementById("globalErrorTitle"),
    globalErrorMessage: document.getElementById("globalErrorMessage"),
    bannerRetryBtn: document.getElementById("bannerRetryBtn"),
    bannerConfigBtn: document.getElementById("bannerConfigBtn"),

    refreshAllBtn: document.getElementById("refreshAllBtn"),
    addStudentBtn: document.getElementById("addStudentBtn"),

    // Dashboard KPIs & Charts
    statTotalStudents: document.getElementById("statTotalStudents"),
    statAverageMarks: document.getElementById("statAverageMarks"),
    statHighestMarks: document.getElementById("statHighestMarks"),
    statLowestMarks: document.getElementById("statLowestMarks"),
    statTotalCourses: document.getElementById("statTotalCourses"),
    gradeChartContainer: document.getElementById("gradeChartContainer"),
    courseChartContainer: document.getElementById("courseChartContainer"),
    recentStudentsContainer: document.getElementById("recentStudentsContainer"),

    // Analytics
    analyticsCoursesList: document.getElementById("analyticsCoursesList"),
    analyticsGradeLegend: document.getElementById("analyticsGradeLegend"),

    // Students table & filters
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    courseFilter: document.getElementById("courseFilter"),
    sortBySelect: document.getElementById("sortBySelect"),
    sortOrderBtn: document.getElementById("sortOrderBtn"),
    sortOrderLabel: document.getElementById("sortOrderLabel"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    studentsTableWrapper: document.getElementById("studentsTableWrapper"),
    studentsTableBody: document.getElementById("studentsTableBody"),
    studentsLoadingState: document.getElementById("studentsLoadingState"),
    studentsEmptyState: document.getElementById("studentsEmptyState"),
    emptyStateTitle: document.getElementById("emptyStateTitle"),
    emptyStateSubtitle: document.getElementById("emptyStateSubtitle"),
    emptyStateActionBtn: document.getElementById("emptyStateActionBtn"),
    paginationFooter: document.getElementById("paginationFooter"),
    paginationSummary: document.getElementById("paginationSummary"),
    pageSizeSelect: document.getElementById("pageSizeSelect"),
    prevPageBtn: document.getElementById("prevPageBtn"),
    nextPageBtn: document.getElementById("nextPageBtn"),
    pageIndicator: document.getElementById("pageIndicator"),

    // Student Modal
    studentModal: document.getElementById("studentModal"),
    studentModalTitle: document.getElementById("studentModalTitle"),
    studentModalSubtitle: document.getElementById("studentModalSubtitle"),
    studentForm: document.getElementById("studentForm"),
    formApiError: document.getElementById("formApiError"),
    fieldId: document.getElementById("fieldId"),
    fieldName: document.getElementById("fieldName"),
    fieldAge: document.getElementById("fieldAge"),
    fieldEmail: document.getElementById("fieldEmail"),
    fieldCourse: document.getElementById("fieldCourse"),
    fieldMarks: document.getElementById("fieldMarks"),
    courseSuggestions: document.getElementById("courseSuggestions"),
    saveStudentBtn: document.getElementById("saveStudentBtn"),

    // Details Modal
    detailsModal: document.getElementById("detailsModal"),
    detailsModalBody: document.getElementById("detailsModalBody"),
    detailsEditBtn: document.getElementById("detailsEditBtn"),
    detailsDeleteBtn: document.getElementById("detailsDeleteBtn"),

    // Delete Modal
    deleteModal: document.getElementById("deleteModal"),
    deleteConfirmText: document.getElementById("deleteConfirmText"),
    confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),

    // API Settings Modal
    openApiSettingsBtn: document.getElementById("openApiSettingsBtn"),
    apiSettingsModal: document.getElementById("apiSettingsModal"),
    apiSettingsForm: document.getElementById("apiSettingsForm"),
    apiUrlInput: document.getElementById("apiUrlInput"),
    apiSettingsStatus: document.getElementById("apiSettingsStatus"),
    testApiUrlBtn: document.getElementById("testApiUrlBtn"),
    resetApiUrlBtn: document.getElementById("resetApiUrlBtn"),

    toastContainer: document.getElementById("toastContainer"),
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatMarks(marks) {
    const num = Number(marks);
    return Number.isFinite(num) ? num.toFixed(1) : "0.0";
  }

  function getMarksBarColor(marks) {
    if (marks >= 90) return GRADE_COLORS.A;
    if (marks >= 80) return GRADE_COLORS.B;
    if (marks >= 70) return GRADE_COLORS.C;
    if (marks >= 60) return GRADE_COLORS.D;
    return GRADE_COLORS.F;
  }

  function formatDate(isoString) {
    if (!isoString) return "Recently";
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return "Recently";
    return dt.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function showToast(title, message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-dot"></span>
      <div>
        <div class="toast-title">${escapeHtml(title)}</div>
        ${message ? `<div class="toast-msg">${escapeHtml(message)}</div>` : ""}
      </div>
    `;
    el.toastContainer.appendChild(toast);
    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(6px)";
      toast.style.transition = "all 180ms ease";
      window.setTimeout(() => toast.remove(), 200);
    }, 3600);
  }

  function extractErrorMessage(payload, fallback) {
    if (!payload) return fallback;
    if (typeof payload.detail === "string") return payload.detail;
    if (Array.isArray(payload.detail)) {
      return payload.detail
        .map((err) => {
          const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : "field";
          return `${field}: ${err.msg}`;
        })
        .join(" • ");
    }
    return fallback;
  }

  async function apiFetch(path, options = {}) {
    const url = `${state.apiBaseUrl}${path}`;
    const config = {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    };

    let response;
    try {
      response = await fetch(url, config);
    } catch (networkErr) {
      throw new Error(`Network error reaching ${state.apiBaseUrl}. Ensure the FastAPI server is running and CORS is enabled.`);
    }

    let payload = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      payload = await response.json().catch(() => null);
    }

    if (!response.ok) {
      const error = new Error(extractErrorMessage(payload, `Request failed with status ${response.status}`));
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  function updateApiUiMeta() {
    el.apiUrlPreview.textContent = state.apiBaseUrl;
    el.apiUrlPreview.title = state.apiBaseUrl;
    el.swaggerLink.href = `${state.apiBaseUrl}/docs`;
  }

  function setApiStatus(status, label) {
    el.apiStatusDot.className = `status-dot ${status}`;
    el.apiStatusLabel.textContent = label;
  }

  function showGlobalError(title, message) {
    el.globalErrorTitle.textContent = title;
    el.globalErrorMessage.textContent = message;
    el.globalErrorBanner.classList.remove("hidden");
  }

  function hideGlobalError() {
    el.globalErrorBanner.classList.add("hidden");
  }

  // Navigation
  const SECTION_META = {
    dashboard: {
      title: "Academic Overview",
      subtitle: "Real-time student records and performance analytics from PostgreSQL",
    },
    students: {
      title: "Student Directory",
      subtitle: "Search, filter, sort, and manage enrolled students",
    },
    analytics: {
      title: "Courses & Grade Analytics",
      subtitle: "Program-level metrics and grading tier breakdown",
    },
  };

  function switchSection(section) {
    state.activeSection = section;
    el.navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === section);
    });
    el.sections.forEach((sec) => {
      sec.classList.toggle("active", sec.id === `section-${section}`);
    });
    const meta = SECTION_META[section] || SECTION_META.dashboard;
    el.pageTitle.textContent = meta.title;
    el.pageSubtitle.textContent = meta.subtitle;
    closeMobileSidebar();
  }

  function openMobileSidebar() {
    el.sidebar.classList.add("open");
    el.sidebarBackdrop.classList.add("visible");
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove("open");
    el.sidebarBackdrop.classList.remove("visible");
  }

  // Modals
  function openModal(modalEl) {
    modalEl.classList.remove("hidden");
  }

  function closeModal(modalEl) {
    modalEl.classList.add("hidden");
  }

  // Health Check
  async function checkHealth() {
    setApiStatus("checking", "Checking API...");
    try {
      const data = await apiFetch("/health");
      if (data && data.status === "healthy") {
        setApiStatus("online", "API & DB Connected");
        hideGlobalError();
        return true;
      }
      setApiStatus("offline", "API Degraded");
      return false;
    } catch (err) {
      setApiStatus("offline", "Backend Unreachable");
      showGlobalError("Unable to Connect to Backend", err.message);
      return false;
    }
  }

  // Load Dashboard Stats
  async function loadStats() {
    try {
      const stats = await apiFetch("/students/stats");
      state.stats = stats;
      renderDashboard(stats);
      populateCourseControls(stats.courses || []);
      el.navStudentCount.textContent = stats.total_students ?? 0;
      hideGlobalError();
    } catch (err) {
      showGlobalError("Failed to Load Statistics", err.message);
      const offlineMsg = `<p style="text-align:center;color:var(--text-muted);margin:0;">Waiting for backend connection...</p>`;
      el.gradeChartContainer.innerHTML = offlineMsg;
      el.courseChartContainer.innerHTML = offlineMsg;
      el.recentStudentsContainer.innerHTML = offlineMsg;
    }
  }

  function renderDashboard(stats) {
    el.statTotalStudents.textContent = stats.total_students;
    el.statAverageMarks.textContent = stats.total_students ? `${formatMarks(stats.average_marks)}%` : "--";
    el.statHighestMarks.textContent = stats.total_students ? `${formatMarks(stats.highest_marks)}%` : "--";
    el.statLowestMarks.textContent = stats.total_students ? `${formatMarks(stats.lowest_marks)}%` : "--";
    el.statTotalCourses.textContent = stats.total_courses;

    renderGradeChart(stats.grade_distribution || {}, stats.total_students || 0);
    renderCourseChart(stats.courses || []);
    renderRecentStudents(stats.recent_students || []);
    renderAnalyticsSection(stats);
  }

  function renderGradeChart(dist, total) {
    const grades = ["A", "B", "C", "D", "F"];
    if (!total) {
      el.gradeChartContainer.innerHTML = `<p class="text-muted" style="text-align:center;color:var(--text-muted)">Add students to visualize grade distribution.</p>`;
      return;
    }

    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const segments = grades
      .map((grade) => {
        const count = dist[grade] || 0;
        if (count === 0) return "";
        const fraction = count / total;
        const dash = fraction * circumference;
        const segment = `
          <circle
            cx="85"
            cy="85"
            r="${radius}"
            fill="transparent"
            stroke="${GRADE_COLORS[grade]}"
            stroke-width="18"
            stroke-dasharray="${dash} ${circumference - dash}"
            stroke-dashoffset="${-offset}"
            stroke-linecap="butt"
          />
        `;
        offset += dash;
        return segment;
      })
      .join("");

    const legendRows = grades
      .map((grade) => {
        const count = dist[grade] || 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        return `
          <div class="legend-row">
            <div class="legend-left">
              <span class="legend-swatch" style="background:${GRADE_COLORS[grade]}"></span>
              <span>Grade ${grade}</span>
            </div>
            <span class="legend-count">${count} (${pct}%)</span>
          </div>
        `;
      })
      .join("");

    el.gradeChartContainer.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 170 170" width="170" height="170" style="transform: rotate(-90deg);">
            <circle cx="85" cy="85" r="${radius}" fill="transparent" stroke="rgba(255,255,255,0.06)" stroke-width="18" />
            ${segments}
          </svg>
          <div class="donut-center">
            <strong>${total}</strong>
            <span>Students</span>
          </div>
        </div>
        <div class="chart-legend">${legendRows}</div>
      </div>
    `;
  }

  function renderCourseChart(courses) {
    if (!courses.length) {
      el.courseChartContainer.innerHTML = `<p style="text-align:center;color:var(--text-muted)">No courses recorded yet.</p>`;
      return;
    }

    const maxCount = Math.max(...courses.map((c) => c.count), 1);
    const topCourses = courses.slice(0, 6);

    el.courseChartContainer.innerHTML = `
      <div class="bar-list">
        ${topCourses
          .map((c) => {
            const widthPct = Math.max(8, Math.round((c.count / maxCount) * 100));
            return `
              <div>
                <div class="bar-item-header">
                  <span class="bar-item-name">${escapeHtml(c.course)}</span>
                  <span class="bar-item-meta">${c.count} student${c.count === 1 ? "" : "s"} · Avg ${formatMarks(c.average_marks)}%</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${widthPct}%"></div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderRecentStudents(students) {
    if (!students.length) {
      el.recentStudentsContainer.innerHTML = `<p style="color:var(--text-muted);margin:0;">No student records available yet.</p>`;
      return;
    }

    el.recentStudentsContainer.innerHTML = students
      .map(
        (s) => `
        <button class="recent-card" type="button" data-view-id="${escapeHtml(s.id)}">
          <div class="avatar-pill">${escapeHtml(getInitials(s.name))}</div>
          <div class="recent-info">
            <div class="recent-name">${escapeHtml(s.name)}</div>
            <div class="recent-sub">${escapeHtml(s.id)} · ${escapeHtml(s.course)}</div>
          </div>
          <span class="grade-badge grade-${escapeHtml(s.grade)}">${formatMarks(s.marks)}%</span>
        </button>
      `
      )
      .join("");

    el.recentStudentsContainer.querySelectorAll("[data-view-id]").forEach((btn) => {
      btn.addEventListener("click", () => viewStudentDetails(btn.dataset.viewId));
    });
  }

  function renderAnalyticsSection(stats) {
    const courses = stats.courses || [];
    if (!courses.length) {
      el.analyticsCoursesList.innerHTML = `<p style="color:var(--text-muted)">No course data available yet.</p>`;
    } else {
      el.analyticsCoursesList.innerHTML = courses
        .map(
          (c) => `
          <div class="analytics-row">
            <div>
              <div style="font-weight:600">${escapeHtml(c.course)}</div>
              <div style="font-size:12px;color:var(--text-secondary)">${c.count} enrolled student${c.count === 1 ? "" : "s"}</div>
            </div>
            <div style="text-align:right">
              <div class="mono" style="font-weight:700;color:var(--accent-cyan)">${formatMarks(c.average_marks)}%</div>
              <div style="font-size:11px;color:var(--text-muted)">Avg Marks</div>
            </div>
          </div>
        `
        )
        .join("");
    }

    const dist = stats.grade_distribution || {};
    el.analyticsGradeLegend.innerHTML = Object.keys(GRADE_DESCRIPTIONS)
      .map(
        (grade) => `
        <div class="analytics-row">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="grade-badge grade-${grade}">${grade}</span>
            <span style="font-size:13px">${GRADE_DESCRIPTIONS[grade]}</span>
          </div>
          <span class="mono" style="font-weight:600">${dist[grade] || 0}</span>
        </div>
      `
      )
      .join("");
  }

  function populateCourseControls(courses) {
    const currentValue = state.course;
    const options = [`<option value="">All Courses</option>`];
    const suggestions = [];

    courses.forEach((item) => {
      options.push(`<option value="${escapeHtml(item.course)}">${escapeHtml(item.course)} (${item.count})</option>`);
      suggestions.push(`<option value="${escapeHtml(item.course)}"></option>`);
    });

    el.courseFilter.innerHTML = options.join("");
    if (currentValue) {
      el.courseFilter.value = currentValue;
    }
    el.courseSuggestions.innerHTML = suggestions.join("");
  }

  // Load Students Table
  async function loadStudents() {
    state.isLoadingStudents = true;
    renderTableLoading(true);

    const params = new URLSearchParams({
      page: String(state.page),
      limit: String(state.limit),
      sort_by: state.sortBy,
      sort_order: state.sortOrder,
    });
    if (state.search.trim()) params.set("search", state.search.trim());
    if (state.course) params.set("course", state.course);

    try {
      const data = await apiFetch(`/students?${params.toString()}`);
      state.students = data.students || [];
      state.total = data.total ?? 0;
      state.page = data.page ?? 1;
      state.limit = data.limit ?? state.limit;
      state.totalPages = data.total_pages ?? Math.max(1, Math.ceil(state.total / state.limit));

      renderStudentsTable();
      renderPagination();
      updateSortIndicators();
      updateFilterResetButton();
      hideGlobalError();
    } catch (err) {
      showGlobalError("Failed to Load Students", err.message);
      state.students = [];
      renderStudentsTable();
    } finally {
      state.isLoadingStudents = false;
      renderTableLoading(false);
    }
  }

  function renderTableLoading(loading) {
    el.studentsLoadingState.classList.toggle("hidden", !loading);
    if (loading) {
      el.studentsTableWrapper.classList.add("hidden");
      el.studentsEmptyState.classList.add("hidden");
    }
  }

  function renderStudentsTable() {
    if (!state.students.length) {
      el.studentsTableWrapper.classList.add("hidden");
      el.studentsEmptyState.classList.remove("hidden");

      const hasFilters = Boolean(state.search.trim() || state.course);
      if (hasFilters) {
        el.emptyStateTitle.textContent = "No matching students";
        el.emptyStateSubtitle.textContent = "Try adjusting your search query or selected course filter.";
        el.emptyStateActionBtn.textContent = "Clear Filters";
        el.emptyStateActionBtn.dataset.mode = "clear";
      } else {
        el.emptyStateTitle.textContent = "No students enrolled yet";
        el.emptyStateSubtitle.textContent = "Add your first student record to start tracking courses and marks.";
        el.emptyStateActionBtn.textContent = "Add Student";
        el.emptyStateActionBtn.dataset.mode = "add";
      }
      return;
    }

    el.studentsEmptyState.classList.add("hidden");
    el.studentsTableWrapper.classList.remove("hidden");

    el.studentsTableBody.innerHTML = state.students
      .map((s) => {
        const marksPct = Math.min(100, Math.max(0, Number(s.marks) || 0));
        const barColor = getMarksBarColor(marksPct);
        return `
          <tr>
            <td class="mono" style="font-weight:600;color:#c7d2fe">${escapeHtml(s.id)}</td>
            <td>
              <div class="student-cell">
                <div class="avatar-pill">${escapeHtml(getInitials(s.name))}</div>
                <div>
                  <div class="student-cell-name">${escapeHtml(s.name)}</div>
                  <div class="student-cell-email">${escapeHtml(s.email)}</div>
                </div>
              </div>
            </td>
            <td>${escapeHtml(s.age)}</td>
            <td><span class="course-chip">${escapeHtml(s.course)}</span></td>
            <td>
              <div class="marks-cell">
                <span class="mono" style="min-width:46px">${formatMarks(s.marks)}%</span>
                <div class="marks-bar">
                  <span style="width:${marksPct}%;background:${barColor}"></span>
                </div>
              </div>
            </td>
            <td><span class="grade-badge grade-${escapeHtml(s.grade)}">${escapeHtml(s.grade)}</span></td>
            <td class="text-right">
              <div class="row-actions">
                <button class="icon-btn" type="button" data-action="view" data-id="${escapeHtml(s.id)}" title="View details" aria-label="View ${escapeHtml(s.name)}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
                <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHtml(s.id)}" title="Edit student" aria-label="Edit ${escapeHtml(s.name)}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button class="icon-btn danger" type="button" data-action="delete" data-id="${escapeHtml(s.id)}" title="Delete student" aria-label="Delete ${escapeHtml(s.name)}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderPagination() {
    const start = state.total === 0 ? 0 : (state.page - 1) * state.limit + 1;
    const end = Math.min(state.total, state.page * state.limit);
    el.paginationSummary.textContent = `Showing ${start}–${end} of ${state.total} student${state.total === 1 ? "" : "s"}`;
    el.pageIndicator.textContent = `Page ${state.page} of ${state.totalPages}`;
    el.prevPageBtn.disabled = state.page <= 1;
    el.nextPageBtn.disabled = state.page >= state.totalPages;
  }

  function updateSortIndicators() {
    document.querySelectorAll(".sortable-th").forEach((th) => {
      th.classList.toggle("sorted", th.dataset.sort === state.sortBy);
    });
    el.sortBySelect.value = state.sortBy;
    el.sortOrderLabel.textContent = state.sortOrder === "asc" ? "Asc" : "Desc";
  }

  function updateFilterResetButton() {
    const hasFilter = Boolean(state.search.trim() || state.course);
    el.resetFiltersBtn.classList.toggle("hidden", !hasFilter);
    el.clearSearchBtn.classList.toggle("hidden", !state.search);
  }

  // Student Form Validation & CRUD
  function clearFormErrors() {
    el.formApiError.classList.add("hidden");
    el.formApiError.textContent = "";
    ["Id", "Name", "Age", "Email", "Course", "Marks"].forEach((suffix) => {
      const errEl = document.getElementById(`error${suffix}`);
      const inputEl = document.getElementById(`field${suffix}`);
      if (errEl) errEl.textContent = "";
      if (inputEl) inputEl.classList.remove("invalid");
    });
  }

  function setFieldError(suffix, message) {
    const errEl = document.getElementById(`error${suffix}`);
    const inputEl = document.getElementById(`field${suffix}`);
    if (errEl) errEl.textContent = message;
    if (inputEl) inputEl.classList.add("invalid");
  }

  function validateStudentForm(isEdit) {
    clearFormErrors();
    let valid = true;

    const id = el.fieldId.value.trim();
    const name = el.fieldName.value.trim().replace(/\s+/g, " ");
    const ageRaw = el.fieldAge.value.trim();
    const email = el.fieldEmail.value.trim();
    const course = el.fieldCourse.value.trim().replace(/\s+/g, " ");
    const marksRaw = el.fieldMarks.value.trim();

    if (!isEdit) {
      if (!id) {
        setFieldError("Id", "Student ID is required.");
        valid = false;
      } else if (id.length > 10) {
        setFieldError("Id", "Student ID cannot exceed 10 characters.");
        valid = false;
      }
    }

    if (name.length < 2 || name.length > 50) {
      setFieldError("Name", "Name must be between 2 and 50 characters.");
      valid = false;
    } else if (!/^[A-Za-z ]+$/.test(name)) {
      setFieldError("Name", "Name must contain only alphabetic characters and spaces.");
      valid = false;
    }

    const age = Number(ageRaw);
    if (ageRaw === "" || !Number.isInteger(age) || age < 0 || age > 100) {
      setFieldError("Age", "Age must be a whole number between 0 and 100.");
      valid = false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setFieldError("Email", "Please enter a valid email address.");
      valid = false;
    }

    if (course.length < 2 || course.length > 100) {
      setFieldError("Course", "Course must be between 2 and 100 characters.");
      valid = false;
    }

    const marks = Number(marksRaw);
    if (marksRaw === "" || Number.isNaN(marks) || marks < 0 || marks > 100) {
      setFieldError("Marks", "Marks must be a number between 0 and 100.");
      valid = false;
    }

    return {
      valid,
      payload: {
        id,
        name,
        age,
        email,
        course,
        marks,
      },
    };
  }

  function openAddModal() {
    state.editingStudentId = null;
    clearFormErrors();
    el.studentForm.reset();
    el.fieldId.disabled = false;
    el.studentModalTitle.textContent = "Add New Student";
    el.studentModalSubtitle.textContent = "Create a new student record in PostgreSQL";
    el.saveStudentBtn.querySelector(".btn-label").textContent = "Create Student";
    openModal(el.studentModal);
    el.fieldId.focus();
  }

  async function openEditModal(studentId) {
    clearFormErrors();
    let student = state.students.find((s) => s.id === studentId);
    if (!student) {
      try {
        student = await apiFetch(`/students/${encodeURIComponent(studentId)}`);
      } catch (err) {
        showToast("Error", err.message, "error");
        return;
      }
    }

    state.editingStudentId = student.id;
    el.fieldId.value = student.id;
    el.fieldId.disabled = true;
    el.fieldName.value = student.name;
    el.fieldAge.value = student.age;
    el.fieldEmail.value = student.email;
    el.fieldCourse.value = student.course;
    el.fieldMarks.value = student.marks;

    el.studentModalTitle.textContent = `Edit Student (${student.id})`;
    el.studentModalSubtitle.textContent = "Update student details and academic score";
    el.saveStudentBtn.querySelector(".btn-label").textContent = "Save Changes";
    openModal(el.studentModal);
    el.fieldName.focus();
  }

  async function handleStudentSubmit(event) {
    event.preventDefault();
    const isEdit = Boolean(state.editingStudentId);
    const { valid, payload } = validateStudentForm(isEdit);
    if (!valid) return;

    const btnLabel = el.saveStudentBtn.querySelector(".btn-label");
    el.saveStudentBtn.disabled = true;
    btnLabel.textContent = isEdit ? "Saving..." : "Creating...";

    try {
      if (isEdit) {
        const { id: _ignore, ...updatePayload } = payload;
        await apiFetch(`/UpdateStudent/${encodeURIComponent(state.editingStudentId)}`, {
          method: "PUT",
          body: JSON.stringify(updatePayload),
        });
        showToast("Student Updated", `${payload.name} (${state.editingStudentId}) has been updated.`, "success");
      } else {
        await apiFetch("/students", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Student Created", `${payload.name} (${payload.id}) added to PostgreSQL.`, "success");
      }

      closeModal(el.studentModal);
      await refreshAllData();
    } catch (err) {
      el.formApiError.textContent = err.message;
      el.formApiError.classList.remove("hidden");
    } finally {
      el.saveStudentBtn.disabled = false;
      btnLabel.textContent = isEdit ? "Save Changes" : "Create Student";
    }
  }

  async function viewStudentDetails(studentId) {
    try {
      const student = await apiFetch(`/students/${encodeURIComponent(studentId)}`);
      state.activeDetailsStudent = student;

      el.detailsModalBody.innerHTML = `
        <div class="details-hero">
          <div class="avatar-pill" style="width:48px;height:48px;font-size:16px">${escapeHtml(getInitials(student.name))}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:17px;font-weight:700">${escapeHtml(student.name)}</div>
            <div style="font-size:12.5px;color:var(--text-secondary)">${escapeHtml(student.email)}</div>
          </div>
          <span class="grade-badge grade-${escapeHtml(student.grade)}" style="font-size:14px;height:30px;padding:0 12px">
            Grade ${escapeHtml(student.grade)}
          </span>
        </div>
        <div class="details-grid">
          <div class="detail-item">
            <div class="detail-label">Student ID</div>
            <div class="detail-value mono">${escapeHtml(student.id)}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Age</div>
            <div class="detail-value">${escapeHtml(student.age)} years</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Course</div>
            <div class="detail-value">${escapeHtml(student.course)}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Marks</div>
            <div class="detail-value mono">${formatMarks(student.marks)} / 100</div>
          </div>
          <div class="detail-item full">
            <div class="detail-label">Added On</div>
            <div class="detail-value">${escapeHtml(formatDate(student.created_at))}</div>
          </div>
        </div>
      `;
      openModal(el.detailsModal);
    } catch (err) {
      showToast("Unable to Load Student", err.message, "error");
    }
  }

  function openDeleteModal(studentId) {
    const student = state.students.find((s) => s.id === studentId) || state.activeDetailsStudent;
    state.deletingStudent = { id: studentId, name: student ? student.name : studentId };
    el.deleteConfirmText.innerHTML = `Are you sure you want to delete <strong>${escapeHtml(state.deletingStudent.name)}</strong> (<span class="mono">${escapeHtml(studentId)}</span>)? This permanently removes the record from PostgreSQL.`;
    openModal(el.deleteModal);
  }

  async function confirmDeleteStudent() {
    if (!state.deletingStudent) return;
    const { id, name } = state.deletingStudent;
    el.confirmDeleteBtn.disabled = true;
    el.confirmDeleteBtn.textContent = "Deleting...";

    try {
      await apiFetch(`/students/${encodeURIComponent(id)}`, { method: "DELETE" });
      closeModal(el.deleteModal);
      closeModal(el.detailsModal);
      showToast("Student Deleted", `${name} (${id}) removed from database.`, "success");

      if (state.students.length === 1 && state.page > 1) {
        state.page -= 1;
      }
      await refreshAllData();
    } catch (err) {
      showToast("Delete Failed", err.message, "error");
    } finally {
      el.confirmDeleteBtn.disabled = false;
      el.confirmDeleteBtn.textContent = "Delete Student";
      state.deletingStudent = null;
    }
  }

  // API Settings Modal
  function openApiSettingsModal() {
    el.apiUrlInput.value = state.apiBaseUrl;
    el.apiSettingsStatus.textContent = "";
    openModal(el.apiSettingsModal);
  }

  async function testCustomApiUrl() {
    const candidate = el.apiUrlInput.value.trim().replace(/\/+$/, "");
    if (!candidate) return;
    el.apiSettingsStatus.textContent = "Testing /health endpoint...";
    el.apiSettingsStatus.style.color = "var(--text-secondary)";
    try {
      const res = await fetch(`${candidate}/health`);
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.status === "healthy") {
        el.apiSettingsStatus.textContent = "Connection successful: API & PostgreSQL healthy.";
        el.apiSettingsStatus.style.color = "var(--accent-emerald)";
      } else {
        el.apiSettingsStatus.textContent = `Responded with HTTP ${res.status}.`;
        el.apiSettingsStatus.style.color = "var(--accent-amber)";
      }
    } catch {
      el.apiSettingsStatus.textContent = "Connection failed. Check URL, HTTPS, and CORS settings.";
      el.apiSettingsStatus.style.color = "var(--accent-rose)";
    }
  }

  async function saveApiSettings(event) {
    event.preventDefault();
    state.apiBaseUrl = window.APP_CONFIG.setApiBaseUrl(el.apiUrlInput.value);
    updateApiUiMeta();
    closeModal(el.apiSettingsModal);
    showToast("API Endpoint Updated", state.apiBaseUrl, "info");
    await initializeData();
  }

  async function resetApiSettings() {
    state.apiBaseUrl = window.APP_CONFIG.resetApiBaseUrl();
    el.apiUrlInput.value = state.apiBaseUrl;
    updateApiUiMeta();
    el.apiSettingsStatus.textContent = "Restored default endpoint.";
    el.apiSettingsStatus.style.color = "var(--text-secondary)";
    await initializeData();
  }

  async function refreshAllData() {
    await Promise.all([loadStats(), loadStudents()]);
  }

  async function initializeData() {
    updateApiUiMeta();
    const healthy = await checkHealth();
    if (healthy) {
      await refreshAllData();
    } else {
      await refreshAllData();
    }
  }

  // Event Wiring
  function bindEvents() {
    el.openSidebarBtn.addEventListener("click", openMobileSidebar);
    el.closeSidebarBtn.addEventListener("click", closeMobileSidebar);
    el.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    el.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.dataset.section));
    });

    document.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.dataset.jump));
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => closeModal(m));
      }
    });

    el.refreshAllBtn.addEventListener("click", () => initializeData());
    el.bannerRetryBtn.addEventListener("click", () => initializeData());
    el.bannerConfigBtn.addEventListener("click", openApiSettingsModal);
    el.openApiSettingsBtn.addEventListener("click", openApiSettingsModal);

    el.addStudentBtn.addEventListener("click", openAddModal);
    el.studentForm.addEventListener("submit", handleStudentSubmit);

    el.studentsTableBody.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === "view") viewStudentDetails(id);
      if (action === "edit") openEditModal(id);
      if (action === "delete") openDeleteModal(id);
    });

    el.detailsEditBtn.addEventListener("click", () => {
      if (!state.activeDetailsStudent) return;
      const id = state.activeDetailsStudent.id;
      closeModal(el.detailsModal);
      openEditModal(id);
    });

    el.detailsDeleteBtn.addEventListener("click", () => {
      if (!state.activeDetailsStudent) return;
      openDeleteModal(state.activeDetailsStudent.id);
    });

    el.confirmDeleteBtn.addEventListener("click", confirmDeleteStudent);

    // Search & filters
    el.searchInput.addEventListener("input", () => {
      window.clearTimeout(state.searchDebounceTimer);
      state.search = el.searchInput.value;
      updateFilterResetButton();
      state.searchDebounceTimer = window.setTimeout(() => {
        state.page = 1;
        loadStudents();
      }, 240);
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.search = "";
      state.page = 1;
      loadStudents();
    });

    el.courseFilter.addEventListener("change", () => {
      state.course = el.courseFilter.value;
      state.page = 1;
      loadStudents();
    });

    el.sortBySelect.addEventListener("change", () => {
      state.sortBy = el.sortBySelect.value;
      state.page = 1;
      loadStudents();
    });

    el.sortOrderBtn.addEventListener("click", () => {
      state.sortOrder = state.sortOrder === "asc" ? "desc" : "asc";
      state.page = 1;
      loadStudents();
    });

    document.querySelectorAll(".sortable-th").forEach((th) => {
      th.addEventListener("click", () => {
        const field = th.dataset.sort;
        if (state.sortBy === field) {
          state.sortOrder = state.sortOrder === "asc" ? "desc" : "asc";
        } else {
          state.sortBy = field;
          state.sortOrder = "asc";
        }
        state.page = 1;
        loadStudents();
      });
    });

    el.resetFiltersBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      el.courseFilter.value = "";
      state.search = "";
      state.course = "";
      state.page = 1;
      loadStudents();
    });

    el.emptyStateActionBtn.addEventListener("click", () => {
      if (el.emptyStateActionBtn.dataset.mode === "clear") {
        el.resetFiltersBtn.click();
      } else {
        openAddModal();
      }
    });

    // Pagination
    el.pageSizeSelect.addEventListener("change", () => {
      state.limit = Number(el.pageSizeSelect.value) || 10;
      state.page = 1;
      loadStudents();
    });

    el.prevPageBtn.addEventListener("click", () => {
      if (state.page > 1) {
        state.page -= 1;
        loadStudents();
      }
    });

    el.nextPageBtn.addEventListener("click", () => {
      if (state.page < state.totalPages) {
        state.page += 1;
        loadStudents();
      }
    });

    // API settings
    el.testApiUrlBtn.addEventListener("click", testCustomApiUrl);
    el.resetApiUrlBtn.addEventListener("click", resetApiSettings);
    el.apiSettingsForm.addEventListener("submit", saveApiSettings);
  }

  bindEvents();
  initializeData();
})();
