import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ResetPassword() {
  const { updatePassword, session, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (loading) return <div className="app-loading"><div className="spinner" />Checking reset session...</div>;
  if (!session) return (
    <main className="auth-page"><section className="auth-card"><img className="auth-logo" src="/omax-logo.jpeg" alt="OMAX Tailors" /><h1>Reset link expired</h1><p className="auth-intro">Request a new password reset from the owner sign-in page.</p><button className="auth-submit" onClick={() => navigate("/auth")}>Return to sign in</button></section></main>
  );

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password.length < 8) { setError("Use at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    setSubmitting(true);
    try {
      await updatePassword(password);
      navigate("/dashboard", { replace: true });
    } catch (updateError) {
      setError(updateError.message || "Unable to update password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <img className="auth-logo" src="/omax-logo.jpeg" alt="OMAX Tailors" />
        <p className="auth-eyebrow">Account Security</p>
        <h1>Set a new password</h1>
        {error && <div className="alert error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <label>New password<span className="auth-input"><LockKeyhole size={18} /><input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
          <label>Confirm password<span className="auth-input"><LockKeyhole size={18} /><input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></span></label>
          <button className="auth-submit" disabled={submitting}>{submitting ? "Updating..." : "Update password"}</button>
        </form>
      </section>
    </main>
  );
}
