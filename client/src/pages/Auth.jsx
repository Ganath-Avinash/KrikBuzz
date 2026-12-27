import { useState } from 'react';
import { api, session } from '../api.js';
import { Link, navigate } from '../router.jsx';
import Crest from '../components/Crest.jsx';
import { PHOTO } from '../photo.js';

const DEMO = { email: 'fan@krikbuzz.test', password: 'FanPass123' };

export default function Auth({ mode, auth, next }) {
  const signup = mode === 'signup';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: '' }); };

  const validate = () => {
    const e = {};
    if (signup && !form.name.trim()) e.name = 'Enter the name fans will see.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.password.length < (signup ? 8 : 1)) e.password = signup ? 'Use at least 8 characters.' : 'Enter your password.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(); setErrors(e); setFormError('');
    if (Object.keys(e).length) { document.getElementById(`f-${Object.keys(e)[0]}`)?.focus(); return; }
    setBusy(true);
    try {
      const body = signup ? { ...form, name: form.name.trim() } : { email: form.email, password: form.password };
      const r = await api(`/api/auth/${mode}`, { method: 'POST', body });
      session.set(r); auth.setUser(r.user);
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : r.user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setFormError(err.status === 401 ? 'Email or password is wrong.' : err.status === 409 ? 'That email already has an account. Log in instead.' : err.message);
    } finally { setBusy(false); }
  };

  const err = (k) => errors[k] && <p className="field-err" id={`e-${k}`}>{errors[k]}</p>;
  const bad = (k) => ({ 'aria-invalid': errors[k] ? 'true' : undefined, 'aria-describedby': errors[k] ? `e-${k}` : undefined });

  return (
    <div className="auth">
      <aside className={`auth-side art ${PHOTO ? 'photo' : ''}`} style={{ '--a': '#0b7a55', '--b': '#b8480a' }} aria-label="About accounts">
        {PHOTO && <img src={PHOTO.src} alt={PHOTO.alt} style={{ objectPosition: PHOTO.focus }} />}
        <div className="auth-copy">
          {!PHOTO && <div className="auth-crests" aria-hidden="true">{['Krik Kings', 'Buzz Blazers', 'Harbour Hawks', 'Thar Tigers'].map((t) => <Crest key={t} team={t} size={72} />)}</div>}
          <p className="side-h">Call the next over before it&rsquo;s bowled.</p>
          <p>Pick how many runs it will bring, score points and see your name climb each match&rsquo;s leaderboard.</p>
          {PHOTO?.credit && <p className="credit">Photo: <a href={PHOTO.page} rel="noreferrer">{PHOTO.credit}</a></p>}
        </div>
      </aside>
      <section className="auth-main" aria-labelledby="page-h">
        <form onSubmit={submit} noValidate className="auth-form">
          <h1 id="page-h">{signup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted">{signup ? 'You join as a fan. Admin accounts are created by the site owner.' : 'Log in to predict overs and chat with other fans.'}</p>
          {signup && (
            <div className="field"><label htmlFor="f-name">Name</label>
              <input id="f-name" value={form.name} onChange={set('name')} maxLength={60} autoComplete="name" {...bad('name')} />{err('name')}</div>
          )}
          <div className="field"><label htmlFor="f-email">Email</label>
            <input id="f-email" type="email" inputMode="email" value={form.email} onChange={set('email')} autoComplete="email" {...bad('email')} />{err('email')}</div>
          <div className="field"><label htmlFor="f-password">Password</label>
            <div className="pw">
              <input id="f-password" type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete={signup ? 'new-password' : 'current-password'} {...bad('password')} />
              <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show} aria-label="Show password">{show ? 'Hide' : 'Show'}</button>
            </div>
            {signup && !errors.password && <p className="hint">At least 8 characters.</p>}{err('password')}</div>
          {formError && <p className="form-err" role="alert">{formError}</p>}
          <button className="btn primary lg block" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
          {!signup && (
            <button type="button" className="btn secondary block" onClick={() => { setForm({ ...form, ...DEMO }); setErrors({}); }}>Fill in the demo fan login</button>
          )}
          <p className="switch">{signup ? 'Already have an account?' : 'New here?'} <Link to={`${signup ? '/login' : '/signup'}${next ? `?next=${encodeURIComponent(next)}` : ''}`}>{signup ? 'Log in' : 'Create an account'}</Link></p>
          <p className="switch"><Link to="/">Just watch the matches</Link></p>
        </form>
      </section>
    </div>
  );
}
