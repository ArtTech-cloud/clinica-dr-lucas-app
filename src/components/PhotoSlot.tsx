import { IconButton } from './ui';
import { Icon } from './icons';
import { fileToDataUrl } from '../lib/photos';

interface PhotoSlotProps {
  label: string;
  src: string;
  onChange: (src: string) => void;
  onError?: (message: string) => void;
}

/** Área para escolher uma foto da galeria ou da câmera do aparelho. */
export function PhotoSlot({ label, src, onChange, onError }: PhotoSlotProps) {
  return (
    <div className="slot-wrap">
      <label className="slot">
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            try {
              onChange(await fileToDataUrl(file));
            } catch {
              onError?.('Não foi possível abrir a imagem. Use um arquivo JPG ou PNG.');
            }
          }}
        />
        {src ? (
          <img src={src} alt={label} />
        ) : (
          <>
            <Icon name="camera" size={22} />
            <span>{label}</span>
          </>
        )}
      </label>
      {src && <IconButton label="Remover foto" icon="x" className="slot-clear" onClick={() => onChange('')} />}
    </div>
  );
}
