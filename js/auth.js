// ==========================================
// إدارة المصادقة وحسابات المستخدمين (مشترك للزبون والأدمن)
// ==========================================
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { auth, db, normalizePhone, phoneToEmail } from "./firebase-config.js";

// ترجمة أخطاء Firebase Auth إلى رسائل عربية واضحة
export function translateAuthError(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "رقم الموبايل أو كلمة المرور غير صحيحة.";
    case "auth/email-already-in-use":
      return "رقم الموبايل مسجّل مسبقاً، جرّب تسجيل الدخول.";
    case "auth/weak-password":
      return "كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل.";
    case "auth/invalid-email":
      return "رقم الموبايل غير صالح، تأكد من إدخاله بشكل صحيح.";
    case "auth/too-many-requests":
      return "محاولات كثيرة متكررة، انتظر قليلاً ثم حاول مجدداً.";
    case "auth/network-request-failed":
      return "تحقق من اتصالك بالإنترنت وحاول مجدداً.";
    case "permission-denied":
      return "ليست لديك صلاحية لإجراء هذه العملية.";
    default:
      return error?.message || "حدث خطأ غير متوقع، حاول مجدداً.";
  }
}

// إنشاء حساب زبون جديد برقم الموبايل وكلمة المرور
export async function registerClient({ fullName, phone, password }) {
  const cleanName = String(fullName || "").trim();
  const cleanPhone = normalizePhone(phone);

  if (cleanName.length < 2) {
    throw new Error("يرجى إدخال الاسم الكامل بشكل صحيح.");
  }
  if (cleanPhone.length < 8) {
    throw new Error("يرجى إدخال رقم موبايل صحيح (8 أرقام على الأقل).");
  }
  if (!password || password.length < 6) {
    throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
  }

  const email = phoneToEmail(cleanPhone);
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    password,
  );
  const uid = credential.user.uid;

  const userData = {
    uid,
    fullName: cleanName,
    phone: cleanPhone,
    email,
    role: "client",
    isBlocked: false,
    noShowCount: 0,
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, "users", uid), userData);
  return userData;
}

// تسجيل الدخول برقم الموبايل وكلمة المرور
export async function loginWithPhone(phone, password) {
  const cleanPhone = normalizePhone(phone);
  if (cleanPhone.length < 8) {
    throw new Error("يرجى إدخال رقم موبايل صحيح.");
  }
  if (!password) {
    throw new Error("يرجى إدخال كلمة المرور.");
  }

  const email = phoneToEmail(cleanPhone);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

// تسجيل الخروج
export async function logoutUser() {
  await signOut(auth);
}

// جلب بيانات ملف المستخدم مرة واحدة
export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// مراقبة بيانات المستخدم بالوقت الفعلي (للتطبيق الفوري للحظر أو تحديث البيانات)
export function watchUserProfile(uid, callback, onError) {
  return onSnapshot(
    doc(db, "users", uid),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
      } else {
        callback({ id: snap.id, ...snap.data() });
      }
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

// تعديل الاسم ورقم التواصل من شاشة حسابي
export async function updateUserProfile(uid, { fullName, phone }) {
  const cleanName = String(fullName || "").trim();
  const cleanPhone = normalizePhone(phone);

  if (cleanName.length < 2) {
    throw new Error("يرجى إدخال اسم صحيح.");
  }
  if (cleanPhone.length < 8) {
    throw new Error("يرجى إدخال رقم موبايل صحيح.");
  }

  await updateDoc(doc(db, "users", uid), {
    fullName: cleanName,
    phone: cleanPhone,
  });
}

// مراقبة حالة تسجيل الدخول
export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}
