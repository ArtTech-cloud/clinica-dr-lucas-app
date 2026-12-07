import { useState } from 'react';
import { IconButton } from './ui';
import { Icon } from './icons';
import { savePhotoFile, usePhotoUrl } from '../lib/photoStore';

interface PhotoSlotProps {
  label: string;
  /** Referência da foto ("photo:<id>"), data URL ou vazio. */
  src: string;
  onChange: (src: string) => void;
  onError?: (message: string) => void;
}

/** Foto gravada no aparelho ou embutida, exibida pelo endereço certo. */
export function PhotoImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const url = usePhotoUrl(src);
  if (!url) return <span className={`photo-missing ${className ?? ''}`} aria-label={alt} />;
  return <img className={className} src={url} alt={alt} />;
}

/**
 * Área para escolher uma foto da galeria ou da câmera do aparelho.
 * A foto é gravada no aparelho assim que escolhida, antes de salvar o atendimento.
 */
export function PhotoSlot({ label, src, onChange, onError }: PhotoSlotProps) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="slot-wrap">
      <label className={`slot ${busy ? 'busy' : ''}`}>
        <input
          type="file"
          accept="image/*"
          hidden
          disabled={busy}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setBusy(true);
            try {
              onChange(await savePhotoFile(file));
            } catch (error) {
              onError?.(error instanceof Error ? error.message : 'Não foi possível abrir a imagem. Use um arquivo JPG ou PNG.');
            } finally {
              setBusy(false);
            }
          }}
        />
        {busy ? (
          <>
            <Icon name="camera" size={22} />
            <span>Salvando foto…</span>
          </>
        ) : src ? (
          <PhotoImg src={src} alt={label} />
        ) : (
          <>
            <Icon name="camera" size={22} />
            <span>{label}</span>
          </>
        )}
      </label>
      {src && !busy && <IconButton label="Remover foto" icon="x" className="slot-clear" onClick={() => onChange('')} />}
    </div>
  );
}
