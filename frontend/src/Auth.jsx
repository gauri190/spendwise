import { useState } from "react";
import axios from "axios";
import { Wallet, Check, Eye, EyeOff, ArrowLeft } from "lucide-react";
import "./auth.css";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const resetToken = () => new URLSearchParams(window.location.search).get("reset");

const TEXT = {
  login: { title: "Welcome back", sub: "Log in to see your expenses.", button: "Log in" },
  signup: { title: "Create your account", sub: "It takes less than a minute.", button: "Create account" },
  forgot: { title: "Forgot your password?", sub: "Enter your email and we'll send you a reset link.", button: "Send reset link" },
  reset: { title: "Choose a new password", sub: "Pick something you haven't used before.", button: "Update password" }
};

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState(() => (resetToken() ? "reset" : "login"));
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [devLink, setDevLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const signup = mode === "signup";
  const needsEmail = mode !== "reset";
  const needsPassword = mode !== "forgot";
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const switchMode = (m) => {
    setMode(m);
    setError("");
    setNotice("");
    setDevLink("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "forgot") {
        const res = await axios.post(`${BASE}/auth/forgot-password`, { email: form.email });
        setNotice(res.data.message);
        setDevLink(res.data.devResetLink || "");
      } else if (mode === "reset") {
        await axios.post(`${BASE}/auth/reset-password`, { token: resetToken(), password: form.password });
        window.history.replaceState({}, "", window.location.pathname);
        setForm({ ...form, password: "" });
        setMode("login");
        setNotice("Password updated. You can log in now.");
      } else {
        const payload = signup ? form : { email: form.email, password: form.password };
        const res = await axios.post(`${BASE}/auth/${mode}`, payload);
        onAuth(res.data);
        return;
      }
    } catch (err) {
      setError(err.response?.data?.message || "Cannot reach the server. Please try again.");
    }
    setBusy(false);
  };

  return (
    <div className="au-page">
      <section className="au-side">
        <div className="au-brand">
          <div className="au-logo"><Wallet size={22} /></div>
          <span>SpendWise</span>
        </div>

        <div className="au-hero">
          <h1>Know where your money goes.</h1>
          <p>Log every expense in seconds and see your habits take shape, from any device.</p>
        </div>

        <div className="au-visual" aria-hidden="true">
          <div className="au-main-card">
            <small>Sample preview</small>
            <strong>₹12,450</strong>
            <span>spent this month</span>
            <div className="au-donut-row">
              <div className="au-donut" />
              <ul>
                <li><i style={{ background: "#f2b441" }} />Food<b>38%</b></li>
                <li><i style={{ background: "#7fd8c0" }} />Travel<b>24%</b></li>
                <li><i style={{ background: "#8f86f0" }} />Bills<b>22%</b></li>
                <li><i style={{ background: "#d9e4e0" }} />Other<b>16%</b></li>
              </ul>
            </div>
          </div>
          <div className="au-float au-float-a">
            <i style={{ background: "#f2b441" }} />
            <div><b>Groceries</b><small>Food</small></div>
            <em>-₹1,240</em>
          </div>
          <div className="au-float au-float-b">
            <i style={{ background: "#7fd8c0" }} />
            <div><b>Metro pass</b><small>Travel</small></div>
            <em>-₹560</em>
          </div>
        </div>

        <ul className="au-stats">
          <li><Check size={16} /> Private to your account</li>
          <li><Check size={16} /> Works on any device</li>
          <li><Check size={16} /> Free to use</li>
        </ul>
      </section>

      <section className="au-main">
        <form className="au-card" onSubmit={submit}>
          {(mode === "login" || mode === "signup") && (
            <div className="au-tabs" role="tablist">
              <button type="button" className={mode === "login" ? "on" : ""} onClick={() => switchMode("login")}>Log in</button>
              <button type="button" className={signup ? "on" : ""} onClick={() => switchMode("signup")}>Sign up</button>
            </div>
          )}

          <div>
            <h2>{TEXT[mode].title}</h2>
            <p className="au-sub">{TEXT[mode].sub}</p>
          </div>

          {error && <div className="au-error" role="alert">{error}</div>}
          {notice && <div className="au-notice" role="status">{notice}</div>}
          {devLink && (
            <a className="au-devlink" href={devLink}>Local testing: open the reset link</a>
          )}

          {signup && (
            <label className="au-field">
              <span>Name</span>
              <input value={form.name} onChange={set("name")} placeholder="Your name" autoComplete="name" required />
            </label>
          )}

          {needsEmail && (
            <label className="au-field">
              <span>Email</span>
              <input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" required />
            </label>
          )}

          {needsPassword && (
            <label className="au-field">
              <span>{mode === "reset" ? "New password" : "Password"}</span>
              <div className="au-pass">
                <input
                  type={show ? "text" : "password"}
                  value={form.password}
                  onChange={set("password")}
                  placeholder="At least 6 characters"
                  minLength={6}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
                <button type="button" className="au-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          )}

          {mode === "login" && (
            <button type="button" className="au-forgot" onClick={() => switchMode("forgot")}>
              Forgot password?
            </button>
          )}

          <button className="au-submit" disabled={busy}>
            {busy ? "Please wait…" : TEXT[mode].button}
          </button>

          {(mode === "forgot" || mode === "reset") ? (
            <button type="button" className="au-back" onClick={() => switchMode("login")}>
              <ArrowLeft size={16} /> Back to log in
            </button>
          ) : (
            <p className="au-switch">
              {signup ? "Already have an account? " : "New to SpendWise? "}
              <button type="button" onClick={() => switchMode(signup ? "login" : "signup")}>
                {signup ? "Log in" : "Create an account"}
              </button>
            </p>
          )}
        </form>
      </section>
    </div>
  );
}