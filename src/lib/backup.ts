import type { StoreData } from './types';

/**
 * Cópia dos dados da clínica em um arquivo (JSON), para o Dr. Lucas guardar onde quiser
 * (Arquivos do iPad, iCloud Drive, computador). As fotos não entram no arquivo: ficam na nuvem,
 * protegidas contra exclusão, e o arquivo guarda a referência de cada uma.
 */
export async function exportBackup(data: StoreData): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const today = new Date().toISOString().slice(0, 10);
  const name = `clinica-dr-lucas-copia-${today}.json`;
  const content = JSON.stringify(
    {
      app: 'clinica-dr-lucas',
      version: 1,
      exportedAt: new Date().toISOString(),
      counts: {
        patients: data.patients.length,
        procedures: data.procedures.length,
        appointments: data.appointments.length,
        waitlist: data.waitlist.length,
      },
      data,
    },
    null,
    2,
  );
  const file = new File([content], name, { type: 'application/json' });

  // No iPad e no iPhone, abre a folha de compartilhamento ("Salvar em Arquivos").
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Cópia dos dados da clínica' });
      return 'shared';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
