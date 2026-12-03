import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function LoginPage() {
  const navigate = useNavigate();
  const stageRef = useRef(null);

  const [username, setUsername] = useState(() => localStorage.getItem('shop4more_saved_user') || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('shop4more_saved_user')));
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [error, setError] = useState('');
  const [shakeError, setShakeError] = useState(false);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50 });

  const handleStageMouseMove = (e) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSpotlight({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  const handlePasswordKeyEvent = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setShakeError(false);
    setLoading(true);
    try {
      const cleanUsername = username.trim();
      const res = await api.login({ username: cleanUsername, password });
      localStorage.setItem('shop4more_user', JSON.stringify(res.user));
      if (rememberMe) {
        localStorage.setItem('shop4more_saved_user', cleanUsername);
      } else {
        localStorage.removeItem('shop4more_saved_user');
      }
      setLoginSuccess(true);
      setTimeout(() => navigate('/dashboard'), 420);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
      setLoading(false);
    }
  };

  return (
    <div
      ref={stageRef}
      className="login-stage"
      onMouseMove={handleStageMouseMove}
      style={{
        '--mx': `${spotlight.x}%`,
        '--my': `${spotlight.y}%`,
      }}
    >
      <div className="login-stage-spotlight" aria-hidden="true" />
      <div className="login-stage-orb login-orb-1" aria-hidden="true" />
      <div className="login-stage-orb login-orb-2" aria-hidden="true" />

      <main className="login-shell">
        <div className={`login-card-single ${shakeError ? 'login-shake' : ''}`}>
          {/* Brand Header */}
          <div className="login-card-brand">
            <div className="login-logo-wrap">
              <img src="/assets/ICON.jpg" alt="Shop 4 More Logo" />
            </div>
            <span className="login-greeting-chip">
              <span className="login-status-dot" />
              {getTimeGreeting()}
            </span>
            <h1>SHOP 4 MORE</h1>
            <p>Furniture Inventory Management System</p>
          </div>

          {error && (
            <div className="login-error-banner" role="alert">
              <i className="fas fa-circle-exclamation" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div
              className={`login-field-group ${focusedField === 'username' ? 'is-focused' : ''} ${
                username ? 'has-value' : ''
              }`}
            >
              <label className="login-label" htmlFor="login-username">
                Username
              </label>
              <div className="login-input-wrap">
                <i className="fas fa-user login-input-icon" />
                <input
                  id="login-username"
                  type="text"
                  className="login-input"
                  placeholder="Enter your username"
                  autoComplete="username"
                  required
                  value={username}
                  onFocus={() => setFocusedField('username')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setUsername(e.target.value)}
                />
                {username && (
                  <button
                    type="button"
                    className="login-clear-btn"
                    onClick={() => setUsername('')}
                    aria-label="Clear username"
                    tabIndex={-1}
                  >
                    <i className="fas fa-xmark" />
                  </button>
                )}
              </div>
            </div>

            <div
              className={`login-field-group ${focusedField === 'password' ? 'is-focused' : ''} ${
                password ? 'has-value' : ''
              }`}
            >
              <div className="login-label-row">
                <label className="login-label" htmlFor="login-password">
                  Password
                </label>
                {capsLockOn && (
                  <span className="login-capslock-badge">
                    <i className="fas fa-triangle-exclamation" /> Caps Lock On
                  </span>
                )}
              </div>
              <div className="login-input-wrap">
                <i className="fas fa-lock login-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="login-input"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => {
                    setFocusedField(null);
                    setCapsLockOn(false);
                  }}
                  onKeyUp={handlePasswordKeyEvent}
                  onKeyDown={handlePasswordKeyEvent}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="login-options-row">
              <label className="login-remember-toggle">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span className="login-checkbox-box">
                  <i className="fas fa-check" />
                </span>
                <span>Remember username</span>
              </label>

              <span className="login-kbd-hint">
                Press <kbd>Enter</kbd>
              </span>
            </div>

            <button
              type="submit"
              className={`login-submit-btn ${loginSuccess ? 'is-success' : ''}`}
              disabled={loading || !username.trim() || !password}
            >
              <span className="login-btn-shimmer" aria-hidden="true" />
              {loginSuccess ? (
                <>
                  <i className="fas fa-circle-check" />
                  <span>Signed In! Redirecting...</span>
                </>
              ) : loading ? (
                <>
                  <i className="fas fa-spinner fa-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <i className="fas fa-arrow-right login-btn-arrow" />
                </>
              )}
            </button>
          </form>

          <div className="login-footer">
            <span>Aliyah F. Lopez | IE-401</span>
          </div>
        </div>
      </main>
    </div>
  );
}
