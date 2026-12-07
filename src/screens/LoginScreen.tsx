import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Field } from '../components/ui';
import { useStore } from '../lib/store';

/**
 * Senha de acesso da demonstração publicada. É definida apenas no build (VITE_DEMO_KEY).
 * Sem ela, o acesso local continua aberto: qualquer e-mail e senha de 4 caracteres.
 */
const ACCESS_KEY = import.meta.env.VITE_DEMO_KEY as string | undefined;

export default function LoginScreen() {
  const { session, login } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (session) return <Navigate to="/" replace />;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Informe um e-mail válido.');
      return;
    }
    if (ACCESS_KEY ? password !== ACCESS_KEY : password.length < 4) {
      setError(ACCESS_KEY ? 'Senha incorreta.' : 'A senha precisa ter pelo menos 4 caracteres.');
      return;
    }
    login(email.trim().toLowerCase());
    navigate('/', { replace: true });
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
          <Button type="submit" size="lg" full>
            Entrar
          </Button>
        </form>
        <p className="login-note">
          {ACCESS_KEY
            ? 'Demonstração: os dados exibidos são fictícios e ficam apenas neste aparelho. Use o seu e-mail e a senha enviada pelo Arthur.'
            : 'Versão de demonstração: os dados exibidos são fictícios. Entre com qualquer e-mail e uma senha de pelo menos 4 caracteres.'}
        </p>
      </section>
    </main>
  );
}
