"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import styles from "./sign-in.module.css";

type Mode = "signin" | "signup" | "forgot" | "new-password";

type Errors = { name?: string; email?: string; password?: string; form?: string };

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5v.01" />
    </svg>
  );
}

export default function SignInForm({
  startInNewPassword,
  linkError,
}: {
  startInNewPassword: boolean;
  linkError: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(startInNewPassword ? "new-password" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
    setNotice("");
  }

  function validate(): Errors {
    const e: Errors = {};
    if (mode === "signup" && !name.trim()) e.name = "Please enter your name.";
    if (mode !== "new-password") {
      if (!email.trim()) e.email = "Please enter your email.";
      else if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "That doesn't look like an email address.";
    }
    if (mode !== "forgot") {
      if (!password) e.password = "Please enter a password.";
      else if ((mode === "signup" || mode === "new-password") && password.length < 8)
        e.password = "Use at least 8 characters.";
    }
    return e;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setNotice("");
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    const supabase = createClient();
    const origin = window.location.origin;

    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) return setErrors({ form: error.message });
        // "Keep me signed in" off = the session ends when the browser is closed (see session-guard)
        localStorage.setItem("mf-remember", remember ? "1" : "0");
        sessionStorage.setItem("mf-active", "1");
        router.push("/boards");
        router.refresh();
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim() }, emailRedirectTo: `${origin}/auth/callback` },
        });
        if (error) return setErrors({ form: error.message });
        if (data.session) {
          localStorage.setItem("mf-remember", "1");
          sessionStorage.setItem("mf-active", "1");
          router.push("/boards");
          router.refresh();
        } else {
          setNotice("Check your inbox to confirm your email, then sign in.");
          setMode("signin");
        }
      } else if (mode === "forgot") {
        const next = encodeURIComponent("/sign-in?mode=new-password");
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${origin}/auth/callback?next=${next}`,
        });
        if (error) return setErrors({ form: error.message });
        setNotice("Check your inbox. If that email has an account, a reset link is on its way.");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) return setErrors({ form: error.message });
        localStorage.setItem("mf-remember", "1");
        sessionStorage.setItem("mf-active", "1");
        router.push("/boards");
        router.refresh();
      }
    } catch {
      setErrors({ form: "Something went wrong. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  }

  const heading =
    mode === "signup" ? "Create your account."
    : mode === "forgot" ? "Reset your password."
    : mode === "new-password" ? "Choose a new password."
    : "Welcome back.";
  const subline =
    mode === "signup" ? "Start saving the pieces you find."
    : mode === "forgot" ? "We'll email you a link to set a new one."
    : mode === "new-password" ? "Use at least 8 characters."
    : "Sign in to open your boards.";
  const buttonLabel =
    mode === "signup" ? "Create account"
    : mode === "forgot" ? "Send reset link"
    : mode === "new-password" ? "Set new password"
    : "Sign in";
  const loadingLabel =
    mode === "signup" ? "Creating…" : mode === "forgot" ? "Sending…" : mode === "new-password" ? "Saving…" : "Signing in…";

  const showTabs = mode === "signin" || mode === "signup";
  const passwordLabel = mode === "new-password" ? "New password" : "Password";

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <h2 className="heading">{heading}</h2>
      <div className="divider" />
      <p className="subline">{subline}</p>

      {showTabs ? (
        <div className={styles.tabs} role="tablist">
          <button type="button" role="tab" aria-selected={mode === "signin"}
            className={`${styles.tab} ${mode === "signin" ? styles.tabActive : ""}`}
            onClick={() => switchMode("signin")}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "signup"}
            className={`${styles.tab} ${mode === "signup" ? styles.tabActive : ""}`}
            onClick={() => switchMode("signup")}>Create account</button>
        </div>
      ) : (
        <div style={{ height: 24 }} />
      )}

      {linkError && !notice && !errors.form && (
        <div className={`${styles.message} ${styles.warning}`} role="alert">
          <AlertIcon />
          <span>That link has expired or was already used. Request a new one below.</span>
        </div>
      )}
      {notice && (
        <div className={`${styles.message} ${styles.success}`} role="status">
          <CheckIcon />
          <span>{notice}</span>
        </div>
      )}
      {errors.form && (
        <div className={`${styles.message} ${styles.warning}`} role="alert">
          <AlertIcon />
          <span>{errors.form}</span>
        </div>
      )}

      {mode === "signup" && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="name">Name</label>
          <input id="name" className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
            value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"
            aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
          {errors.name && <p id="name-error" className={styles.error}>{errors.name}</p>}
        </div>
      )}

      {mode !== "new-password" && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="email">Email</label>
          <input id="email" type="email" className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
            value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"
            aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
          {errors.email && <p id="email-error" className={styles.error}>{errors.email}</p>}
        </div>
      )}

      {mode !== "forgot" && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="password">{passwordLabel}</label>
          <div className={styles.inputWrap}>
            <input id="password" type={showPassword ? "text" : "password"}
              className={`${styles.input} ${errors.password ? styles.inputError : ""}`}
              value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined} />
            <button type="button" className={styles.toggle}
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}>
              <EyeIcon off={showPassword} />
            </button>
          </div>
          {errors.password && <p id="password-error" className={styles.error}>{errors.password}</p>}
        </div>
      )}

      {mode === "signin" && (
        <div className={styles.row}>
          <label className={styles.check}>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in
          </label>
          <button type="button" className={styles.linkBtn} onClick={() => switchMode("forgot")}>
            Forgot password?
          </button>
        </div>
      )}
      {mode !== "signin" && <div style={{ height: 8 }} />}

      <button type="submit" className={`btn btn-primary ${styles.submit}`} disabled={loading}>
        {loading ? loadingLabel : buttonLabel}
      </button>

      {mode === "forgot" && (
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <button type="button" className={styles.linkBtn} onClick={() => switchMode("signin")}>
            Back to sign in
          </button>
        </p>
      )}
    </form>
  );
}
