import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function OwnerSignIn() {
  const { session, loading, signIn, resetPassword } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (loading) return <div className="app-loading"><div className="spinner" />Restoring workspace session...</div>;
  if (session) return <Navigate to="/dashboard" replace />;

  async function signInSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!email.trim()) { setError("Enter the owner email address."); return; }
    if (!password) { setError("Enter the password."); return; }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (signInError) {
      setError(signInError.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function sendReset() {
    setError("");
    setSuccess("");
    if (!email.trim()) { setError("Enter the owner email address before requesting a reset."); return; }
    setResetting(true);
    try {
      await resetPassword(email.trim());
      setSuccess("Password reset instructions have been sent.");
    } catch (resetError) {
      setError(resetError.message || "Unable to send reset instructions.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <img className="auth-logo" src="/omax-logo.jpeg" alt="OMAX Tailors" />
        <p className="auth-eyebrow">Owner Workspace</p>
        <h1>Welcome back</h1>
        <p className="auth-intro">Sign in to manage customers, measurements, orders and payments.</p>
        {error && <div className="alert error" role="alert">{error}</div>}
        {success && <div className="alert success" role="status">{success}</div>}
        <form onSubmit={signInSubmit}>
          <label>Email address
            <span className="auth-input"><Mail size={18} /><input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="owner@example.com" /></span>
          </label>
          <label>Password
            <span className="auth-input"><LockKeyhole size={18} /><input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" /><button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
          </label>
          <button type="button" className="auth-reset-link" onClick={sendReset} disabled={resetting}>{resetting ? "Sending..." : "Forgot password?"}</button>
          <button className="auth-submit" disabled={submitting}>{submitting ? "Signing in..." : "Sign in to workspace"}</button>
        </form>
      </section>
    </main>
  );
}
