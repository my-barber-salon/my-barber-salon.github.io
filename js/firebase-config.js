// ==========================================
// ربط Firebase SDK (نسخة الويب المباشرة)
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBmGgysPDoaBLP9uBE0Yf0RJ9Ue0zg3XbQ",
  authDomain: "barber-salon-app-85c29.firebaseapp.com",
  projectId: "barber-salon-app-85c29",
  storageBucket: "barber-salon-app-85c29.firebasestorage.app",
  messagingSenderId: "509383156041",
  appId: "1:509383156041:web:842cce06867a7ad2577a98",
};

// تهيئة التطبيق وخدمات Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// ==========================================
// الإعدادات الافتراضية (تتعدل بالكامل من لوحة الأدمن)
// ==========================================
export const BRANDING_CACHE_KEY = "barber_salon_branding_v1";

export const DEFAULT_SETTINGS = {
  salonName: "صالون الحلاقة",
  salonTagline: "احجز موعدك بكل سهولة بدون انتظار",
  splashSubtitle: "أهلاً بك، جاري تجهيز المواعيد...",
  logoUrl: "",
  currency: "ل.س",
  showAnnouncement: false,
  announcementText: "",
  address: "يُحدد من لوحة التحكم",
  phone: "",
  whatsapp: "",
  mapUrl: "",
  openTime: "10:00",
  closeTime: "22:00",
  slotInterval: 30,
  offDays: [5],
  isBookingOpen: true,
  autoConfirm: false,
  maxAdvanceDays: 30,
  cancelHoursBefore: 2,
};

// حفظ وقراءة هوية الصالون محلياً للعرض الفوري في شاشة الترحيب بدون وميض
export function saveBrandingCache(settings = {}) {
  try {
    const payload = {
      salonName: settings.salonName || "",
      salonTagline: settings.salonTagline || "",
      splashSubtitle: settings.splashSubtitle || "",
      logoUrl: settings.logoUrl || "",
    };
    localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(payload));
  } catch (_) {}
}

export function getBrandingCache() {
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export const DAY_NAMES_AR = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

export const MONTH_NAMES_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export const STATUS_LABELS = {
  pending: "بانتظار الموافقة",
  confirmed: "مؤكد",
  completed: "مكتمل",
  cancelled: "ملغي",
  no_show: "لم يحضر",
};

// ==========================================
// دوال مساعدة مشتركة بين الزبون والأدمن
// ==========================================
export function normalizePhone(rawPhone = "") {
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  const converted = String(rawPhone)
    .replace(/[٠-٩]/g, (d) => arabicDigits.indexOf(d))
    .replace(/[۰-۹]/g, (d) => persianDigits.indexOf(d));
  return converted.replace(/\D/g, "");
}

export function formatWhatsAppPhone(rawPhone = "") {
  let clean = normalizePhone(rawPhone);
  if (!clean) return "";
  if (clean.startsWith("00")) {
    clean = clean.slice(2);
  } else if (clean.startsWith("0")) {
    clean = `963${clean.slice(1)}`;
  }
  return clean;
}

export function phoneToEmail(phone) {
  const clean = normalizePhone(phone);
  return `${clean}@barber.app`;
}

export function formatPrice(num) {
  return Number(num || 0).toLocaleString("en-US");
}

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateAr(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DAY_NAMES_AR[dt.getDay()]}، ${d} ${MONTH_NAMES_AR[m - 1]}`;
}

export function timeToMinutes(hhmm = "00:00") {
  const [h, m] = String(hhmm).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTime12h(hhmm = "00:00") {
  const [hRaw, mRaw] = String(hhmm).split(":").map(Number);
  const period = hRaw >= 12 ? "م" : "ص";
  let h = hRaw % 12;
  if (h === 0) h = 12;
  return `${h}:${String(mRaw || 0).padStart(2, "0")} ${period}`;
}

// تحية تلقائية حسب وقت اليوم
export function getTimeGreeting() {
  const hour = new Date().getHours();
  return hour >= 5 && hour < 12 ? "صباح الخير" : "مساء الخير";
}

// استخراج الاسم الأول بشكل مرتب للتحية
export function getFirstName(fullName = "") {
  const clean = String(fullName || "").trim();
  if (!clean) return "";
  return clean.split(/\s+/)[0];
}

// اهتزاز لمس خفيف جداً مثل تطبيقات الأندرويد الأصلية
export function triggerHaptic(pattern = 15) {
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

// ==========================================
// محرك حساب الأوقات المتاحة (كرسي واحد بدون تداخل)
// ==========================================
export function computeTimeSlots({
  dateStr,
  totalDuration,
  settings,
  bookings = [],
  blockedSlots = [],
  ignoreOffDays = false,
}) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  const offDays = Array.isArray(settings.offDays) ? settings.offDays : [];

  if (!ignoreOffDays && offDays.includes(dayOfWeek)) {
    return { isOffDay: true, isFullDayBlocked: false, slots: [] };
  }

  const dayBlocks = blockedSlots.filter((b) => b.date === dateStr);
  if (dayBlocks.some((b) => b.fullDay)) {
    return { isOffDay: false, isFullDayBlocked: true, slots: [] };
  }

  const openMin = timeToMinutes(settings.openTime || "10:00");
  const closeMin = timeToMinutes(settings.closeTime || "22:00");
  const interval = Number(settings.slotInterval) || 30;
  const duration = Math.max(Number(totalDuration) || interval, interval);

  const activeBookings = bookings
    .filter(
      (b) =>
        b.date === dateStr &&
        (b.status === "pending" || b.status === "confirmed"),
    )
    .map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
    }));

  const blockedRanges = dayBlocks.map((b) => ({
    start: timeToMinutes(b.startTime),
    end: timeToMinutes(b.endTime),
  }));

  const now = new Date();
  const isToday = dateStr === getLocalDateStr(now);
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const slots = [];

  for (let t = openMin; t + duration <= closeMin; t += interval) {
    const slotEnd = t + duration;
    let available = true;
    let reason = "ok";

    if (isToday && t <= currentMins + 10) {
      available = false;
      reason = "past";
    }

    if (
      available &&
      activeBookings.some((b) => t < b.end && slotEnd > b.start)
    ) {
      available = false;
      reason = "booked";
    }

    if (
      available &&
      blockedRanges.some((bl) => t < bl.end && slotEnd > bl.start)
    ) {
      available = false;
      reason = "blocked";
    }

    slots.push({
      startTime: minutesToTime(t),
      endTime: minutesToTime(slotEnd),
      available,
      reason,
    });
  }

  return { isOffDay: false, isFullDayBlocked: false, slots };
}

// ==========================================
// دوال التنبيهات، التحميل، النسخ، والتأكيد المخصص
// ==========================================
export function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const icons = {
    success: "fa-circle-check",
    error: "fa-circle-xmark",
    warning: "fa-triangle-exclamation",
    info: "fa-circle-info",
  };

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-10px)";
    toast.style.transition = "all 0.25s ease";
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

export function toggleLoading(show) {
  const overlay = document.getElementById("loading-overlay");
  if (!overlay) return;
  overlay.classList.toggle("hidden", !show);
}

export async function copyToClipboard(text, label = "الرقم") {
  const clean = String(text || "").trim();
  if (!clean) {
    showToast("لا يوجد رقم لنسخه", "warning");
    return false;
  }

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(clean);
    } else {
      const ta = document.createElement("textarea");
      ta.value = clean;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    triggerHaptic(15);
    showToast(`تم نسخ ${label}: ${clean}`, "success");
    return true;
  } catch (err) {
    console.error("Copy failed:", err);
    showToast("تعذر النسخ تلقائياً", "error");
    return false;
  }
}

export function customConfirm({
  title = "تأكيد العملية",
  message = "هل أنت متأكد من المتابعة؟",
  confirmText = "نعم، متابعة",
  cancelText = "إلغاء",
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    let overlay = document.getElementById("custom-confirm-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "custom-confirm-overlay";
      overlay.className = "confirm-overlay hidden";
      overlay.innerHTML = `
        <div class="confirm-dialog" role="dialog" aria-modal="true">
          <div class="confirm-icon" id="confirm-dialog-icon">
            <i class="fa-solid fa-circle-question"></i>
          </div>
          <h3 id="confirm-dialog-title"></h3>
          <p id="confirm-dialog-message"></p>
          <div class="confirm-actions">
            <button type="button" id="confirm-dialog-cancel" class="btn-outline"></button>
            <button type="button" id="confirm-dialog-ok" class="btn-primary"></button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const iconWrap = document.getElementById("confirm-dialog-icon");
    const titleEl = document.getElementById("confirm-dialog-title");
    const msgEl = document.getElementById("confirm-dialog-message");
    const okBtn = document.getElementById("confirm-dialog-ok");
    const cancelBtn = document.getElementById("confirm-dialog-cancel");

    titleEl.textContent = title;
    msgEl.textContent = message;
    okBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;

    iconWrap.className = `confirm-icon ${danger ? "danger" : "gold"}`;
    iconWrap.innerHTML = danger
      ? `<i class="fa-solid fa-triangle-exclamation"></i>`
      : `<i class="fa-solid fa-circle-question"></i>`;
    okBtn.className = danger ? "btn-confirm-danger" : "btn-primary";

    overlay.classList.remove("hidden");

    const close = (result) => {
      overlay.classList.add("hidden");
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      overlay.removeEventListener("click", onOverlay);
      document.removeEventListener("keydown", onKey);
      resolve(result);
    };

    const onOk = () => {
      triggerHaptic(15);
      close(true);
    };
    const onCancel = () => close(false);
    const onOverlay = (e) => {
      if (e.target === overlay) close(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    overlay.addEventListener("click", onOverlay);
    document.addEventListener("keydown", onKey);
  });
}

export function initOfflineBanner() {
  if (document.getElementById("offline-banner")) return;

  const banner = document.createElement("div");
  banner.id = "offline-banner";
  banner.className = "offline-banner hidden";
  banner.innerHTML = `
    <i class="fa-solid fa-wifi"></i>
    <span>لا يوجد اتصال بالإنترنت — جاري إعادة المحاولة تلقائياً...</span>
  `;
  document.body.prepend(banner);

  const updateStatus = (isOnline, notifyRestore = false) => {
    banner.classList.toggle("hidden", isOnline);
    if (isOnline && notifyRestore) {
      showToast("تمت استعادة الاتصال بالإنترنت", "success");
    }
  };

  updateStatus(navigator.onLine, false);
  window.addEventListener("offline", () => updateStatus(false, false));
  window.addEventListener("online", () => updateStatus(true, true));
}

export function hideSplashScreen() {
  const splash = document.getElementById("splash-screen");
  if (!splash || splash.dataset.hidden === "1") return;
  splash.dataset.hidden = "1";
  splash.classList.add("splash-hidden");
  setTimeout(() => splash.remove(), 420);
}
