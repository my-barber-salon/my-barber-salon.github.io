// ==========================================
// منطق لوحة تحكم صاحب الصالون (admin.html)
// ==========================================
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  increment,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  db,
  DEFAULT_SETTINGS,
  STATUS_LABELS,
  formatPrice,
  escapeHtml,
  getLocalDateStr,
  formatDateAr,
  formatTime12h,
  getTimeGreeting,
  getFirstName,
  triggerHaptic,
  computeTimeSlots,
  showToast,
  toggleLoading,
  normalizePhone,
  formatWhatsAppPhone,
  copyToClipboard,
  customConfirm,
  initOfflineBanner,
  hideSplashScreen,
  saveBrandingCache,
  getBrandingCache,
} from "./firebase-config.js";

import {
  loginWithPhone,
  logoutUser,
  getUserProfile,
  subscribeAuth,
  translateAuthError,
} from "./auth.js";

// ==========================================
// حالة لوحة التحكم (Admin State)
// ==========================================
const state = {
  user: null,
  profile: null,
  settings: { ...DEFAULT_SETTINGS },
  services: [],
  bookings: [],
  blockedSlots: [],
  clients: [],
  filterDate: getLocalDateStr(),
  filterStatus: "all",
  bookingSearch: "",
  revFromDate: getLocalDateStr(),
  revToDate: getLocalDateStr(),
  soundEnabled: true,
  justLoggedIn: false,
  authReady: false,
  settingsReady: false,
  initialBookingsLoaded: false,
  knownBookingIds: new Set(),
  unsubs: [],
};

const PANEL_TITLES = {
  "panel-dashboard": "جدول المواعيد والطلبات",
  "panel-schedule": "حجز يدوي وحظر الأوقات",
  "panel-services": "إدارة الخدمات والأسعار",
  "panel-clients": "إدارة الزبائن والحظر",
  "panel-settings": "التحكم الشامل بالواجهة والإعدادات",
};

// ==========================================
// عناصر الواجهة (DOM Elements)
// ==========================================
const els = {
  splashLogoWrap: document.getElementById("splash-logo-wrap"),
  splashSalonName: document.getElementById("splash-salon-name"),
  splashSubtitle: document.getElementById("splash-subtitle"),
  authSection: document.getElementById("admin-auth-section"),
  adminAuthLogo: document.getElementById("admin-auth-logo"),
  adminAuthTitle: document.getElementById("admin-auth-title"),
  adminLayout: document.getElementById("admin-layout"),
  loginForm: document.getElementById("admin-login-form"),
  adminPhone: document.getElementById("admin-phone"),
  adminPassword: document.getElementById("admin-password"),
  notificationSound: document.getElementById("notification-sound"),

  // Sidebar & Topbar
  sidebarSalonName: document.getElementById("sidebar-salon-name"),
  sideLinks: document.querySelectorAll(".side-link"),
  mobNavBtns: document.querySelectorAll(".mob-nav-btn"),
  panels: document.querySelectorAll(".admin-panel"),
  sidePendingBadge: document.getElementById("side-pending-badge"),
  mobPendingBadge: document.getElementById("mob-pending-badge"),
  topbarTitle: document.getElementById("topbar-title"),
  adminGreeting: document.getElementById("admin-greeting"),
  topbarDate: document.getElementById("topbar-date"),
  quickToggleSalon: document.getElementById("quick-toggle-salon"),
  quickSalonStatusText: document.getElementById("quick-salon-status-text"),
  soundToggleBtn: document.getElementById("sound-toggle-btn"),
  logoutBtn: document.getElementById("admin-logout-btn"),
  mobLogoutBtn: document.getElementById("mobile-logout-btn"),

  // Dashboard & Revenue
  statTodayCount: document.getElementById("stat-today-count"),
  statPendingCount: document.getElementById("stat-pending-count"),
  statTodayRevenue: document.getElementById("stat-today-revenue"),
  statClientsCount: document.getElementById("stat-clients-count"),
  revQuickBtns: document.querySelectorAll(".rev-quick-btn"),
  revFromDate: document.getElementById("rev-from-date"),
  revToDate: document.getElementById("rev-to-date"),
  revCompletedTotal: document.getElementById("rev-completed-total"),
  revExpectedTotal: document.getElementById("rev-expected-total"),
  revCompletedCount: document.getElementById("rev-completed-count"),
  pendingSection: document.getElementById("pending-section"),
  pendingBookingsList: document.getElementById("pending-bookings-list"),
  quickDateBtns: document.querySelectorAll(".quick-date-btn"),
  filterDate: document.getElementById("filter-date"),
  bookingSearchInput: document.getElementById("booking-search-input"),
  filterStatus: document.getElementById("filter-status"),
  bookingsDayLabel: document.getElementById("bookings-day-label"),
  adminBookingsList: document.getElementById("admin-bookings-list"),

  // Schedule (Manual + Block)
  manualForm: document.getElementById("manual-booking-form"),
  manualName: document.getElementById("manual-name"),
  manualPhone: document.getElementById("manual-phone"),
  manualServicesChecklist: document.getElementById("manual-services-checklist"),
  manualDate: document.getElementById("manual-date"),
  manualTime: document.getElementById("manual-time"),
  manualNotes: document.getElementById("manual-notes"),

  blockForm: document.getElementById("block-slot-form"),
  blockDate: document.getElementById("block-date"),
  blockFullDay: document.getElementById("block-full-day"),
  blockTimeRange: document.getElementById("block-time-range"),
  blockStart: document.getElementById("block-start"),
  blockEnd: document.getElementById("block-end"),
  blockReason: document.getElementById("block-reason"),
  blockedSlotsList: document.getElementById("blocked-slots-list"),

  // Services
  openAddServiceBtn: document.getElementById("open-add-service-btn"),
  adminServicesList: document.getElementById("admin-services-list"),
  serviceModal: document.getElementById("service-modal"),
  serviceModalTitle: document.getElementById("service-modal-title"),
  closeServiceModal: document.getElementById("close-service-modal"),
  serviceForm: document.getElementById("service-form"),
  srvId: document.getElementById("srv-id"),
  srvName: document.getElementById("srv-name"),
  srvDesc: document.getElementById("srv-desc"),
  srvPrice: document.getElementById("srv-price"),
  srvDuration: document.getElementById("srv-duration"),
  srvIcon: document.getElementById("srv-icon"),
  srvOrder: document.getElementById("srv-order"),
  srvActive: document.getElementById("srv-active"),

  // Clients
  clientSearchInput: document.getElementById("client-search-input"),
  clientFilterStatus: document.getElementById("client-filter-status"),
  adminClientsList: document.getElementById("admin-clients-list"),

  // Settings
  settingsForm: document.getElementById("settings-form"),
  setSalonName: document.getElementById("set-salon-name"),
  setSalonTagline: document.getElementById("set-salon-tagline"),
  setSplashSubtitle: document.getElementById("set-splash-subtitle"),
  setLogoUrl: document.getElementById("set-logo-url"),
  setCurrency: document.getElementById("set-currency"),
  setShowAnnouncement: document.getElementById("set-show-announcement"),
  setAnnouncementText: document.getElementById("set-announcement-text"),
  setAddress: document.getElementById("set-address"),
  setPhone: document.getElementById("set-phone"),
  setWhatsapp: document.getElementById("set-whatsapp"),
  setMapUrl: document.getElementById("set-map-url"),
  setOpenTime: document.getElementById("set-open-time"),
  setCloseTime: document.getElementById("set-close-time"),
  setSlotInterval: document.getElementById("set-slot-interval"),
  setOffDays: document.getElementById("set-off-days"),
  setBookingOpen: document.getElementById("set-booking-open"),
  setAutoConfirm: document.getElementById("set-auto-confirm"),
  setMaxAdvanceDays: document.getElementById("set-max-advance-days"),
  setCancelHours: document.getElementById("set-cancel-hours"),
};

// ==========================================
// 1. تهيئة اللوحة والتحقق من صلاحية الأدمن
// ==========================================
function tryHideSplash() {
  if (state.authReady && state.settingsReady) {
    setTimeout(hideSplashScreen, 200);
  }
}

function renderAdminGreeting() {
  if (!els.adminGreeting) return;
  const firstName = getFirstName(state.profile?.fullName);
  const greeting = getTimeGreeting();
  els.adminGreeting.textContent = firstName
    ? `${greeting} يا ${firstName}`
    : greeting;
  els.adminGreeting.classList.remove("hidden");
}

function watchGeneralSettings() {
  onSnapshot(
    doc(db, "settings", "general"),
    (snap) => {
      state.settings = snap.exists()
        ? { ...DEFAULT_SETTINGS, ...snap.data() }
        : { ...DEFAULT_SETTINGS };
      saveBrandingCache(state.settings);
      applySettingsToAdminUI();
      populateSettingsForm();
      if (state.user) {
        renderDashboard();
        renderServicesAdmin();
        updateManualAvailableTimes();
      }
      state.settingsReady = true;
      tryHideSplash();
    },
    (err) => {
      console.error("Settings watch error:", err);
      state.settingsReady = true;
      tryHideSplash();
    },
  );
}

function init() {
  initOfflineBanner();

  const cached = getBrandingCache();
  if (cached) {
    state.settings = { ...state.settings, ...cached };
    applySettingsToAdminUI();
  }

  const todayStr = getLocalDateStr();
  state.filterDate = todayStr;
  state.revFromDate = todayStr;
  state.revToDate = todayStr;

  els.filterDate.value = todayStr;
  els.revFromDate.value = todayStr;
  els.revToDate.value = todayStr;
  els.manualDate.value = todayStr;
  els.blockDate.value = todayStr;
  els.topbarDate.textContent = formatDateAr(todayStr);

  updateSoundBtnUI();
  bindUIEvents();
  watchGeneralSettings();

  setTimeout(hideSplashScreen, 1200);

  subscribeAuth(async (user) => {
    cleanupAdminListeners();
    state.user = user;

    if (!user) {
      state.profile = null;
      state.justLoggedIn = false;
      if (els.adminGreeting) els.adminGreeting.classList.add("hidden");
      els.authSection.classList.remove("hidden");
      els.adminLayout.classList.add("hidden");
      toggleLoading(false);
      state.authReady = true;
      tryHideSplash();
      return;
    }

    try {
      const profile = await getUserProfile(user.uid);
      if (!profile || profile.role !== "admin") {
        showToast(
          "عذراً، هذا الحساب لا يملك صلاحية الدخول للوحة الإدارة",
          "error",
        );
        await logoutUser();
        toggleLoading(false);
        state.authReady = true;
        tryHideSplash();
        return;
      }

      state.profile = profile;
      renderAdminGreeting();

      if (state.justLoggedIn) {
        state.justLoggedIn = false;
        const firstName = getFirstName(profile.fullName);
        showToast(
          firstName ? `أهلاً بعودتك يا ${firstName}!` : "أهلاً بعودتك!",
          "success",
        );
      }

      els.authSection.classList.add("hidden");
      els.adminLayout.classList.remove("hidden");
      startAdminListeners();
    } catch (err) {
      console.error("Admin check error:", err);
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
      state.authReady = true;
      tryHideSplash();
    }
  });
}

function cleanupAdminListeners() {
  state.unsubs.forEach((fn) => typeof fn === "function" && fn());
  state.unsubs = [];
  state.initialBookingsLoaded = false;
  state.knownBookingIds.clear();
}

// ==========================================
// 2. المستمعات الحية لقاعدة البيانات
// ==========================================
function startAdminListeners() {
  state.unsubs.push(
    onSnapshot(collection(db, "services"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
      state.services = list;
      renderServicesAdmin();
      renderManualServicesChecklist();
    }),
  );

  state.unsubs.push(
    onSnapshot(collection(db, "bookings"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (!state.initialBookingsLoaded) {
        list.forEach((b) => state.knownBookingIds.add(b.id));
        state.initialBookingsLoaded = true;
      } else {
        list.forEach((b) => {
          if (!state.knownBookingIds.has(b.id)) {
            state.knownBookingIds.add(b.id);
            if (
              !b.isManual &&
              (b.status === "pending" || b.status === "confirmed")
            ) {
              triggerNewBookingAlert(b);
            }
          }
        });
      }

      state.bookings = list;
      renderDashboard();
      renderClientsAdmin();
      updateManualAvailableTimes();
    }),
  );

  state.unsubs.push(
    onSnapshot(collection(db, "blocked_slots"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) =>
        `${a.date} ${a.startTime || ""}`.localeCompare(
          `${b.date} ${b.startTime || ""}`,
        ),
      );
      state.blockedSlots = list;
      renderBlockedSlots();
      updateManualAvailableTimes();
    }),
  );

  state.unsubs.push(
    onSnapshot(collection(db, "users"), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => u.role !== "admin");
      list.sort((a, b) => {
        const aSec = a.createdAt?.seconds || 0;
        const bSec = b.createdAt?.seconds || 0;
        if (bSec !== aSec) return bSec - aSec;
        return (a.fullName || "").localeCompare(b.fullName || "", "ar");
      });
      state.clients = list;
      renderDashboardStats();
      renderClientsAdmin();
    }),
  );
}

// ==========================================
// 3. نظام الصوت والإشعارات للحجز الجديد
// ==========================================
let sharedAudioCtx = null;

document.addEventListener(
  "pointerdown",
  () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && !sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume();
      }
    } catch (_) {}
  },
  { once: true },
);

function playChimeFallback() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") sharedAudioCtx.resume();

    const notes = [880, 1174.66, 1318.5];
    notes.forEach((freq, i) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, sharedAudioCtx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(
        0.28,
        sharedAudioCtx.currentTime + i * 0.14 + 0.03,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        sharedAudioCtx.currentTime + i * 0.14 + 0.35,
      );
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(sharedAudioCtx.currentTime + i * 0.14);
      osc.stop(sharedAudioCtx.currentTime + i * 0.14 + 0.36);
    });
  } catch (e) {
    console.warn("Audio fallback unavailable:", e);
  }
}

function playNotificationSound() {
  if (!state.soundEnabled) return;
  if (els.notificationSound && els.notificationSound.getAttribute("src")) {
    els.notificationSound.currentTime = 0;
    const promise = els.notificationSound.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => playChimeFallback());
    }
  } else {
    playChimeFallback();
  }
}

function triggerNewBookingAlert(booking) {
  const servicesNames = (booking.services || []).map((s) => s.name).join(" + ");
  const dateText = formatDateAr(booking.date);
  const timeText = formatTime12h(booking.startTime);

  const msg = `تم حجز موعد جديد بتاريخ ${dateText} الساعة ${timeText} — الزبون: ${booking.userName || "زبون"}${servicesNames ? ` (${servicesNames})` : ""}`;

  showToast(msg, "warning");
  playNotificationSound();
  triggerHaptic([250, 120, 250]);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(`حجز جديد • ${state.settings.salonName || "الصالون"}`, {
      body: msg,
      tag: booking.id,
    });
  }
}

function updateSoundBtnUI() {
  els.soundToggleBtn.classList.toggle("sound-on", state.soundEnabled);
  els.soundToggleBtn.innerHTML = state.soundEnabled
    ? `<i class="fa-solid fa-bell"></i>`
    : `<i class="fa-solid fa-bell-slash"></i>`;
}

// ==========================================
// 4. الإحصائيات، تقارير الإيرادات (من-إلى)، وجدول اليوم
// ==========================================
function renderDashboardStats() {
  const todayStr = getLocalDateStr();
  const currency = state.settings.currency || "ل.س";

  const todayValid = state.bookings.filter(
    (b) =>
      b.date === todayStr && b.status !== "cancelled" && b.status !== "no_show",
  );
  const pendingAll = state.bookings.filter((b) => b.status === "pending");
  const todayRevenue = todayValid.reduce(
    (sum, b) => sum + (Number(b.totalPrice) || 0),
    0,
  );

  els.statTodayCount.textContent = todayValid.length;
  els.statPendingCount.textContent = pendingAll.length;
  els.statTodayRevenue.textContent = `${formatPrice(todayRevenue)} ${currency}`;
  els.statClientsCount.textContent = state.clients.length;

  const hasPending = pendingAll.length > 0;
  els.sidePendingBadge.textContent = pendingAll.length;
  els.mobPendingBadge.textContent = pendingAll.length;
  els.sidePendingBadge.classList.toggle("hidden", !hasPending);
  els.mobPendingBadge.classList.toggle("hidden", !hasPending);
}

function renderRevenueReport() {
  const currency = state.settings.currency || "ل.س";
  let from = state.revFromDate || getLocalDateStr();
  let to = state.revToDate || from;
  if (from > to) [from, to] = [to, from];

  const inRange = state.bookings.filter(
    (b) => b.date && b.date >= from && b.date <= to,
  );

  const completedList = inRange.filter((b) => b.status === "completed");
  const expectedList = inRange.filter(
    (b) => b.status === "confirmed" || b.status === "pending",
  );

  const completedTotal = completedList.reduce(
    (sum, b) => sum + (Number(b.totalPrice) || 0),
    0,
  );
  const expectedTotal = expectedList.reduce(
    (sum, b) => sum + (Number(b.totalPrice) || 0),
    0,
  );

  els.revCompletedTotal.textContent = `${formatPrice(completedTotal)} ${currency}`;
  els.revExpectedTotal.textContent = `${formatPrice(expectedTotal)} ${currency}`;
  els.revCompletedCount.textContent = completedList.length;
}

function renderDashboard() {
  renderDashboardStats();
  renderRevenueReport();

  const pendingList = state.bookings
    .filter((b) => b.status === "pending")
    .sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`),
    );

  els.pendingSection.classList.toggle("hidden", pendingList.length === 0);
  if (pendingList.length > 0) {
    els.pendingBookingsList.innerHTML = pendingList
      .map((b) => buildBookingCardHtml(b, true))
      .join("");
  }

  els.bookingsDayLabel.textContent = formatDateAr(state.filterDate);

  let dayList = state.bookings.filter((b) => b.date === state.filterDate);
  if (state.filterStatus !== "all") {
    dayList = dayList.filter((b) => b.status === state.filterStatus);
  }

  const q = (state.bookingSearch || "").trim().toLowerCase();
  if (q) {
    const qDigits = normalizePhone(q);
    dayList = dayList.filter((b) => {
      const nameMatch = (b.userName || "").toLowerCase().includes(q);
      const phoneMatch =
        (b.userPhone || "").toLowerCase().includes(q) ||
        (qDigits && normalizePhone(b.userPhone || "").includes(qDigits));
      return nameMatch || phoneMatch;
    });
  }

  dayList.sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));

  if (!dayList.length) {
    els.adminBookingsList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-chair"></i>
        <p>${q ? "لا توجد مواعيد مطابقة للبحث في هذا اليوم" : "لا توجد مواعيد مطابقة في هذا اليوم"}</p>
      </div>
    `;
    return;
  }

  els.adminBookingsList.innerHTML = dayList
    .map((b) => buildBookingCardHtml(b, false))
    .join("");
}

function buildBookingCardHtml(b, showDate) {
  const currency = state.settings.currency || "ل.س";
  const salonName = state.settings.salonName || DEFAULT_SETTINGS.salonName;
  const servicesHtml = (b.services || [])
    .map((s) => `<span class="b-tag">${escapeHtml(s.name)}</span>`)
    .join("");

  const cleanPhone = normalizePhone(b.userPhone);
  const waPhone = formatWhatsAppPhone(b.userPhone);
  const dateLabel = formatDateAr(b.date);
  const timeLabel = formatTime12h(b.startTime);

  const waText = encodeURIComponent(
    `مرحباً ${b.userName || ""}، بخصوص موعدك في ${salonName} بتاريخ ${b.date} الساعة ${timeLabel}`,
  );
  const remindText = encodeURIComponent(
    `مرحباً ${b.userName || ""}، تذكير بموعدك في ${salonName} بتاريخ ${dateLabel} الساعة ${timeLabel}. بانتظارك!`,
  );

  let actionBtns = "";
  if (b.status === "pending") {
    actionBtns += `
      <button type="button" class="btn-sm approve" data-action="status" data-id="${b.id}" data-status="confirmed">
        <i class="fa-solid fa-check"></i> قبول
      </button>
      <button type="button" class="btn-sm reject" data-action="status" data-id="${b.id}" data-status="cancelled">
        <i class="fa-solid fa-xmark"></i> رفض
      </button>
    `;
  } else if (b.status === "confirmed") {
    actionBtns += `
      <button type="button" class="btn-sm complete" data-action="status" data-id="${b.id}" data-status="completed">
        <i class="fa-solid fa-check-double"></i> تمت الحلاقة
      </button>
      <button type="button" class="btn-sm noshow" data-action="status" data-id="${b.id}" data-status="no_show">
        <i class="fa-solid fa-user-xmark"></i> لم يحضر
      </button>
      <button type="button" class="btn-sm reject" data-action="status" data-id="${b.id}" data-status="cancelled">
        <i class="fa-solid fa-ban"></i> إلغاء
      </button>
    `;
    if (cleanPhone) {
      actionBtns += `
        <a href="https://wa.me/${waPhone}?text=${remindText}" target="_blank" class="btn-sm remind">
          <i class="fa-regular fa-bell"></i> تذكير بالموعد
        </a>
      `;
    }
  } else {
    actionBtns += `
      <button type="button" class="btn-sm reject" data-action="delete-booking" data-id="${b.id}">
        <i class="fa-solid fa-trash"></i> حذف السجل
      </button>
    `;
  }

  if (cleanPhone) {
    actionBtns += `
      <button type="button" class="btn-sm copy" data-copy-phone="${escapeHtml(cleanPhone)}">
        <i class="fa-regular fa-copy"></i> نسخ الرقم
      </button>
      <a href="tel:${cleanPhone}" class="btn-sm call"><i class="fa-solid fa-phone"></i> اتصال</a>
      <a href="https://wa.me/${waPhone}?text=${waText}" target="_blank" class="btn-sm whatsapp"><i class="fa-brands fa-whatsapp"></i> واتساب</a>
    `;
  }

  return `
    <div class="booking-admin-card status-${b.status}">
      <div class="b-card-head">
        <span class="b-time-badge">
          <i class="fa-regular fa-clock"></i>
          ${showDate ? `${dateLabel} • ` : ""}${timeLabel} - ${formatTime12h(b.endTime)}
        </span>
        <span class="b-status-pill ${b.status}">${STATUS_LABELS[b.status] || b.status}</span>
      </div>

      <div class="b-client-row">
        <div>
          <strong>${escapeHtml(b.userName || "زبون")}</strong>
          ${b.isManual ? `<span class="manual-badge">حجز يدوي</span>` : ""}
        </div>
        <span>${escapeHtml(b.userPhone || "بدون رقم")}</span>
      </div>

      <div class="b-services-list">${servicesHtml}</div>
      ${b.notes ? `<div class="b-notes"><i class="fa-regular fa-comment-dots"></i> ${escapeHtml(b.notes)}</div>` : ""}

      <div class="b-meta-row">
        <span>المدة: ${b.totalDuration || 0} دقيقة</span>
        <strong>${formatPrice(b.totalPrice)} ${escapeHtml(currency)}</strong>
      </div>

      <div class="b-actions-row">${actionBtns}</div>
    </div>
  `;
}

async function updateBookingStatus(bookingId, newStatus) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return;

  triggerHaptic(15);
  toggleLoading(true);
  try {
    await updateDoc(doc(db, "bookings", bookingId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });

    if (
      newStatus === "no_show" &&
      booking.status !== "no_show" &&
      booking.userId &&
      booking.userId !== "manual"
    ) {
      await updateDoc(doc(db, "users", booking.userId), {
        noShowCount: increment(1),
      }).catch(() => {});
    }

    showToast(
      `تم تحديث حالة الموعد إلى: ${STATUS_LABELS[newStatus]}`,
      "success",
    );
  } catch (err) {
    console.error("Status update error:", err);
    showToast(translateAuthError(err), "error");
  } finally {
    toggleLoading(false);
  }
}

async function deleteBookingRecord(bookingId) {
  const ok = await customConfirm({
    title: "حذف سجل الموعد",
    message: "هل تريد حذف هذا السجل نهائياً؟ لا يمكن التراجع بعد الحذف.",
    confirmText: "نعم، حذف",
    cancelText: "إلغاء",
    danger: true,
  });
  if (!ok) return;

  toggleLoading(true);
  try {
    await deleteDoc(doc(db, "bookings", bookingId));
    showToast("تم حذف السجل", "info");
  } catch (err) {
    showToast(translateAuthError(err), "error");
  } finally {
    toggleLoading(false);
  }
}

// ==========================================
// 5. الحجز اليدوي وحظر الأوقات
// ==========================================
function renderManualServicesChecklist() {
  const currency = state.settings.currency || "ل.س";
  const activeServices = state.services.filter((s) => s.isActive !== false);

  if (!activeServices.length) {
    els.manualServicesChecklist.innerHTML = `<p class="muted-text">أضف خدمات أولاً من تبويب الخدمات والأسعار</p>`;
    return;
  }

  els.manualServicesChecklist.innerHTML = activeServices
    .map(
      (s) => `
      <label class="check-service-item">
        <span class="check-service-left">
          <input type="checkbox" class="manual-srv-checkbox" value="${escapeHtml(s.id)}" />
          <span>${escapeHtml(s.name)}</span>
        </span>
        <span class="check-service-meta">${s.duration} د • ${formatPrice(s.price)} ${escapeHtml(currency)}</span>
      </label>
    `,
    )
    .join("");
}

function getManualSelectedServices() {
  const checkedIds = Array.from(
    els.manualServicesChecklist.querySelectorAll(
      ".manual-srv-checkbox:checked",
    ),
  ).map((cb) => cb.value);
  return state.services.filter((s) => checkedIds.includes(s.id));
}

function updateManualAvailableTimes() {
  const dateStr = els.manualDate.value;
  const selected = getManualSelectedServices();

  if (!dateStr || !selected.length) {
    els.manualTime.innerHTML = `<option value="">اختر الخدمات والتاريخ أولاً</option>`;
    return;
  }

  const totalDuration = selected.reduce(
    (sum, s) => sum + (Number(s.duration) || 30),
    0,
  );
  const res = computeTimeSlots({
    dateStr,
    totalDuration,
    settings: state.settings,
    bookings: state.bookings,
    blockedSlots: state.blockedSlots,
    ignoreOffDays: true,
  });

  if (res.isFullDayBlocked) {
    els.manualTime.innerHTML = `<option value="">هذا اليوم محظور بالكامل</option>`;
    return;
  }

  const freeSlots = res.slots.filter((sl) => sl.available);
  if (!freeSlots.length) {
    els.manualTime.innerHTML = `<option value="">لا توجد أوقات شاغرة كافية بهذا اليوم</option>`;
    return;
  }

  els.manualTime.innerHTML = freeSlots
    .map(
      (sl) =>
        `<option value="${sl.startTime}|${sl.endTime}">${formatTime12h(sl.startTime)} - ${formatTime12h(sl.endTime)}</option>`,
    )
    .join("");
}

function renderBlockedSlots() {
  const todayStr = getLocalDateStr();
  const upcoming = state.blockedSlots.filter((b) => (b.date || "") >= todayStr);

  if (!upcoming.length) {
    els.blockedSlotsList.innerHTML = `<p class="muted-text">لا توجد أوقات محظورة حالياً</p>`;
    return;
  }

  els.blockedSlotsList.innerHTML = upcoming
    .map(
      (b) => `
      <div class="blocked-item">
        <div>
          <strong>${formatDateAr(b.date)} — ${
            b.fullDay
              ? "مغلق بالكامل"
              : `${formatTime12h(b.startTime)} إلى ${formatTime12h(b.endTime)}`
          }</strong>
          <span>${escapeHtml(b.reason || "بدون سبب محدد")}</span>
        </div>
        <button type="button" class="btn-sm reject" data-delete-block="${b.id}" title="إزالة الحظر">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `,
    )
    .join("");
}

// ==========================================
// 6. إدارة الخدمات والأسعار
// ==========================================
function renderServicesAdmin() {
  const currency = state.settings.currency || "ل.س";

  if (!state.services.length) {
    els.adminServicesList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-scissors"></i>
        <p>لم تقم بإضافة خدمات بعد. اضغط على "خدمة جديدة" للبدء.</p>
      </div>
    `;
    return;
  }

  els.adminServicesList.innerHTML = state.services
    .map(
      (s) => `
      <div class="service-admin-card ${s.isActive === false ? "inactive-service" : ""}">
        <div class="srv-head">
          <div class="srv-icon"><i class="fa-solid ${escapeHtml(s.icon || "fa-scissors")}"></i></div>
          <div class="srv-info">
            <h3>${escapeHtml(s.name)}</h3>
            <p>${escapeHtml(s.description || "بدون وصف")}</p>
          </div>
        </div>

        <div class="srv-badges">
          <span><i class="fa-regular fa-clock" style="color:var(--accent)"></i> ${s.duration} دقيقة</span>
          <span class="srv-price-badge">${formatPrice(s.price)} ${escapeHtml(currency)}</span>
          <span class="muted-text" style="margin-right:auto;">${s.isActive === false ? "مخفية" : "ظاهرة"}</span>
        </div>

        <div class="srv-actions">
          <button type="button" class="btn-sm edit" data-edit-service="${s.id}">
            <i class="fa-solid fa-pen"></i> تعديل
          </button>
          <button type="button" class="btn-sm call" data-toggle-service="${s.id}">
            <i class="fa-solid ${s.isActive === false ? "fa-eye" : "fa-eye-slash"}"></i>
            ${s.isActive === false ? "إظهار" : "إخفاء"}
          </button>
          <button type="button" class="btn-sm reject" data-delete-service="${s.id}">
            <i class="fa-solid fa-trash"></i> حذف
          </button>
        </div>
      </div>
    `,
    )
    .join("");
}

function openServiceModal(service = null) {
  triggerHaptic(12);
  if (service) {
    els.serviceModalTitle.innerHTML = `<i class="fa-solid fa-pen"></i> تعديل الخدمة`;
    els.srvId.value = service.id;
    els.srvName.value = service.name || "";
    els.srvDesc.value = service.description || "";
    els.srvPrice.value = service.price ?? "";
    els.srvDuration.value = service.duration ?? 30;
    els.srvIcon.value = service.icon || "fa-scissors";
    els.srvOrder.value = service.order ?? 1;
    els.srvActive.checked = service.isActive !== false;
  } else {
    els.serviceModalTitle.innerHTML = `<i class="fa-solid fa-scissors"></i> إضافة خدمة جديدة`;
    els.serviceForm.reset();
    els.srvId.value = "";
    els.srvDuration.value = 30;
    els.srvOrder.value = state.services.length + 1;
    els.srvActive.checked = true;
  }
  els.serviceModal.classList.remove("hidden");
}

// ==========================================
// 7. إدارة الزبائن والحظر
// ==========================================
function renderClientsAdmin() {
  const q = (els.clientSearchInput.value || "").trim().toLowerCase();
  const statusFilter = els.clientFilterStatus.value;

  const filtered = state.clients.filter((c) => {
    const clientBookingsCount = state.bookings.filter(
      (b) => b.userId === c.uid || b.userId === c.id,
    ).length;

    const matchesSearch =
      !q ||
      (c.fullName || "").toLowerCase().includes(q) ||
      (c.phone || "").includes(q);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "blocked" && c.isBlocked) ||
      (statusFilter === "active" && !c.isBlocked) ||
      (statusFilter === "no_bookings" && clientBookingsCount === 0);

    return matchesSearch && matchesStatus;
  });

  if (!filtered.length) {
    els.adminClientsList.innerHTML = `
      <div class="empty-box">
        <i class="fa-solid fa-users"></i>
        <p>لا يوجد زبائن مطابقون للبحث</p>
      </div>
    `;
    return;
  }

  els.adminClientsList.innerHTML = filtered
    .map((c) => {
      const clientBookingsCount = state.bookings.filter(
        (b) => b.userId === c.uid || b.userId === c.id,
      ).length;
      const cleanPhone = normalizePhone(c.phone);
      const waPhone = formatWhatsAppPhone(c.phone);
      const joinedDate = c.createdAt?.toDate
        ? formatDateAr(getLocalDateStr(c.createdAt.toDate()))
        : "";

      const statusBadge = c.isBlocked
        ? `<span class="b-status-pill cancelled">محظور</span>`
        : clientBookingsCount === 0
          ? `<span class="b-status-pill pending">حساب جديد</span>`
          : `<span class="b-status-pill confirmed">نشط</span>`;

      return `
        <div class="client-card ${c.isBlocked ? "is-blocked" : ""}">
          <div class="client-head">
            <div class="client-avatar"><i class="fa-solid fa-user"></i></div>
            <div class="client-meta">
              <h3>${escapeHtml(c.fullName || "زبون")}</h3>
              <p>${escapeHtml(c.phone || "")}</p>
              ${joinedDate ? `<small class="muted-text">انضم: ${escapeHtml(joinedDate)}</small>` : ""}
            </div>
            ${statusBadge}
          </div>

          <div class="client-stats">
            <span>الحجوزات: <strong>${clientBookingsCount}</strong></span>
            <span>عدم حضور: <strong style="color:${c.noShowCount > 0 ? "var(--danger)" : "inherit"}">${c.noShowCount || 0}</strong></span>
          </div>

          <div class="client-actions">
            <button type="button" class="btn-sm ${c.isBlocked ? "approve" : "reject"}" data-toggle-block-user="${c.id}">
              <i class="fa-solid ${c.isBlocked ? "fa-unlock" : "fa-ban"}"></i>
              ${c.isBlocked ? "فك الحظر" : "حظر الحساب"}
            </button>
            ${
              cleanPhone
                ? `<button type="button" class="btn-sm copy" data-copy-phone="${escapeHtml(cleanPhone)}" title="نسخ الرقم"><i class="fa-regular fa-copy"></i></button>
                   <a href="tel:${cleanPhone}" class="btn-sm call" title="اتصال"><i class="fa-solid fa-phone"></i></a>
                   <a href="https://wa.me/${waPhone}" target="_blank" class="btn-sm whatsapp" title="واتساب"><i class="fa-brands fa-whatsapp"></i></a>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");
}

// ==========================================
// 8. التحكم الشامل بالإعدادات وواجهة الزبون
// ==========================================
function applySettingsToAdminUI() {
  const s = state.settings;
  const name = s.salonName || DEFAULT_SETTINGS.salonName;
  const splashSub = s.splashSubtitle || DEFAULT_SETTINGS.splashSubtitle;

  document.title = `لوحة التحكم • ${name}`;
  els.sidebarSalonName.textContent = name;
  if (els.adminAuthTitle) els.adminAuthTitle.textContent = `إدارة ${name}`;
  if (els.splashSalonName) els.splashSalonName.textContent = name;
  if (els.splashSubtitle) els.splashSubtitle.textContent = splashSub;

  const logoHtml = s.logoUrl
    ? `<img src="${escapeHtml(s.logoUrl)}" alt="${escapeHtml(name)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.parentElement.innerHTML='<i class=\\'fa-solid fa-user-shield\\'></i>'" />`
    : `<i class="fa-solid fa-user-shield"></i>`;

  if (els.splashLogoWrap) els.splashLogoWrap.innerHTML = logoHtml;
  if (els.adminAuthLogo) els.adminAuthLogo.innerHTML = logoHtml;

  const isOpen = s.isBookingOpen !== false;
  els.quickToggleSalon.className = `pill-toggle ${isOpen ? "open" : "closed"}`;
  els.quickSalonStatusText.textContent = isOpen ? "الحجز مفتوح" : "الحجز مغلق";
}

function populateSettingsForm() {
  const s = state.settings;
  els.setSalonName.value = s.salonName || "";
  els.setSalonTagline.value = s.salonTagline || "";
  if (els.setSplashSubtitle) {
    els.setSplashSubtitle.value = s.splashSubtitle || "";
  }
  els.setLogoUrl.value = s.logoUrl || "";
  els.setCurrency.value = s.currency || "ل.س";
  els.setShowAnnouncement.checked = Boolean(s.showAnnouncement);
  els.setAnnouncementText.value = s.announcementText || "";

  els.setAddress.value = s.address || "";
  els.setPhone.value = s.phone || "";
  els.setWhatsapp.value = s.whatsapp || "";
  els.setMapUrl.value = s.mapUrl || "";

  els.setOpenTime.value = s.openTime || "10:00";
  els.setCloseTime.value = s.closeTime || "22:00";
  els.setSlotInterval.value = String(s.slotInterval || 30);

  const offSet = new Set((s.offDays || []).map(Number));
  els.setOffDays.querySelectorAll("input[type=checkbox]").forEach((cb) => {
    cb.checked = offSet.has(Number(cb.value));
  });

  els.setBookingOpen.checked = s.isBookingOpen !== false;
  els.setAutoConfirm.checked = Boolean(s.autoConfirm);
  els.setMaxAdvanceDays.value = s.maxAdvanceDays ?? 30;
  els.setCancelHours.value = s.cancelHoursBefore ?? 2;
}

// ==========================================
// 9. التنقل وربط كافة الأحداث
// ==========================================
function switchPanel(panelId) {
  triggerHaptic(12);
  els.panels.forEach((p) => p.classList.toggle("active", p.id === panelId));
  els.sideLinks.forEach((btn) =>
    btn.classList.toggle("active", btn.dataset.panel === panelId),
  );
  els.mobNavBtns.forEach((btn) =>
    btn.classList.toggle("active", btn.dataset.panel === panelId),
  );
  els.topbarTitle.textContent = PANEL_TITLES[panelId] || "لوحة التحكم";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function bindUIEvents() {
  // تسجيل دخول الأدمن
  els.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    toggleLoading(true);
    state.justLoggedIn = true;
    try {
      await loginWithPhone(els.adminPhone.value, els.adminPassword.value);
      els.loginForm.reset();
    } catch (err) {
      state.justLoggedIn = false;
      showToast(translateAuthError(err), "error");
      toggleLoading(false);
    }
  });

  // تسجيل الخروج
  const handleLogout = async () => {
    const ok = await customConfirm({
      title: "تسجيل الخروج",
      message: "هل تريد تسجيل الخروج من لوحة التحكم الآن؟",
      confirmText: "نعم، خروج",
      cancelText: "إلغاء",
      danger: true,
    });
    if (!ok) return;

    toggleLoading(true);
    try {
      await logoutUser();
      showToast("تم تسجيل الخروج", "info");
    } catch (err) {
      showToast(translateAuthError(err), "error");
      toggleLoading(false);
    }
  };
  els.logoutBtn.addEventListener("click", handleLogout);
  els.mobLogoutBtn.addEventListener("click", handleLogout);

  // التنقل بين التبويبات
  [...els.sideLinks, ...els.mobNavBtns].forEach((btn) => {
    btn.addEventListener("click", () => switchPanel(btn.dataset.panel));
  });

  // نسخ رقم الزبون من أي مكان باللوحة
  els.adminLayout.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-phone]");
    if (!copyBtn) return;
    copyToClipboard(copyBtn.dataset.copyPhone, "رقم الزبون");
  });

  // أزرار وفلاتر تقارير الإيرادات (من تاريخ إلى تاريخ)
  els.revQuickBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(10);
      const now = new Date();
      const toStr = getLocalDateStr(now);
      let fromDt = new Date(now);

      if (btn.dataset.revRange === "week") {
        fromDt.setDate(now.getDate() - 6);
      } else if (btn.dataset.revRange === "month") {
        fromDt = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      const fromStr = getLocalDateStr(fromDt);
      state.revFromDate = fromStr;
      state.revToDate = toStr;
      els.revFromDate.value = fromStr;
      els.revToDate.value = toStr;

      els.revQuickBtns.forEach((b) => b.classList.toggle("active", b === btn));
      renderRevenueReport();
    });
  });

  const onRevDateChange = () => {
    state.revFromDate = els.revFromDate.value || getLocalDateStr();
    state.revToDate = els.revToDate.value || state.revFromDate;
    els.revQuickBtns.forEach((b) => b.classList.remove("active"));
    renderRevenueReport();
  };
  els.revFromDate.addEventListener("change", onRevDateChange);
  els.revToDate.addEventListener("change", onRevDateChange);

  // زر التبديل السريع لحالة الحجز بالأعلى
  els.quickToggleSalon.addEventListener("click", async () => {
    triggerHaptic(15);
    const nextState = !(state.settings.isBookingOpen !== false);
    try {
      await setDoc(
        doc(db, "settings", "general"),
        { isBookingOpen: nextState },
        { merge: true },
      );
      showToast(
        nextState ? "تم فتح استقبال الحجوزات" : "تم إيقاف الحجز مؤقتاً",
        nextState ? "success" : "warning",
      );
    } catch (err) {
      showToast(translateAuthError(err), "error");
    }
  });

  // زر تفعيل/اختبار صوت وإشعارات التنبيه
  els.soundToggleBtn.addEventListener("click", async () => {
    triggerHaptic(12);
    if ("Notification" in window && Notification.permission === "default") {
      const perm = await Notification.requestPermission();
      state.soundEnabled = true;
      updateSoundBtnUI();
      playNotificationSound();
      showToast(
        perm === "granted"
          ? "تم تفعيل الإشعارات وصوت التنبيه بنجاح"
          : "تم تفعيل الصوت داخل اللوحة",
        "success",
      );
      return;
    }

    state.soundEnabled = !state.soundEnabled;
    updateSoundBtnUI();
    if (state.soundEnabled) {
      playNotificationSound();
      showToast("تم تفعيل صوت وإشعارات الحجوزات الجديدة", "success");
    } else {
      showToast("تم كتم صوت التنبيهات", "info");
    }
  });

  // فلاتر والبحث السريع في جدول اليوم
  els.quickDateBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(10);
      const d = new Date();
      if (btn.dataset.quickDate === "tomorrow") d.setDate(d.getDate() + 1);
      const dateStr = getLocalDateStr(d);
      state.filterDate = dateStr;
      els.filterDate.value = dateStr;
      els.quickDateBtns.forEach((b) => b.classList.toggle("active", b === btn));
      renderDashboard();
    });
  });

  els.filterDate.addEventListener("change", () => {
    state.filterDate = els.filterDate.value || getLocalDateStr();
    els.quickDateBtns.forEach((b) => b.classList.remove("active"));
    renderDashboard();
  });

  if (els.bookingSearchInput) {
    els.bookingSearchInput.addEventListener("input", () => {
      state.bookingSearch = els.bookingSearchInput.value;
      renderDashboard();
    });
  }

  els.filterStatus.addEventListener("change", () => {
    state.filterStatus = els.filterStatus.value;
    renderDashboard();
  });

  // أزرار إجراءات بطاقات الحجز
  document.getElementById("panel-dashboard").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (action === "status") {
      updateBookingStatus(id, btn.dataset.status);
    } else if (action === "delete-booking") {
      deleteBookingRecord(id);
    }
  });

  // الحجز اليدوي
  els.manualServicesChecklist.addEventListener(
    "change",
    updateManualAvailableTimes,
  );
  els.manualDate.addEventListener("change", updateManualAvailableTimes);

  els.manualForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const selected = getManualSelectedServices();
    if (!selected.length) {
      showToast("اختر خدمة واحدة على الأقل", "warning");
      return;
    }
    const timeVal = els.manualTime.value;
    if (!timeVal || !timeVal.includes("|")) {
      showToast("يرجى اختيار وقت متاح", "warning");
      return;
    }

    const [startTime, endTime] = timeVal.split("|");
    const totalPrice = selected.reduce(
      (sum, s) => sum + (Number(s.price) || 0),
      0,
    );
    const totalDuration = selected.reduce(
      (sum, s) => sum + (Number(s.duration) || 30),
      0,
    );

    toggleLoading(true);
    try {
      await addDoc(collection(db, "bookings"), {
        userId: "manual",
        userName: els.manualName.value.trim(),
        userPhone: normalizePhone(els.manualPhone.value),
        services: selected.map((s) => ({
          id: s.id,
          name: s.name,
          price: Number(s.price) || 0,
          duration: Number(s.duration) || 30,
        })),
        totalPrice,
        totalDuration,
        date: els.manualDate.value,
        startTime,
        endTime,
        status: "confirmed",
        isManual: true,
        notes: els.manualNotes.value.trim(),
        createdAt: serverTimestamp(),
      });

      triggerHaptic([15, 30, 15]);
      els.manualForm.reset();
      els.manualDate.value = getLocalDateStr();
      updateManualAvailableTimes();
      showToast("تم تثبيت الحجز اليدوي وإغلاق الوقت بالتطبيق", "success");
    } catch (err) {
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
    }
  });

  // حظر وقت أو يوم كامل
  els.blockFullDay.addEventListener("change", () => {
    els.blockTimeRange.classList.toggle("hidden", els.blockFullDay.checked);
  });

  els.blockForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fullDay = els.blockFullDay.checked;
    const startTime = els.blockStart.value;
    const endTime = els.blockEnd.value;

    if (!fullDay && startTime >= endTime) {
      showToast("وقت النهاية يجب أن يكون بعد وقت البداية", "warning");
      return;
    }

    toggleLoading(true);
    try {
      await addDoc(collection(db, "blocked_slots"), {
        date: els.blockDate.value,
        fullDay,
        startTime: fullDay ? "00:00" : startTime,
        endTime: fullDay ? "23:59" : endTime,
        reason: els.blockReason.value.trim(),
        createdAt: serverTimestamp(),
      });
      triggerHaptic(15);
      els.blockReason.value = "";
      showToast("تم حظر الوقت بنجاح", "success");
    } catch (err) {
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
    }
  });

  els.blockedSlotsList.addEventListener("click", async (e) => {
    const delBtn = e.target.closest("[data-delete-block]");
    if (!delBtn) return;

    const ok = await customConfirm({
      title: "إزالة حظر الوقت",
      message: "هل تريد فك الحظر وإعادة فتح هذا الوقت للزبائن؟",
      confirmText: "نعم، فتح الوقت",
      cancelText: "إلغاء",
    });
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "blocked_slots", delBtn.dataset.deleteBlock));
      showToast("تم إزالة الحظر وإعادة فتح الوقت", "success");
    } catch (err) {
      showToast(translateAuthError(err), "error");
    }
  });

  // إدارة الخدمات
  els.openAddServiceBtn.addEventListener("click", () => openServiceModal(null));
  els.closeServiceModal.addEventListener("click", () =>
    els.serviceModal.classList.add("hidden"),
  );
  els.serviceModal.addEventListener("click", (e) => {
    if (e.target === els.serviceModal) els.serviceModal.classList.add("hidden");
  });

  els.serviceForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = els.srvId.value;
    const payload = {
      name: els.srvName.value.trim(),
      description: els.srvDesc.value.trim(),
      price: Number(els.srvPrice.value) || 0,
      duration: Number(els.srvDuration.value) || 30,
      icon: els.srvIcon.value || "fa-scissors",
      order: Number(els.srvOrder.value) || 1,
      isActive: els.srvActive.checked,
      updatedAt: serverTimestamp(),
    };

    toggleLoading(true);
    try {
      if (id) {
        await updateDoc(doc(db, "services", id), payload);
        showToast("تم تحديث الخدمة بنجاح", "success");
      } else {
        await addDoc(collection(db, "services"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast("تمت إضافة الخدمة الجديدة", "success");
      }
      triggerHaptic(15);
      els.serviceModal.classList.add("hidden");
    } catch (err) {
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
    }
  });

  els.adminServicesList.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-edit-service]");
    if (editBtn) {
      const srv = state.services.find(
        (s) => s.id === editBtn.dataset.editService,
      );
      if (srv) openServiceModal(srv);
      return;
    }

    const toggleBtn = e.target.closest("[data-toggle-service]");
    if (toggleBtn) {
      const srv = state.services.find(
        (s) => s.id === toggleBtn.dataset.toggleService,
      );
      if (!srv) return;
      triggerHaptic(12);
      try {
        await updateDoc(doc(db, "services", srv.id), {
          isActive: !(srv.isActive !== false),
        });
        showToast(
          srv.isActive === false
            ? "تم إظهار الخدمة للزبائن"
            : "تم إخفاء الخدمة مؤقتاً",
          "info",
        );
      } catch (err) {
        showToast(translateAuthError(err), "error");
      }
      return;
    }

    const delBtn = e.target.closest("[data-delete-service]");
    if (delBtn) {
      const ok = await customConfirm({
        title: "حذف الخدمة",
        message: "هل أنت متأكد من حذف هذه الخدمة نهائياً من قائمة الصالون؟",
        confirmText: "نعم، حذف",
        cancelText: "إلغاء",
        danger: true,
      });
      if (!ok) return;

      try {
        await deleteDoc(doc(db, "services", delBtn.dataset.deleteService));
        showToast("تم حذف الخدمة", "info");
      } catch (err) {
        showToast(translateAuthError(err), "error");
      }
    }
  });

  // إدارة الزبائن والحظر
  els.clientSearchInput.addEventListener("input", renderClientsAdmin);
  els.clientFilterStatus.addEventListener("change", renderClientsAdmin);

  els.adminClientsList.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-toggle-block-user]");
    if (!btn) return;
    const client = state.clients.find(
      (c) => c.id === btn.dataset.toggleBlockUser,
    );
    if (!client) return;

    const nextBlocked = !client.isBlocked;
    const ok = await customConfirm({
      title: nextBlocked ? "حظر حساب زبون" : "فك حظر الحساب",
      message: nextBlocked
        ? `هل تريد حظر حساب "${client.fullName}" ومنعه من إجراء حجوزات جديدة؟`
        : `هل تريد فك الحظر عن "${client.fullName}" والسماح له بالحجز مجدداً؟`,
      confirmText: nextBlocked ? "نعم، حظر الحساب" : "نعم، فك الحظر",
      cancelText: "إلغاء",
      danger: nextBlocked,
    });
    if (!ok) return;

    try {
      await updateDoc(doc(db, "users", client.id), { isBlocked: nextBlocked });
      showToast(
        nextBlocked ? "تم حظر الحساب بنجاح" : "تم فك الحظر عن الحساب",
        nextBlocked ? "warning" : "success",
      );
    } catch (err) {
      showToast(translateAuthError(err), "error");
    }
  });

  // حفظ الإعدادات الشاملة
  els.settingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const offDays = Array.from(
      els.setOffDays.querySelectorAll("input[type=checkbox]:checked"),
    ).map((cb) => Number(cb.value));

    const payload = {
      salonName: els.setSalonName.value.trim() || DEFAULT_SETTINGS.salonName,
      salonTagline: els.setSalonTagline.value.trim(),
      splashSubtitle:
        els.setSplashSubtitle.value.trim() || DEFAULT_SETTINGS.splashSubtitle,
      logoUrl: els.setLogoUrl.value.trim(),
      currency: els.setCurrency.value.trim() || "ل.س",
      showAnnouncement: els.setShowAnnouncement.checked,
      announcementText: els.setAnnouncementText.value.trim(),
      address: els.setAddress.value.trim(),
      phone: normalizePhone(els.setPhone.value),
      whatsapp: normalizePhone(els.setWhatsapp.value),
      mapUrl: els.setMapUrl.value.trim(),
      openTime: els.setOpenTime.value || "10:00",
      closeTime: els.setCloseTime.value || "22:00",
      slotInterval: Number(els.setSlotInterval.value) || 30,
      offDays,
      isBookingOpen: els.setBookingOpen.checked,
      autoConfirm: els.setAutoConfirm.checked,
      maxAdvanceDays: Math.max(
        1,
        Math.min(30, Number(els.setMaxAdvanceDays.value) || 30),
      ),
      cancelHoursBefore: Math.max(0, Number(els.setCancelHours.value) || 0),
      updatedAt: serverTimestamp(),
    };

    toggleLoading(true);
    try {
      await setDoc(doc(db, "settings", "general"), payload, { merge: true });
      saveBrandingCache(payload);
      triggerHaptic([15, 30, 15]);
      showToast("تم حفظ الإعدادات وتحديث واجهة الزبون فوراً!", "success");
    } catch (err) {
      console.error("Save settings error:", err);
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
    }
  });
}

// تشغيل لوحة التحكم
init();
