import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
const firebaseConfig = {
  apiKey: "AIzaSyC7Tbqt5FzJK8Z_USkCMWxXiHZp8uRN26A",
  authDomain: "mattedev-account.firebaseapp.com",
  databaseURL: "https://mattedev-account-default-rtdb.firebaseio.com",
  projectId: "mattedev-account",
  storageBucket: "mattedev-account.firebasestorage.app",
  messagingSenderId: "77268069903",
  appId: "1:77268069903:web:040aa6c3981eb3650afd7a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "it";

const screens = {
  auth: document.getElementById("auth-screen"),
  verify: document.getElementById("verify-screen"),
  done: document.getElementById("done-screen"),
  loading: document.getElementById("loading-screen")
};
const form = document.getElementById("auth-form");
const submit = document.getElementById("auth-submit");
const error = document.getElementById("auth-error");
const usernameField = document.getElementById("username-field");
let mode = "login";

function showScreen(name) {
  Object.entries(screens).forEach(([key, element]) => {
    if (element) element.hidden = key !== name;
  });
}

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}

function clearError() {
  error.textContent = "";
  error.hidden = true;
}

function setBusy(isBusy) {
  submit.disabled = isBusy;
  submit.setAttribute("aria-busy", String(isBusy));
}

function getRedirectUrl() {
  const value = new URLSearchParams(location.search).get("redirect");
  if (!value) return "/pages/chat.html";
  try {
    const url = new URL(value, location.origin);
    return url.origin === location.origin ? `${url.pathname}${url.search}${url.hash}` : "/pages/chat.html";
  } catch {
    return "/pages/chat.html";
  }
}

function getAppHint() {
  const name = new URLSearchParams(location.search).get("app");
  if (!name) return "";
  return name.replace(/[^a-zA-Z0-9 _.-]/g, "").slice(0, 40);
}

function friendlyError(err) {
  const code = err?.code || "";
  const messages = {
    "auth/invalid-email": "Email non valida.",
    "auth/user-disabled": "Questo account e stato disabilitato.",
    "auth/user-not-found": "Nessun account trovato con questa email.",
    "auth/wrong-password": "Password non corretta.",
    "auth/invalid-credential": "Email o password non corretti.",
    "auth/email-already-in-use": "Esiste gia un account con questa email.",
    "auth/weak-password": "La password deve contenere almeno 8 caratteri.",
    "auth/too-many-requests": "Troppi tentativi. Riprova tra qualche minuto.",
    "auth/network-request-failed": "Errore di rete. Controlla la connessione.",
    "auth/requires-recent-login": "Accedi di nuovo per continuare."
  };
  return messages[code] || "Si e verificato un errore. Riprova.";
}

let completingUserId = null;

async function completeVerifiedUser(user) {
  if (completingUserId === user.uid) return;
  completingUserId = user.uid;

  await user.reload().catch((err) => {
    console.warn("Impossibile aggiornare lo stato email:", err);
  });
  if (!user.emailVerified) {
    completingUserId = null;
    document.getElementById("verify-email").textContent = user.email || "";
    showScreen("verify");
    return;
  }

  const name = user.displayName;
  document.getElementById("done-name").textContent = name || user.email || "utente";
  showScreen("done");
  location.replace(getRedirectUrl());
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    completingUserId = null;
    showScreen("auth");
    return;
  }
  completeVerifiedUser(user).catch((err) => {
    console.error(err);
    showScreen("auth");
    showError(friendlyError(err));
  });
});

document.querySelectorAll("[data-mode]").forEach((tab) => {
  tab.addEventListener("click", () => {
    mode = tab.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((item) => {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    usernameField.hidden = mode !== "signup";
    usernameField.querySelector("input").required = mode === "signup";
    document.getElementById("auth-title").textContent = mode === "signup" ? "Crea il tuo account" : "Bentornato";
    document.getElementById("auth-subtitle").textContent = mode === "signup"
      ? "Registrati per usare tutte le app MatteDev."
      : "Accedi al tuo account MatteDev.";
    submit.querySelector("span").textContent = mode === "signup" ? "Registrati" : "Accedi";
    form.elements.password.autocomplete = mode === "signup" ? "new-password" : "current-password";
    clearError();
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();
  if (!form.reportValidity()) return;

  const values = new FormData(form);
  const email = String(values.get("email") || "").trim();
  const password = String(values.get("password") || "");
  const username = String(values.get("username") || "").trim();
  setBusy(true);

  try {
    if (mode === "signup") {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        throw new Error("Username non valido.");
      }
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: username }).catch((err) => {
        console.warn("Impossibile aggiornare il nome profilo:", err);
      });
      await sendEmailVerification(credential.user, {
        url: `${location.origin}/pages/login.html`,
        handleCodeInApp: false
      });
      document.getElementById("verify-email").textContent = email;
      showScreen("verify");
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await completeVerifiedUser(credential.user);
    }
  } catch (err) {
    showError(err instanceof Error && !err.code ? err.message : friendlyError(err));
  } finally {
    setBusy(false);
  }
});

document.getElementById("check-verification").addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) {
    showScreen("auth");
    return;
  }
  const message = document.getElementById("verify-message");
  await completeVerifiedUser(user).catch((err) => {
    message.textContent = friendlyError(err);
    message.className = "msg error";
    message.hidden = false;
  });
});

document.getElementById("resend-verification").addEventListener("click", async () => {
  const message = document.getElementById("verify-message");
  if (!auth.currentUser) {
    showScreen("auth");
    return;
  }
  try {
    await sendEmailVerification(auth.currentUser, {
      url: `${location.origin}/pages/login.html`,
      handleCodeInApp: false
    });
    message.textContent = "Nuovo link inviato.";
    message.className = "msg success";
  } catch (err) {
    message.textContent = friendlyError(err);
    message.className = "msg error";
  }
  message.hidden = false;
});

async function signOutUser() {
  await signOut(auth).catch(() => {});
  showScreen("auth");
  clearError();
}

document.getElementById("verify-sign-out").addEventListener("click", signOutUser);
document.getElementById("done-sign-out").addEventListener("click", signOutUser);

const appHint = getAppHint();
if (appHint) {
  const hint = document.getElementById("app-hint");
  hint.textContent = `Continua su ${appHint}`;
  hint.hidden = false;
}

setTimeout(() => {
  if (!screens.loading.hidden) showScreen("auth");
}, 10000);
