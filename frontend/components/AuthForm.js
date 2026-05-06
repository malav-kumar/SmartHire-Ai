import { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import {
  auth,
  createUserWithEmailAndPassword,
  db,
  doc,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword
} from '../services/firebase';

export default function AuthForm() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(
          doc(db, 'users', credential.user.uid),
          {
            email: credential.user.email,
            createdAt: serverTimestamp()
          },
          { merge: true }
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authShell">
      <form className="authPanel" onSubmit={handleSubmit}>
        <p className="eyebrow">SmartHire AI</p>
        <h1>{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
        {error ? <div className="alert">{error}</div> : null}
        <label>
          Email
          <span className="inputWithIcon">
            <Mail size={18} />
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
          </span>
        </label>
        <label>
          Password
          <span className="inputWithIcon">
            <Lock size={18} />
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" minLength={6} required />
          </span>
        </label>
        <button className="primaryButton" disabled={loading} type="submit">
          {loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <button className="linkButton" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} type="button">
          {mode === 'signin' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
        </button>
      </form>
    </main>
  );
}
