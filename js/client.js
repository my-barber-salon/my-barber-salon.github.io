// ==========================================
// منطق واجهة الزبون الكامل (index.html)
// ==========================================
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  query,
  where,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  db,
  DEFAULT_SETTINGS,
  DAY_NAMES_AR,
  MONTH_NAMES_AR,
  STATUS_LABELS,
  formatPrice,
  escapeHtml,
  getLocalDateStr,
  formatDateAr,
  timeToMinutes,
  formatTime12h,
  getTimeGreeting,
  getFirstName,
  triggerHaptic,
  computeTimeSlots,
  showToast,
  toggleLoading,
  normalizePhone,
  formatWhatsAppPhone,
  customConfirm,
  initOfflineBanner,
  hideSplashScreen,
  saveBrandingCache,
  getBrandingCache,
} from "./firebase-config.js";

import {
  registerClient,
  loginWithPhone,
  logoutUser,
  watchUserProfile,
  updateUserProfile,
  subscribeAuth,
  translateAuthError,
} from "./auth.js";

// ==========================================
// حالة التطبيق (App State)
// ==========================================
const state = {
  user: null,
  profile: null,
  settings: { ...DEFAULT_SETTINGS },
  services: [],
  servicesLoaded: false,
  selectedServiceIds: new Set(),
  myBookings: [],
  selectedDate: null,
  selectedSlot: null,
  calYear: null,
  calMonth: null,
  isSubmittingBooking: false,
  justLoggedIn: false,
  authReady: false,
  settingsReady: false,
  dayBookings: [],
  dayBlockedSlots: [],
  unsubProfile: null,
  unsubMyBookings: null,
  unsubDayBookings: null,
  unsubDayBlocks: null,
};

// ==========================================
// عناصر الواجهة (DOM Elements)
// ==========================================
const els = {
  splashLogoWrap: document.getElementById("splash-logo-wrap"),
  splashSalonName: document.getElementById("splash-salon-name"),
  splashSubtitle: document.getElementById("splash-subtitle"),
  authSection: document.getElementById("auth-section"),
  blockedSection: document.getElementById("blocked-section"),
  mainApp: document.getElementById("main-app"),

  // Hero Slider
  appHeader: document.getElementById("app-header"),
  heroSlides: document.getElementById("hero-slides"),
  heroDots: document.getElementById("hero-dots"),

  // Greeting & Home Booking Banner
  userGreetingBar: document.getElementById("user-greeting-bar"),
  userGreetingLabel: document.getElementById("user-greeting-label"),
  homeBookingBanner: document.getElementById("home-booking-banner"),
  homeBookingStatus: document.getElementById("home-booking-status"),
  homeBookingMeta: document.getElementById("home-booking-meta"),
  navBookingsDot: document.getElementById("nav-bookings-dot"),

  // Auth
  authLogoWrap: document.getElementById("auth-logo-wrap"),
  authSalonName: document.getElementById("auth-salon-name"),
  authSalonTagline: document.getElementById("auth-salon-tagline"),
  authTabBtns: document.querySelectorAll(".auth-tab-btn"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  loginPhone: document.getElementById("login-phone"),
  loginPassword: document.getElementById("login-password"),
  regName: document.getElementById("reg-name"),
  regPhone: document.getElementById("reg-phone"),
  regPassword: document.getElementById("reg-password"),

  // Blocked
  blockedWaBtn: document.getElementById("blocked-whatsapp-btn"),
  blockedLogoutBtn: document.getElementById("blocked-logout-btn"),

  // Header & Announcement
  salonLogoWrap: document.getElementById("salon-logo-wrap"),
  salonName: document.getElementById("salon-name"),
  salonTagline: document.getElementById("salon-tagline"),
  salonStatusBadge: document.getElementById("salon-status-badge"),
  headerHours: document.getElementById("header-hours"),
  announcementBar: document.getElementById("announcement-bar"),
  announcementText: document.getElementById("announcement-text"),

  // Services
  servicesList: document.getElementById("services-list"),
  selectedCountBadge: document.getElementById("selected-count-badge"),
  bookingClosedAlert: document.getElementById("booking-closed-alert"),
  bookingBar: document.getElementById("booking-bar"),
  totalDuration: document.getElementById("total-duration"),
  totalPrice: document.getElementById("total-price"),
  openBookingModalBtn: document.getElementById("open-booking-modal-btn"),

  // Bookings Tab
  activeBookingContainer: document.getElementById("active-booking-container"),
  pastBookingsContainer: document.getElementById("past-bookings-container"),

  // Profile & Salon Info Tab
  profileName: document.getElementById("profile-name"),
  profilePhone: document.getElementById("profile-phone"),
  loyaltyCard: document.getElementById("loyalty-card"),
  loyaltySubtitle: document.getElementById("loyalty-subtitle"),
  loyaltyCountBadge: document.getElementById("loyalty-count-badge"),
  loyaltyStamps: document.getElementById("loyalty-stamps"),
  loyaltyProgressFill: document.getElementById("loyalty-progress-fill"),
  loyaltyHint: document.getElementById("loyalty-hint"),
  openEditProfileBtn: document.getElementById("open-edit-profile-btn"),
  infoAddress: document.getElementById("info-address"),
  infoHours: document.getElementById("info-hours"),
  infoOffdays: document.getElementById("info-offdays"),
  btnCallSalon: document.getElementById("btn-call-salon"),
  btnWaSalon: document.getElementById("btn-wa-salon"),
  btnMapSalon: document.getElementById("btn-map-salon"),
  logoutBtn: document.getElementById("logout-btn"),

  // Navigation
  navItems: document.querySelectorAll(".nav-item"),
  tabPanels: document.querySelectorAll(".tab-panel"),

  // Booking Modal & Calendar
  bookingModal: document.getElementById("booking-modal"),
  closeBookingModal: document.getElementById("close-booking-modal"),
  modalServicesSummary: document.getElementById("modal-services-summary"),
  modalTotalDuration: document.getElementById("modal-total-duration"),
  modalTotalPrice: document.getElementById("modal-total-price"),
  calPrevMonth: document.getElementById("cal-prev-month"),
  calMonthLabel: document.getElementById("cal-month-label"),
  calNextMonth: document.getElementById("cal-next-month"),
  datesStrip: document.getElementById("dates-strip"),
  timeSlotsGrid: document.getElementById("time-slots-grid"),
  bookingNotes: document.getElementById("booking-notes"),
  confirmBookingBtn: document.getElementById("confirm-booking-btn"),

  // Edit Profile Modal
  editProfileModal: document.getElementById("edit-profile-modal"),
  closeEditProfileModal: document.getElementById("close-edit-profile-modal"),
  editProfileForm: document.getElementById("edit-profile-form"),
  editName: document.getElementById("edit-name"),
  editPhone: document.getElementById("edit-phone"),
};

// ==========================================
// 1. تهيئة التطبيق والسلايدر والمستمعات العامة
// ==========================================
function tryHideSplash() {
  if (state.authReady && state.settingsReady) {
    setTimeout(hideSplashScreen, 400);
  }
}

function initHeroSlider() {
  if (!els.appHeader || !els.heroSlides || !els.heroDots) return;
  const slides = Array.from(els.heroSlides.querySelectorAll(".hero-slide"));
  const dots = Array.from(els.heroDots.querySelectorAll(".hero-dot"));
  if (slides.length <= 1) return;

  let currentIndex = 0;
  let timer = null;
  let touchStartX = 0;

  const goToSlide = (index) => {
    currentIndex = (index + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle("active", i === currentIndex));
    dots.forEach((d, i) => d.classList.toggle("active", i === currentIndex));
  };

  const resetTimer = () => {
    if (timer) clearInterval(timer);
    timer = setInterval(() => goToSlide(currentIndex + 1), 3000);
  };

  els.heroDots.addEventListener("click", (e) => {
    const dot = e.target.closest(".hero-dot");
    if (!dot) return;
    triggerHaptic(8);
    goToSlide(Number(dot.dataset.slide) || 0);
    resetTimer();
  });

  els.appHeader.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true },
  );

  els.appHeader.addEventListener(
    "touchend",
    (e) => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) < 35) return;
      goToSlide(diff > 0 ? currentIndex + 1 : currentIndex - 1);
      resetTimer();
    },
    { passive: true },
  );

  resetTimer();
}

function init() {
  initOfflineBanner();
  initHeroSlider();

  const cached = getBrandingCache();
  if (cached) {
    state.settings = { ...state.settings, ...cached };
    applySettingsToUI();
  }

  renderServices();
  renderLoyaltyCard();
  bindUIEvents();
  watchPublicSettings();
  watchPublicServices();

  setTimeout(hideSplashScreen, 2600);
  setInterval(refreshCountdownsUI, 30000);

  subscribeAuth((user) => {
    cleanupUserListeners();
    state.user = user;

    if (!user) {
      state.profile = null;
      state.myBookings = [];
      state.selectedServiceIds.clear();
      state.justLoggedIn = false;
      renderLoyaltyCard();
      showScreen("auth");
      toggleLoading(false);
      state.authReady = true;
      tryHideSplash();
      return;
    }

    state.unsubProfile = watchUserProfile(
      user.uid,
      (profile) => {
        state.profile = profile || {
          uid: user.uid,
          fullName: "زبون",
          phone: (user.email || "").split("@")[0],
          role: "client",
          isBlocked: false,
        };

        if (state.profile.isBlocked) {
          showScreen("blocked");
        } else {
          renderProfileUI();
          showScreen("app");

          if (state.justLoggedIn) {
            state.justLoggedIn = false;
            const firstName = getFirstName(state.profile.fullName);
            showToast(
              firstName ? `أهلاً بعودتك يا ${firstName}!` : "أهلاً بعودتك!",
              "success",
            );
          }

          if (!state.unsubMyBookings) {
            watchMyBookings(user.uid);
          }
        }
        toggleLoading(false);
        state.authReady = true;
        tryHideSplash();
      },
      (err) => {
        console.error("Profile watch error:", err);
        showToast("تعذر تحميل بيانات الحساب", "error");
        toggleLoading(false);
        state.authReady = true;
        tryHideSplash();
      },
    );
  });
}

function showScreen(target) {
  els.authSection.classList.toggle("hidden", target !== "auth");
  els.blockedSection.classList.toggle("hidden", target !== "blocked");
  els.mainApp.classList.toggle("hidden", target !== "app");
}

function cleanupUserListeners() {
  if (state.unsubProfile) {
    state.unsubProfile();
    state.unsubProfile = null;
  }
  if (state.unsubMyBookings) {
    state.unsubMyBookings();
    state.unsubMyBookings = null;
  }
  cleanupDayListeners();
}

function cleanupDayListeners() {
  if (state.unsubDayBookings) {
    state.unsubDayBookings();
    state.unsubDayBookings = null;
  }
  if (state.unsubDayBlocks) {
    state.unsubDayBlocks();
    state.unsubDayBlocks = null;
  }
}

// ==========================================
// 2. مراقبة إعدادات الصالون والخدمات (بالوقت الفعلي)
// ==========================================
function watchPublicSettings() {
  onSnapshot(
    doc(db, "settings", "general"),
    (snap) => {
      if (snap.exists()) {
        state.settings = { ...DEFAULT_SETTINGS, ...snap.data() };
      } else {
        state.settings = { ...DEFAULT_SETTINGS };
      }
      saveBrandingCache(state.settings);
      applySettingsToUI();
      renderServices();
      renderMyBookings();
      if (
        !els.bookingModal.classList.contains("hidden") &&
        state.selectedDate
      ) {
        renderCalendar();
        renderTimeSlots();
      }
      state.settingsReady = true;
      tryHideSplash();
    },
    (err) => {
      console.error("Settings error:", err);
      state.settingsReady = true;
      tryHideSplash();
    },
  );
}

function watchPublicServices() {
  onSnapshot(
    collection(db, "services"),
    (snap) => {
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data.isActive !== false) {
          list.push({ id: d.id, ...data });
        }
      });

      list.sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
      state.services = list;
      state.servicesLoaded = true;

      const activeIds = new Set(list.map((s) => s.id));
      for (const id of Array.from(state.selectedServiceIds)) {
        if (!activeIds.has(id)) state.selectedServiceIds.delete(id);
      }

      renderServices();
      updateBookingBar();
    },
    (err) => {
      console.error("Services error:", err);
      state.servicesLoaded = true;
      renderServices();
    },
  );
}

function applySettingsToUI() {
  const s = state.settings;
  const currency = s.currency || "ل.س";
  const salonName = s.salonName || DEFAULT_SETTINGS.salonName;
  const salonTagline = s.salonTagline || DEFAULT_SETTINGS.salonTagline;
  const splashSub = s.splashSubtitle || DEFAULT_SETTINGS.splashSubtitle;

  document.title = salonName;

  if (els.splashSalonName) els.splashSalonName.textContent = salonName;
  if (els.splashSubtitle) els.splashSubtitle.textContent = splashSub;

  els.authSalonName.textContent = salonName;
  els.authSalonTagline.textContent = salonTagline;
  els.salonName.textContent = salonName;
  els.salonTagline.textContent = salonTagline;

  const logoHtml = s.logoUrl
    ? `<img src="${escapeHtml(s.logoUrl)}" alt="${escapeHtml(salonName)}" onerror="this.parentElement.innerHTML='<i class=\\'fa-solid fa-scissors\\'></i>'" />`
    : `<i class="fa-solid fa-scissors"></i>`;

  if (els.splashLogoWrap) els.splashLogoWrap.innerHTML = logoHtml;
  els.authLogoWrap.innerHTML = logoHtml;
  els.salonLogoWrap.innerHTML = logoHtml;

  const isOpen = s.isBookingOpen !== false;
  els.salonStatusBadge.className = `status-badge ${isOpen ? "status-open" : "status-closed"}`;
  els.salonStatusBadge.innerHTML = isOpen
    ? `<i class="fa-solid fa-circle"></i> مفتوح للحجز`
    : `<i class="fa-solid fa-circle"></i> الحجز متوقف مؤقتاً`;

  els.bookingClosedAlert.classList.toggle("hidden", isOpen);

  const hoursText = `${formatTime12h(s.openTime)} - ${formatTime12h(s.closeTime)}`;
  els.headerHours.innerHTML = `<i class="fa-regular fa-clock"></i> ${hoursText}`;
  els.infoHours.textContent = hoursText;

  const showAnn = Boolean(
    s.showAnnouncement && s.announcementText && s.announcementText.trim(),
  );
  els.announcementBar.classList.toggle("hidden", !showAnn);
  if (showAnn) {
    els.announcementText.textContent = s.announcementText.trim();
  }

  els.infoAddress.textContent = s.address || "يُحدد من لوحة التحكم";
  const offDaysArr = Array.isArray(s.offDays) ? s.offDays : [];
  els.infoOffdays.textContent = offDaysArr.length
    ? offDaysArr
        .map((d) => DAY_NAMES_AR[Number(d)])
        .filter(Boolean)
        .join("، ")
    : "مفتوح طوال الأسبوع";

  const cleanPhone = normalizePhone(s.phone);
  if (cleanPhone) {
    els.btnCallSalon.href = `tel:${cleanPhone}`;
    els.btnCallSalon.classList.remove("hidden");
  } else {
    els.btnCallSalon.classList.add("hidden");
  }

  const cleanWa = formatWhatsAppPhone(s.whatsapp || s.phone);
  if (cleanWa) {
    const waUrl = `https://wa.me/${cleanWa}`;
    els.btnWaSalon.href = waUrl;
    els.btnWaSalon.classList.remove("hidden");
    els.blockedWaBtn.href = waUrl;
    els.blockedWaBtn.classList.remove("hidden");
  } else {
    els.btnWaSalon.classList.add("hidden");
    els.blockedWaBtn.classList.add("hidden");
  }

  if (s.mapUrl && s.mapUrl.trim()) {
    els.btnMapSalon.href = s.mapUrl.trim();
    els.btnMapSalon.classList.remove("hidden");
  } else {
    els.btnMapSalon.classList.add("hidden");
  }

  document.querySelectorAll(".currency-label").forEach((el) => {
    el.textContent = currency;
  });

  updateBookingBar();
}

// ==========================================
// 3. عرض الخدمات المربّعة (+ Skeleton Loading)
// ==========================================
function renderServices() {
  const currency = state.settings.currency || "ل.س";

  if (!state.servicesLoaded) {
    els.servicesList.innerHTML = Array.from({ length: 4 })
      .map(
        () => `
        <div class="service-card skeleton-card">
          <div class="service-icon skeleton-icon"></div>
          <div class="skeleton-text" style="width:72%; height:14px; margin-bottom:8px;"></div>
          <div class="skeleton-text" style="width:45%; height:11px; margin-bottom:8px;"></div>
          <div class="skeleton-text" style="width:55%; height:14px;"></div>
        </div>
      `,
      )
      .join("");
    return;
  }

  if (!state.services.length) {
    els.servicesList.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <i class="fa-solid fa-scissors"></i>
        <p>لا توجد خدمات مضافة حالياً. سيتم إضافتها قريباً من إدارة الصالون.</p>
      </div>
    `;
    return;
  }

  els.servicesList.innerHTML = state.services
    .map((srv) => {
      const selected = state.selectedServiceIds.has(srv.id);
      const iconClass = srv.icon || "fa-scissors";
      return `
        <div class="service-card ${selected ? "selected" : ""}" data-service-id="${escapeHtml(srv.id)}">
          <div class="service-check-indicator"><i class="fa-solid fa-check"></i></div>
          <div class="service-icon"><i class="fa-solid ${escapeHtml(iconClass)}"></i></div>
          <h3 class="service-name">${escapeHtml(srv.name)}</h3>
          ${srv.description ? `<p class="service-desc">${escapeHtml(srv.description)}</p>` : ""}
          <div class="service-meta-row">
            <span class="service-duration"><i class="fa-regular fa-clock"></i> ${Number(srv.duration) || 30} دقيقة</span>
            <span class="service-price">${formatPrice(srv.price)} ${escapeHtml(currency)}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function getSelectedServices() {
  return state.services.filter((s) => state.selectedServiceIds.has(s.id));
}

function getSelectionTotals() {
  const selected = getSelectedServices();
  const totalDuration = selected.reduce(
    (sum, s) => sum + (Number(s.duration) || 30),
    0,
  );
  const totalPrice = selected.reduce(
    (sum, s) => sum + (Number(s.price) || 0),
    0,
  );
  return { selected, totalDuration, totalPrice };
}

function updateBookingBar() {
  const { selected, totalDuration, totalPrice } = getSelectionTotals();
  const isServicesTabActive = document
    .getElementById("tab-services")
    .classList.contains("active");
  const isOpen = state.settings.isBookingOpen !== false;

  if (selected.length > 0) {
    els.selectedCountBadge.textContent = `${selected.length} مختارة`;
    els.selectedCountBadge.classList.remove("hidden");
  } else {
    els.selectedCountBadge.classList.add("hidden");
  }

  els.totalDuration.textContent = totalDuration;
  els.totalPrice.textContent = formatPrice(totalPrice);
  els.openBookingModalBtn.disabled = !isOpen;

  const shouldShowBar = selected.length > 0 && isServicesTabActive && isOpen;
  els.bookingBar.classList.toggle("hidden", !shouldShowBar);
}

// ==========================================
// 4. نافذة الحجز، التقويم الشهري الأبيض، وحساب الأوقات
// ==========================================
function openBookingModal() {
  if (state.settings.isBookingOpen === false) {
    showToast("الحجز متوقف مؤقتاً من إدارة الصالون", "warning");
    return;
  }

  const { selected, totalDuration, totalPrice } = getSelectionTotals();
  if (!selected.length) {
    showToast("اختر خدمة واحدة على الأقل أولاً", "warning");
    return;
  }

  const existingActive = state.myBookings.find(
    (b) => b.status === "pending" || b.status === "confirmed",
  );
  if (existingActive) {
    showToast(
      "لديك موعد فعّال بالفعل. يمكنك متابعته أو إلغاؤه من تبويب مواعيدي.",
      "warning",
    );
    switchTab("tab-bookings");
    return;
  }

  triggerHaptic(15);
  els.modalServicesSummary.textContent = selected
    .map((s) => s.name)
    .join(" + ");
  els.modalTotalDuration.textContent = totalDuration;
  els.modalTotalPrice.textContent = formatPrice(totalPrice);
  els.bookingNotes.value = "";

  state.selectedDate = null;
  state.selectedSlot = null;
  state.calYear = null;
  state.calMonth = null;
  els.confirmBookingBtn.disabled = true;

  renderCalendar();
  els.bookingModal.classList.remove("hidden");
}

function closeBookingModal() {
  els.bookingModal.classList.add("hidden");
  cleanupDayListeners();
  state.selectedDate = null;
  state.selectedSlot = null;
}

function renderCalendar() {
  const maxDays = Math.max(
    1,
    Math.min(30, Number(state.settings.maxAdvanceDays) || 7),
  );
  const offDays = Array.isArray(state.settings.offDays)
    ? state.settings.offDays.map(Number)
    : [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + maxDays - 1,
  );

  let firstAvailableDate = null;
  for (let i = 0; i < maxDays; i++) {
    const dt = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + i,
    );
    if (!offDays.includes(dt.getDay())) {
      firstAvailableDate = dt;
      break;
    }
  }

  if (state.calYear === null || state.calMonth === null) {
    const base = firstAvailableDate || today;
    state.calYear = base.getFullYear();
    state.calMonth = base.getMonth();
  }

  const year = state.calYear;
  const month = state.calMonth;

  if (els.calMonthLabel) {
    els.calMonthLabel.textContent = `${MONTH_NAMES_AR[month]} ${year}`;
  }

  const minMonthKey = today.getFullYear() * 12 + today.getMonth();
  const maxMonthKey = maxDate.getFullYear() * 12 + maxDate.getMonth();
  const curMonthKey = year * 12 + month;

  if (els.calPrevMonth) els.calPrevMonth.disabled = curMonthKey <= minMonthKey;
  if (els.calNextMonth) els.calNextMonth.disabled = curMonthKey >= maxMonthKey;

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // السبت = 0 ... الجمعة = 6
  const leadingBlanks = (firstDayOfMonth.getDay() + 1) % 7;

  let html = "";
  for (let i = 0; i < leadingBlanks; i++) {
    html += `<div class="cal-empty" aria-hidden="true"></div>`;
  }

  const todayStr = getLocalDateStr(today);

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, month, day);
    const dateStr = getLocalDateStr(dt);
    const isPast = dt < today;
    const isAfterMax = dt > maxDate;
    const isOff = offDays.includes(dt.getDay());
    const isDisabled = isPast || isAfterMax || isOff;
    const isSelected = state.selectedDate === dateStr;
    const isToday = dateStr === todayStr;

    const subLabel =
      isOff && !isPast && !isAfterMax ? "عطلة" : isToday ? "اليوم" : "";

    html += `
      <button type="button"
        class="date-btn ${isSelected ? "active" : ""} ${isToday ? "is-today" : ""}"
        data-date="${dateStr}"
        ${isDisabled ? "disabled" : ""}>
        ${day}
        ${subLabel ? `<span>${subLabel}</span>` : ""}
      </button>
    `;
  }

  els.datesStrip.innerHTML = html;

  if (!state.selectedDate) {
    if (firstAvailableDate) {
      selectBookingDate(getLocalDateStr(firstAvailableDate));
    } else {
      els.timeSlotsGrid.innerHTML = `<p class="slots-hint">لا توجد أيام عمل متاحة حالياً</p>`;
    }
  }
}

function changeCalendarMonth(delta) {
  if (state.calYear === null || state.calMonth === null) return;
  const next = new Date(state.calYear, state.calMonth + delta, 1);
  state.calYear = next.getFullYear();
  state.calMonth = next.getMonth();
  triggerHaptic(8);
  renderCalendar();
}

function selectBookingDate(dateStr) {
  state.selectedDate = dateStr;
  state.selectedSlot = null;
  els.confirmBookingBtn.disabled = true;

  els.datesStrip.querySelectorAll(".date-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.date === dateStr);
  });

  els.timeSlotsGrid.innerHTML = `<p class="slots-hint"><i class="fa-solid fa-spinner fa-spin"></i> جاري فحص الأوقات المتاحة...</p>`;

  cleanupDayListeners();

  const qBookings = query(
    collection(db, "bookings"),
    where("date", "==", dateStr),
  );
  state.unsubDayBookings = onSnapshot(qBookings, (snap) => {
    state.dayBookings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderTimeSlots();
  });

  const qBlocks = query(
    collection(db, "blocked_slots"),
    where("date", "==", dateStr),
  );
  state.unsubDayBlocks = onSnapshot(qBlocks, (snap) => {
    state.dayBlockedSlots = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderTimeSlots();
  });
}

function renderTimeSlots() {
  if (!state.selectedDate || state.isSubmittingBooking) return;

  const { totalDuration } = getSelectionTotals();
  const result = computeTimeSlots({
    dateStr: state.selectedDate,
    totalDuration,
    settings: state.settings,
    bookings: state.dayBookings,
    blockedSlots: state.dayBlockedSlots,
  });

  if (result.isOffDay) {
    els.timeSlotsGrid.innerHTML = `<p class="slots-hint">هذا اليوم عطلة أسبوعية للصالون</p>`;
    state.selectedSlot = null;
    els.confirmBookingBtn.disabled = true;
    return;
  }

  if (result.isFullDayBlocked) {
    els.timeSlotsGrid.innerHTML = `<p class="slots-hint">الصالون مغلق في هذا اليوم بالكامل</p>`;
    state.selectedSlot = null;
    els.confirmBookingBtn.disabled = true;
    return;
  }

  const visibleSlots = result.slots.filter((sl) => sl.reason !== "past");

  if (!visibleSlots.length) {
    els.timeSlotsGrid.innerHTML = `<p class="slots-hint">انتهت أوقات الدوام المتاحة لهذا اليوم، جرّب يوماً آخر</p>`;
    state.selectedSlot = null;
    els.confirmBookingBtn.disabled = true;
    return;
  }

  if (state.selectedSlot) {
    const stillFree = visibleSlots.find(
      (sl) => sl.startTime === state.selectedSlot.startTime && sl.available,
    );
    if (!stillFree) {
      state.selectedSlot = null;
      els.confirmBookingBtn.disabled = true;
      showToast(
        "عذراً، تم حجز الوقت الذي اخترته للتو، يرجى اختيار وقت آخر",
        "warning",
      );
    }
  }

  els.timeSlotsGrid.innerHTML = visibleSlots
    .map((sl) => {
      const isSelected =
        state.selectedSlot && state.selectedSlot.startTime === sl.startTime;
      const cls = !sl.available ? "booked" : isSelected ? "active" : "";
      return `
        <button type="button"
          class="time-btn ${cls}"
          data-start="${sl.startTime}"
          data-end="${sl.endTime}"
          ${!sl.available ? "disabled" : ""}>
          ${formatTime12h(sl.startTime)}
        </button>
      `;
    })
    .join("");
}

async function confirmBooking() {
  if (
    !state.user ||
    !state.profile ||
    !state.selectedDate ||
    !state.selectedSlot ||
    state.isSubmittingBooking
  )
    return;

  const { selected, totalDuration, totalPrice } = getSelectionTotals();
  if (!selected.length) return;

  state.isSubmittingBooking = true;
  toggleLoading(true);
  els.confirmBookingBtn.disabled = true;

  try {
    const [bSnap, blSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "bookings"),
          where("date", "==", state.selectedDate),
        ),
      ),
      getDocs(
        query(
          collection(db, "blocked_slots"),
          where("date", "==", state.selectedDate),
        ),
      ),
    ]);

    const freshBookings = bSnap.docs.map((d) => d.data());
    const freshBlocks = blSnap.docs.map((d) => d.data());

    const check = computeTimeSlots({
      dateStr: state.selectedDate,
      totalDuration,
      settings: state.settings,
      bookings: freshBookings,
      blockedSlots: freshBlocks,
    });

    const targetSlot = check.slots.find(
      (sl) => sl.startTime === state.selectedSlot.startTime && sl.available,
    );

    if (!targetSlot) {
      state.isSubmittingBooking = false;
      showToast("هذا الوقت لم يعد متاحاً، يرجى اختيار وقت آخر", "error");
      renderTimeSlots();
      return;
    }

    const status = state.settings.autoConfirm ? "confirmed" : "pending";

    await addDoc(collection(db, "bookings"), {
      userId: state.user.uid,
      userName: state.profile.fullName || "زبون",
      userPhone: state.profile.phone || "",
      services: selected.map((s) => ({
        id: s.id,
        name: s.name,
        price: Number(s.price) || 0,
        duration: Number(s.duration) || 30,
      })),
      totalPrice,
      totalDuration,
      date: state.selectedDate,
      startTime: targetSlot.startTime,
      endTime: targetSlot.endTime,
      status,
      isManual: false,
      notes: els.bookingNotes.value.trim(),
      createdAt: serverTimestamp(),
    });

    triggerHaptic([20, 40, 20]);
    state.selectedServiceIds.clear();
    renderServices();
    updateBookingBar();
    closeBookingModal();
    switchTab("tab-bookings");

    showToast(
      status === "confirmed"
        ? "تم تأكيد حجز موعدك بنجاح!"
        : "تم إرسال طلب الحجز وبانتظار موافقة الحلاق",
      "success",
    );
  } catch (err) {
    console.error("Booking error:", err);
    showToast(translateAuthError(err), "error");
    els.confirmBookingBtn.disabled = false;
  } finally {
    state.isSubmittingBooking = false;
    toggleLoading(false);
  }
}

// ==========================================
// 5. العدّاد التنازلي + التقويم + بطاقة الولاء + مواعيدي
// ==========================================
function getBookingCountdown(dateStr, startTime) {
  if (!dateStr || !startTime) return { text: "", isSoon: false };
  const [y, m, d] = dateStr.split("-").map(Number);
  const startMin = timeToMinutes(startTime);
  const target = new Date(
    y,
    m - 1,
    d,
    Math.floor(startMin / 60),
    startMin % 60,
  );
  const diffMs = target.getTime() - Date.now();

  if (diffMs <= 0) {
    return { text: "حان وقت موعدك الآن!", isSoon: true };
  }

  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  const parts = [];
  if (days > 0)
    parts.push(days === 1 ? "يوم" : days === 2 ? "يومان" : `${days} أيام`);
  if (hours > 0)
    parts.push(
      hours === 1 ? "ساعة" : hours === 2 ? "ساعتان" : `${hours} ساعات`,
    );
  if (days === 0 && mins > 0) parts.push(`${mins} دقيقة`);

  return {
    text: `متبقي على موعدك: ${parts.join(" و ") || "أقل من دقيقة"}`,
    isSoon: totalMins <= 120,
  };
}

function refreshCountdownsUI() {
  document.querySelectorAll("[data-countdown-date]").forEach((el) => {
    const info = getBookingCountdown(
      el.dataset.countdownDate,
      el.dataset.countdownTime,
    );
    el.classList.toggle("soon", info.isSoon);
    const span = el.querySelector("span");
    if (span) span.textContent = info.text;
  });
}

function buildCalendarUrl(booking) {
  const dateCompact = String(booking.date || "").replace(/-/g, "");
  const startCompact = `${String(booking.startTime || "10:00").replace(":", "")}00`;
  const endCompact = `${String(booking.endTime || "10:30").replace(":", "")}00`;

  const salonName = state.settings.salonName || DEFAULT_SETTINGS.salonName;
  const servicesList = (booking.services || []).map((s) => s.name).join(" + ");
  const title = `موعد حلاقة - ${salonName}`;
  const details = `الخدمات: ${servicesList}\nالمدة: ${booking.totalDuration || 0} دقيقة\nالإجمالي: ${formatPrice(booking.totalPrice)} ${state.settings.currency || "ل.س"}`;
  const location = state.settings.address || salonName;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${dateCompact}T${startCompact}/${dateCompact}T${endCompact}`,
    details,
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function watchMyBookings(uid) {
  const q = query(collection(db, "bookings"), where("userId", "==", uid));
  state.unsubMyBookings = onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => {
        const keyA = `${a.date || ""} ${a.startTime || ""}`;
        const keyB = `${b.date || ""} ${b.startTime || ""}`;
        return keyB.localeCompare(keyA);
      });
      state.myBookings = list;
      renderMyBookings();
    },
    (err) => console.error("My bookings error:", err),
  );
}

function updateHomeBookingAndBadge(activeList) {
  const nextBooking = activeList[0] || null;

  if (els.navBookingsDot) {
    els.navBookingsDot.classList.toggle("hidden", !nextBooking);
    els.navBookingsDot.classList.toggle(
      "confirmed",
      Boolean(nextBooking && nextBooking.status === "confirmed"),
    );
  }

  if (els.homeBookingBanner) {
    if (!nextBooking) {
      els.homeBookingBanner.classList.add("hidden");
    } else {
      const statusText =
        STATUS_LABELS[nextBooking.status] || nextBooking.status;
      els.homeBookingStatus.textContent = `موعدك القادم • ${statusText}`;
      els.homeBookingMeta.textContent = `${formatDateAr(nextBooking.date)} — ${formatTime12h(nextBooking.startTime)}`;
      els.homeBookingBanner.classList.remove("hidden");
    }
  }
}

function renderLoyaltyCard() {
  if (!els.loyaltyCard || !els.loyaltyStamps) return;

  const target = 5;
  const completedCount = state.myBookings.filter(
    (b) => b.status === "completed",
  ).length;
  const rewardReady = completedCount > 0 && completedCount % target === 0;
  const progressCount = rewardReady ? target : completedCount % target;
  const remaining = target - progressCount;
  const percent = Math.round((progressCount / target) * 100);

  els.loyaltyCard.classList.toggle("reward-ready", rewardReady);
  els.loyaltyCountBadge.textContent = `${progressCount} / ${target}`;
  els.loyaltyProgressFill.style.width = `${percent}%`;

  els.loyaltyStamps.innerHTML = Array.from({ length: target })
    .map((_, idx) => {
      const isFilled = idx < progressCount;
      const isLast = idx === target - 1;
      const icon = isLast ? "fa-gift" : isFilled ? "fa-check" : "fa-scissors";
      return `
        <div class="loyalty-stamp ${isFilled ? "filled" : ""} ${isLast ? "reward" : ""}">
          <i class="fa-solid ${icon}"></i>
        </div>
      `;
    })
    .join("");

  if (rewardReady) {
    els.loyaltySubtitle.textContent = "مبروك! أكملت 5 زيارات واستحقّيت مكافأتك";
    els.loyaltyHint.textContent = `أظهر هذه البطاقة للحلاق في زيارتك القادمة (إجمالي زياراتك: ${completedCount})`;
  } else if (completedCount === 0) {
    els.loyaltySubtitle.textContent =
      "اجمع 5 زيارات مكتملة لتحصل على مكافأة خاصة";
    els.loyaltyHint.textContent =
      "تُحتسب الزيارة تلقائياً فور إتمام موعدك في الصالون";
  } else {
    const remText =
      remaining === 1
        ? "زيارة واحدة"
        : remaining === 2
          ? "زيارتان"
          : `${remaining} زيارات`;
    els.loyaltySubtitle.textContent = `متبقي ${remText} فقط لمكافأتك القادمة`;
    els.loyaltyHint.textContent = `إجمالي زياراتك المكتملة حتى الآن: ${completedCount}`;
  }
}

function renderMyBookings() {
  const currency = state.settings.currency || "ل.س";
  const cleanWa = formatWhatsAppPhone(
    state.settings.whatsapp || state.settings.phone,
  );

  const activeList = state.myBookings.filter(
    (b) => b.status === "pending" || b.status === "confirmed",
  );
  const pastList = state.myBookings.filter(
    (b) => b.status !== "pending" && b.status !== "confirmed",
  );

  updateHomeBookingAndBadge(activeList);
  renderLoyaltyCard();

  if (!activeList.length) {
    els.activeBookingContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-chair"></i>
        <p>لا يوجد لديك موعد محجوز حالياً</p>
        <button type="button" class="btn-outline-accent" data-go-services>
          احجز موعدك الآن
        </button>
      </div>
    `;
  } else {
    els.activeBookingContainer.innerHTML = activeList
      .map((b) => {
        const tags = (b.services || [])
          .map((s) => `<span class="service-tag">${escapeHtml(s.name)}</span>`)
          .join("");
        const waMsg = encodeURIComponent(
          `مرحباً، بخصوص موعد الحلاقة الخاص بي بتاريخ ${b.date} الساعة ${formatTime12h(b.startTime)}`,
        );
        const countdown = getBookingCountdown(b.date, b.startTime);
        const calUrl = buildCalendarUrl(b);

        return `
          <div class="booking-card status-${escapeHtml(b.status)}">
            <div class="booking-card-top">
              <div class="booking-date-time">
                <i class="fa-regular fa-calendar"></i>
                <span>${formatDateAr(b.date)}</span>
              </div>
              <span class="booking-status ${escapeHtml(b.status)}">${STATUS_LABELS[b.status] || b.status}</span>
            </div>

            <div class="countdown-box ${countdown.isSoon ? "soon" : ""}"
                 data-countdown-date="${escapeHtml(b.date)}"
                 data-countdown-time="${escapeHtml(b.startTime)}">
              <i class="fa-solid fa-hourglass-half"></i>
              <span>${escapeHtml(countdown.text)}</span>
            </div>

            <div class="booking-card-meta">
              <span><i class="fa-regular fa-clock"></i> ${formatTime12h(b.startTime)} - ${formatTime12h(b.endTime)} (${b.totalDuration} د)</span>
              <strong>${formatPrice(b.totalPrice)} ${escapeHtml(currency)}</strong>
            </div>

            <div class="booking-services-tags">${tags}</div>
            ${b.notes ? `<p class="booking-note">ملاحظتك: ${escapeHtml(b.notes)}</p>` : ""}

            <div class="booking-card-actions">
              <a href="${calUrl}" target="_blank" class="btn-calendar">
                <i class="fa-regular fa-calendar-plus"></i> أضف للتقويم
              </a>
              ${
                cleanWa
                  ? `<a href="https://wa.me/${cleanWa}?text=${waMsg}" target="_blank" class="btn-wa-inline">
                       <i class="fa-brands fa-whatsapp"></i> واتساب الصالون
                     </a>`
                  : ""
              }
              <button type="button" class="btn-danger-outline btn-full" data-cancel-booking="${b.id}">
                <i class="fa-solid fa-xmark"></i> إلغاء الموعد
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (!pastList.length) {
    els.pastBookingsContainer.innerHTML = `
      <div class="empty-state compact">
        <p>لا توجد حجوزات سابقة بعد</p>
      </div>
    `;
  } else {
    els.pastBookingsContainer.innerHTML = pastList
      .map((b) => {
        const tags = (b.services || [])
          .map((s) => `<span class="service-tag">${escapeHtml(s.name)}</span>`)
          .join("");
        const serviceIdsStr = (b.services || [])
          .map((s) => s.id)
          .filter(Boolean)
          .join(",");

        return `
          <div class="booking-card">
            <div class="booking-card-top">
              <div class="booking-date-time">
                <i class="fa-regular fa-calendar"></i>
                <span>${formatDateAr(b.date)} • ${formatTime12h(b.startTime)}</span>
              </div>
              <span class="booking-status ${escapeHtml(b.status)}">${STATUS_LABELS[b.status] || b.status}</span>
            </div>

            <div class="booking-services-tags">${tags}</div>

            <div class="booking-card-meta">
              <span>المدة: ${b.totalDuration || 0} دقيقة</span>
              <strong>${formatPrice(b.totalPrice)} ${escapeHtml(currency)}</strong>
            </div>

            ${
              serviceIdsStr
                ? `<div class="booking-card-actions">
                     <button type="button" class="btn-outline-accent btn-full" data-rebook-ids="${escapeHtml(serviceIdsStr)}">
                       <i class="fa-solid fa-rotate-right"></i> احجز نفس الخدمات مجدداً
                     </button>
                   </div>`
                : ""
            }
          </div>
        `;
      })
      .join("");
  }
}

async function cancelBookingById(bookingId) {
  const booking = state.myBookings.find((b) => b.id === bookingId);
  if (!booking) return;

  const cancelHours = Number(state.settings.cancelHoursBefore) || 0;
  if (cancelHours > 0 && booking.date && booking.startTime) {
    const [y, m, d] = booking.date.split("-").map(Number);
    const startMin = timeToMinutes(booking.startTime);
    const bookingDt = new Date(
      y,
      m - 1,
      d,
      Math.floor(startMin / 60),
      startMin % 60,
    );
    const diffHours = (bookingDt.getTime() - Date.now()) / (1000 * 60 * 60);

    if (diffHours < cancelHours) {
      showToast(
        `لا يمكن إلغاء الموعد قبل أقل من ${cancelHours} ساعة من بدئه، يرجى التواصل مع الحلاق عبر واتساب.`,
        "warning",
      );
      return;
    }
  }

  const ok = await customConfirm({
    title: "إلغاء الموعد",
    message:
      "هل أنت متأكد من رغبتك بإلغاء هذا الموعد؟ سيُعاد فتح الوقت لزبون آخر.",
    confirmText: "نعم، إلغاء الموعد",
    cancelText: "تراجع",
    danger: true,
  });
  if (!ok) return;

  toggleLoading(true);
  try {
    await updateDoc(doc(db, "bookings", bookingId), {
      status: "cancelled",
      cancelledAt: serverTimestamp(),
    });
    showToast("تم إلغاء الموعد بنجاح", "success");
  } catch (err) {
    console.error("Cancel error:", err);
    showToast(translateAuthError(err), "error");
  } finally {
    toggleLoading(false);
  }
}

// ==========================================
// 6. بيانات الحساب، شريط الترحيب، والتنقل
// ==========================================
function renderProfileUI() {
  if (!state.profile) return;
  const fullName = state.profile.fullName || "زبون";
  const firstName = getFirstName(fullName);

  els.profileName.textContent = fullName;
  els.profilePhone.textContent = state.profile.phone || "";

  if (els.userGreetingBar && els.userGreetingLabel) {
    const greeting = getTimeGreeting();
    els.userGreetingLabel.innerHTML = firstName
      ? `${greeting} يا <span class="user-greeting-name">${escapeHtml(firstName)}</span>`
      : `${greeting}، أهلاً بك`;
    els.userGreetingBar.classList.remove("hidden");
  }
}

function switchTab(tabId) {
  els.tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === tabId);
  });
  els.navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
  updateBookingBar();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// 7. ربط كافة الأحداث (Events)
// ==========================================
function bindUIEvents() {
  els.authTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(10);
      const mode = btn.dataset.authTab;
      els.authTabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      els.loginForm.classList.toggle("active", mode === "login");
      els.registerForm.classList.toggle("active", mode === "register");
    });
  });

  els.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    toggleLoading(true);
    state.justLoggedIn = true;
    try {
      await loginWithPhone(els.loginPhone.value, els.loginPassword.value);
      els.loginForm.reset();
    } catch (err) {
      state.justLoggedIn = false;
      showToast(translateAuthError(err), "error");
      toggleLoading(false);
    }
  });

  els.registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    toggleLoading(true);
    try {
      const nameVal = els.regName.value.trim();
      await registerClient({
        fullName: nameVal,
        phone: els.regPhone.value,
        password: els.regPassword.value,
      });
      els.registerForm.reset();
      const firstName = getFirstName(nameVal);
      showToast(
        firstName
          ? `أهلاً بك يا ${firstName}! تم إنشاء حسابك بنجاح`
          : "تم إنشاء حسابك بنجاح!",
        "success",
      );
    } catch (err) {
      showToast(translateAuthError(err), "error");
      toggleLoading(false);
    }
  });

  const handleLogout = async () => {
    const ok = await customConfirm({
      title: "تسجيل الخروج",
      message: "هل تريد تسجيل الخروج من حسابك الآن؟",
      confirmText: "نعم، خروج",
      cancelText: "البقاء",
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
  els.blockedLogoutBtn.addEventListener("click", handleLogout);

  els.navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(12);
      switchTab(btn.dataset.tab);
    });
  });

  if (els.homeBookingBanner) {
    els.homeBookingBanner.addEventListener("click", () => {
      triggerHaptic(12);
      switchTab("tab-bookings");
    });
  }

  els.servicesList.addEventListener("click", (e) => {
    const card = e.target.closest(".service-card");
    if (!card || card.classList.contains("skeleton-card")) return;
    if (state.settings.isBookingOpen === false) {
      showToast("الحجز متوقف مؤقتاً حالياً", "warning");
      return;
    }

    triggerHaptic(15);
    const id = card.dataset.serviceId;
    if (state.selectedServiceIds.has(id)) {
      state.selectedServiceIds.delete(id);
    } else {
      state.selectedServiceIds.add(id);
    }
    card.classList.toggle("selected", state.selectedServiceIds.has(id));
    updateBookingBar();
  });

  els.openBookingModalBtn.addEventListener("click", openBookingModal);
  els.closeBookingModal.addEventListener("click", closeBookingModal);
  els.bookingModal.addEventListener("click", (e) => {
    if (e.target === els.bookingModal) closeBookingModal();
  });

  if (els.calPrevMonth) {
    els.calPrevMonth.addEventListener("click", () => changeCalendarMonth(-1));
  }
  if (els.calNextMonth) {
    els.calNextMonth.addEventListener("click", () => changeCalendarMonth(1));
  }

  els.datesStrip.addEventListener("click", (e) => {
    const btn = e.target.closest(".date-btn");
    if (!btn || btn.disabled) return;
    triggerHaptic(12);
    selectBookingDate(btn.dataset.date);
  });

  els.timeSlotsGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".time-btn");
    if (!btn || btn.disabled) return;

    triggerHaptic(15);
    state.selectedSlot = {
      startTime: btn.dataset.start,
      endTime: btn.dataset.end,
    };

    els.timeSlotsGrid.querySelectorAll(".time-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    els.confirmBookingBtn.disabled = false;
  });

  els.confirmBookingBtn.addEventListener("click", confirmBooking);

  document.getElementById("tab-bookings").addEventListener("click", (e) => {
    const cancelBtn = e.target.closest("[data-cancel-booking]");
    if (cancelBtn) {
      cancelBookingById(cancelBtn.dataset.cancelBooking);
      return;
    }

    if (e.target.closest("[data-go-services]")) {
      triggerHaptic(12);
      switchTab("tab-services");
      return;
    }

    const rebookBtn = e.target.closest("[data-rebook-ids]");
    if (rebookBtn) {
      triggerHaptic(15);
      const ids = rebookBtn.dataset.rebookIds.split(",").filter(Boolean);
      const validIds = ids.filter((id) =>
        state.services.some((s) => s.id === id),
      );
      if (!validIds.length) {
        showToast("الخدمات السابقة غير متوفرة حالياً، اختر من القائمة", "info");
        switchTab("tab-services");
        return;
      }
      state.selectedServiceIds = new Set(validIds);
      renderServices();
      switchTab("tab-services");
      openBookingModal();
    }
  });

  els.openEditProfileBtn.addEventListener("click", () => {
    els.editName.value = state.profile?.fullName || "";
    els.editPhone.value = state.profile?.phone || "";
    els.editProfileModal.classList.remove("hidden");
  });

  els.closeEditProfileModal.addEventListener("click", () => {
    els.editProfileModal.classList.add("hidden");
  });

  els.editProfileModal.addEventListener("click", (e) => {
    if (e.target === els.editProfileModal)
      els.editProfileModal.classList.add("hidden");
  });

  els.editProfileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.user) return;

    toggleLoading(true);
    try {
      await updateUserProfile(state.user.uid, {
        fullName: els.editName.value,
        phone: els.editPhone.value,
      });
      els.editProfileModal.classList.add("hidden");
      showToast("تم تحديث بياناتك بنجاح", "success");
    } catch (err) {
      showToast(translateAuthError(err), "error");
    } finally {
      toggleLoading(false);
    }
  });
}

// تشغيل التطبيق
init();
