import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Field } from '../components/ui';
import { useStore } from '../lib/store';

export default function LoginScreen() {
  const { session, login } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Informe um e-mail válido.');
      return;
    }
    // A conferência da senha fica no adaptador da nuvem (lib/cloud.ts).
    setBusy(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate('/', { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-card">
        <img className="login-logo" src="brand/logo-black.png" alt="Dr. Lucas Barbosa — Saúde e Estética Avançada" />
        <p className="login-kicker">Gestão da clínica</p>
        <h1 className="display">Cada paciente, retorno e resultado em um só lugar.</h1>
        <form className="form" onSubmit={submit} noValidate>
          <Field label="E-mail">
            <input
              className="input"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nome@exemplo.com"
            />
          </Field>
          <Field label="Senha">
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Sua senha"
            />
          </Field>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" full disabled={busy}>
            {busy ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
        <p className="login-note">
          {import.meta.env.VITE_DEMO_KEY
            ? 'Demonstração: os dados exibidos são fictícios e ficam apenas neste aparelho. Use o seu e-mail e a senha enviada pelo Arthur.'
            : 'Versão de demonstração: os dados exibidos são fictícios. Entre com qualquer e-mail e uma senha de pelo menos 4 caracteres.'}
        </p>
      </section>
    </main>
  );
}
