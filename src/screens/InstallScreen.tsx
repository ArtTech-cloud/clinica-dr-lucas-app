/**
 * Tela mostrada quando o app é aberto pelo Safari do iPad ou do iPhone.
 * O iOS não permite um botão "Instalar": a instalação é feita pelo menu do Safari.
 * Por isso a tela mostra uma seta animada apontando para o botão certo e só os passos necessários.
 */
type Layout = 'iphone26' | 'iphone' | 'ipad';

function detectLayout(): Layout {
  const ua = navigator.userAgent;
  const isIpad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (isIpad) return 'ipad';
  // A partir do iOS 26, o Safari do iPhone esconde o Compartilhar dentro do botão "•••", ao lado do endereço.
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  return version >= 26 ? 'iphone26' : 'iphone';
}

function ShareIcon() {
  return (
    <svg className="install-share" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

function DotsIcon() {
  return (
    <span className="install-dots" aria-hidden="true">
      •••
    </span>
  );
}

export default function InstallScreen() {
  const layout = detectLayout();

  const first =
    layout === 'iphone26' ? (
      <>
        Toque em <DotsIcon /> ao lado do endereço, embaixo, e depois em <strong>Compartilhar</strong> <ShareIcon />
      </>
    ) : layout === 'iphone' ? (
      <>
        Toque em <strong>Compartilhar</strong> <ShareIcon />, na barra de baixo
      </>
    ) : (
      <>
        Toque em <strong>Compartilhar</strong> <ShareIcon />, no alto da tela, à direita
      </>
    );

  return (
    <main className="login install">
      <section className="login-card install-card">
        <img className="login-logo" src="brand/logo-black.png" alt="Dr. Lucas Barbosa — Saúde e Estética Avançada" />
        <h1 className="display">Instale o app da clínica</h1>
        <p className="install-lead">Leva menos de um minuto. Depois é só abrir pelo ícone, como qualquer aplicativo.</p>
        <ol className="install-steps">
          <li>
            <span className="install-num">1</span>
            <span>{first}</span>
          </li>
          <li>
            <span className="install-num">2</span>
            <span>
              Toque em <strong>Adicionar à Tela de Início</strong>
              {layout === 'iphone26' ? ' (se não aparecer, toque em "Ver mais")' : ''}
            </span>
          </li>
          <li>
            <span className="install-num">3</span>
            <span>
              Toque em <strong>Adicionar</strong> e abra pelo ícone <strong>Clínica</strong>
            </span>
          </li>
        </ol>
        <p className="login-note">Use o Safari. Em outro navegador, a opção pode não aparecer.</p>
      </section>
      <div className={`install-arrow install-arrow-${layout}`} aria-hidden="true">
        <svg viewBox="0 0 48 64">
          <path d="M24 4v52M8 40l16 16 16-16" />
        </svg>
      </div>
    </main>
  );
}
