import { Icon } from './icons';
import { useStore } from '../lib/store';
import { useOnline } from '../lib/useOnline';
import { usePendingUploads } from '../lib/photoQueue';
import { cloud } from '../lib/cloud';

/**
 * Faixa de aviso no topo das telas: sem internet, erro ao salvar na nuvem ou fotos aguardando envio.
 * Na demonstração (sem nuvem) não aparece.
 */
export function StatusBanner() {
  const online = useOnline();
  const { syncError } = useStore();
  const pending = usePendingUploads();
  if (cloud.kind === 'local') return null;

  if (!online) {
    return (
      <div className="status-banner warn" role="status">
        <Icon name="alert" size={18} />
        <span>
          <strong>Sem internet.</strong> O que você registrar fica guardado neste aparelho e é enviado sozinho quando a
          conexão voltar.
        </span>
      </div>
    );
  }
  if (syncError) {
    return (
      <div className="status-banner error" role="alert">
        <Icon name="alert" size={18} />
        <span>{syncError}</span>
      </div>
    );
  }
  if (pending > 0) {
    return (
      <div className="status-banner" role="status">
        <Icon name="upload" size={18} />
        <span>
          Enviando {pending} {pending === 1 ? 'foto' : 'fotos'} para a nuvem…
        </span>
      </div>
    );
  }
  return null;
}
