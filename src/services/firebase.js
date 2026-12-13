import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  writeBatch,
  setDoc,
  deleteDoc,
} from 'firebase/firestore';

// 하루투두 / 하루사유와 동일한 Firebase 프로젝트 연동
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC2NldXqWXiAXWoekIJBFnNuxy6LJVm_xo',
  authDomain: 'harutodo-bf5c7.firebaseapp.com',
  projectId: 'harutodo-bf5c7',
  storageBucket: 'harutodo-bf5c7.firebasestorage.app',
  messagingSenderId: '638228683055',
  appId: '1:638228683055:web:67a7b6f007a54d86d7e9da',
};

let fbApp = null;
let fbAuth = null;
let fbDb = null;

export function initFirebaseServices() {
  if (!fbApp) {
    fbApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    fbAuth = getAuth(fbApp);
    fbDb = getFirestore(fbApp);
  }
  return { app: fbApp, auth: fbAuth, db: fbDb };
}

export function subscribeAuth(callback) {
  const { auth } = initFirebaseServices();
  return onAuthStateChanged(auth, callback);
}

export async function loginWithEmail(email, password) {
  const { auth } = initFirebaseServices();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(email, password) {
  const { auth } = initFirebaseServices();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutFirebase() {
  const { auth } = initFirebaseServices();
  await signOut(auth);
}

export function subscribeUserPlaces(uid, onData, onError) {
  const { db } = initFirebaseServices();
  const placesCol = collection(db, 'haru_users', uid, 'lifestamp_places');
  return onSnapshot(
    placesCol,
    (snapshot) => {
      const list = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data && data.id) {
          list.push(data);
        }
      });
      onData(list, snapshot.metadata.hasPendingWrites);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function upsertPlaceCloud(uid, place) {
  if (!uid || !place?.id) return;
  const { db } = initFirebaseServices();
  const ref = doc(db, 'haru_users', uid, 'lifestamp_places', place.id);
  await setDoc(ref, { ...place, updatedAt: Date.now() }, { merge: true });
}

export async function deletePlaceCloud(uid, placeId) {
  if (!uid || !placeId) return;
  const { db } = initFirebaseServices();
  const ref = doc(db, 'haru_users', uid, 'lifestamp_places', placeId);
  await deleteDoc(ref);
}

export async function syncAllPlacesCloud(uid, places) {
  if (!uid) return;
  const { db } = initFirebaseServices();
  const batch = writeBatch(db);
  const now = Date.now();
  places.forEach((place) => {
    if (!place?.id) return;
    const ref = doc(db, 'haru_users', uid, 'lifestamp_places', place.id);
    batch.set(ref, { ...place, updatedAt: now }, { merge: true });
  });
  const metaRef = doc(db, 'haru_users', uid, 'lifestamp_meta', 'state');
  batch.set(metaRef, { updatedAt: now }, { merge: true });
  await batch.commit();
}

export function subscribeUserMeta(uid, onMeta) {
  const { db } = initFirebaseServices();
  const metaRef = doc(db, 'haru_users', uid, 'lifestamp_meta', 'state');
  return onSnapshot(metaRef, (snap) => {
    if (snap.exists()) {
      onMeta(snap.data());
    }
  });
}

export async function saveUserTagsCloud(uid, tags) {
  if (!uid) return;
  const { db } = initFirebaseServices();
  const metaRef = doc(db, 'haru_users', uid, 'lifestamp_meta', 'state');
  await setDoc(metaRef, { tags, updatedAt: Date.now() }, { merge: true });
}

export async function saveUserThemeCloud(uid, theme) {
  if (!uid) return;
  const { db } = initFirebaseServices();
  const metaRef = doc(db, 'haru_users', uid, 'lifestamp_meta', 'state');
  await setDoc(metaRef, { theme, updatedAt: Date.now() }, { merge: true });
}

export async function saveUserRemindersCloud(uid, reminders) {
  if (!uid) return;
  const { db } = initFirebaseServices();
  const metaRef = doc(db, 'haru_users', uid, 'lifestamp_meta', 'state');
  await setDoc(metaRef, { reminders, updatedAt: Date.now() }, { merge: true });
}

export function friendlyFirebaseError(err) {
  const code = String(err?.code || '');
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found')
  ) {
    return '이메일 또는 비밀번호가 올바르지 않아요.';
  }
  if (code.includes('email-already-in-use')) {
    return '이미 가입된 이메일입니다. 로그인 버튼을 눌러 주세요.';
  }
  if (code.includes('weak-password')) {
    return '비밀번호는 6자 이상이어야 해요.';
  }
  if (code.includes('invalid-email')) {
    return '올바른 이메일 형식을 입력해 주세요.';
  }
  if (code.includes('network-request-failed')) {
    return '네트워크 연결을 확인해 주세요.';
  }
  return err?.message || 'Firebase 연결 중 오류가 발생했어요.';
}
