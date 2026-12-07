import { Button, Sheet, useToast } from './ui';
import { useStore } from '../lib/store';
import { fmtBRL, todayKey } from '../lib/dates';
import type { PackageInfo } from '../lib/selectors';

/**
 * Encerra um pacote antes do fim, por exemplo quando o paciente desiste.
 * Como o pacote é pago por sessão, o que foi usado já está registrado; os avisos das sessões restantes deixam de aparecer.
 */
export function ClosePackageSheet({ item, onClose }: { item: PackageInfo | null; onClose: () => void }) {
  const { dispatch } = useStore();
  const toast = useToast();

  function confirm() {
    if (!item) return;
    dispatch({ type: 'CLOSE_PACKAGE', id: item.procedure.id, date: todayKey() });
    toast(`Pacote de ${item.patient.name.split(' ')[0]} encerrado com ${item.used} de ${item.total} sessões.`);
    onClose();
  }

  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title="Encerrar pacote"
      subtitle={item ? `${item.patient.name} · ${item.name}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button variant="danger" onClick={confirm}>
            Encerrar pacote
          </Button>
        </>
      }
    >
      {item && (
        <div className="stack">
          <p>
            {item.used} de {item.total} sessões realizadas, {item.remaining}{' '}
            {item.remaining === 1 ? 'sessão restante' : 'sessões restantes'}. Valor recebido nas sessões: {fmtBRL(item.paid)}.
          </p>
          <p className="muted">
            As sessões já feitas continuam no prontuário. O pacote deixa de aparecer nos avisos da agenda e do início.
          </p>
        </div>
      )}
    </Sheet>
  );
}
