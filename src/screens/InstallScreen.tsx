/**
 * Tela mostrada quando o app é aberto pelo Safari do iPad ou do iPhone.
 * Ensina a instalar na Tela de Início, onde ele abre em tela cheia, como um aplicativo.
 */
export default function InstallScreen() {
  const isIpad = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return (
    <main className="login">
      <section className="login-card install-card">
        <img className="login-logo" src="brand/logo-black.png" alt="Dr. Lucas Barbosa — Saúde e Estética Avançada" />
        <p className="login-kicker">Instale o app</p>
        <h1 className="display">Use a clínica como aplicativo.</h1>
        <p className="install-lead">
          No {isIpad ? 'iPad' : 'iPhone'}, o app da clínica funciona instalado na Tela de Início. Leva menos de um minuto:
        </p>
        <ol className="install-steps">
          <li>
            Toque em <strong>Compartilhar</strong>{' '}
            <svg className="install-share" viewBox="0 0 24 24" aria-label="ícone Compartilhar" role="img">
              <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
            </svg>{' '}
            {isIpad ? 'no alto da tela' : 'na barra de baixo'}.
          </li>
          <li>
            Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.
          </li>
          <li>
            Toque em <strong>Adicionar</strong>.
          </li>
          <li>
            Feche o Safari e abra pelo ícone <strong>Clínica</strong>.
          </li>
        </ol>
        <p className="login-note">Não aparece a opção? Abra este endereço no Safari, e não em outro navegador.</p>
      </section>
    </main>
  );
}
