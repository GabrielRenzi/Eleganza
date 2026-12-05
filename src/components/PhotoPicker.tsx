import { useEffect, useRef, useState } from 'react';

const MAX_BYTES = 25 * 1024 * 1024;

function isImage(file: File): boolean {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

type PhotoPickerProps = {
  onAdd: (files: File[]) => void;
  disabled?: boolean;
  status?: string | null;
};

export function PhotoPicker({ onAdd, disabled = false, status = null }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function add(list: FileList | File[]) {
    const all = Array.from(list);
    const images = all.filter(isImage);
    const accepted = images.filter((file) => file.size <= MAX_BYTES);
    const ignored = all.length - accepted.length;

    if (!accepted.length) {
      setMessage(
        images.length && !accepted.length
          ? 'Cada foto pode ter no máximo 25 MB.'
          : 'Envie apenas fotos JPG, PNG ou WebP.',
      );
      return;
    }

    setMessage(ignored ? 'Algumas fotos foram ignoradas. Use JPG, PNG ou WebP de até 25 MB.' : null);
    onAdd(accepted);
  }

  return (
    <div
      className={over ? 'dropzone over' : 'dropzone'}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (!disabled && event.dataTransfer.files.length) add(event.dataTransfer.files);
      }}
    >
      <p>{status || 'Arraste as fotos para cá'}</p>
      <button type="button" className="btn" disabled={disabled} onClick={() => inputRef.current?.click()}>
        Escolher fotos
      </button>
      <input
        ref={inputRef}
        className="file-input"
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        onChange={(event) => {
          if (event.target.files) add(event.target.files);
          event.target.value = '';
        }}
      />
      {message ? <p className="form-error">{message}</p> : null}
    </div>
  );
}

type PhotoPreviewListProps = {
  files: File[];
  onRemove: (index: number) => void;
  disabled?: boolean;
};

export function PhotoPreviewList({ files, onRemove, disabled = false }: PhotoPreviewListProps) {
  const [items, setItems] = useState<{ url: string; name: string }[]>([]);

  useEffect(() => {
    const next = files.map((file) => ({ url: URL.createObjectURL(file), name: file.name }));
    setItems(next);
    return () => {
      next.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [files]);

  if (!items.length) return null;

  return (
    <ul className="previews">
      {items.map((item, index) => (
        <li key={item.url} className="preview">
          <img src={item.url} alt={item.name} />
          <button
            type="button"
            className="thumb-delete"
            onClick={() => onRemove(index)}
            disabled={disabled}
            aria-label={`Remover ${item.name}`}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
