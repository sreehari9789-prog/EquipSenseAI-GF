import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { QrCode, X } from 'lucide-react';

interface QrAssetModalProps {
  equipmentId: string;
  equipmentName: string;
  onClose: () => void;
}

export const QrAssetModal: React.FC<QrAssetModalProps> = ({ equipmentId, equipmentName, onClose }) => {
  const [dataUrl, setDataUrl] = useState('');
  const assetPath = `/asset/${encodeURIComponent(equipmentId)}`;
  const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${assetPath}` : assetPath;

  useEffect(() => {
    QRCode.toDataURL(fullUrl, { width: 220, margin: 2, color: { dark: '#0B1220', light: '#FFFFFF' } })
      .then(setDataUrl)
      .catch(() => undefined);
  }, [fullUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true" aria-label="Equipment QR tag">
      <div className="bp-card w-full max-w-sm p-6 text-center space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-bold text-lg">
            <QrCode className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />
            <span>QR Asset Tag</span>
          </div>
          <button type="button" onClick={onClose} className="tap-target px-2 rounded-lg border" style={{ borderColor: 'var(--line)' }} aria-label="Close QR modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-[16px] font-semibold">{equipmentName}</div>
        <div className="font-mono text-sm" style={{ color: 'var(--accent-teal)' }}>{equipmentId}</div>

        {dataUrl && (
          <div className="inline-block p-3 bg-white rounded-xl mx-auto">
            <img src={dataUrl} alt={`QR code for ${equipmentName}`} className="w-48 h-48" />
          </div>
        )}

        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Scan to open Digital Twin, 90-day maintenance timeline, and pre-scoped Copilot.
        </p>

        <Link
          to={assetPath}
          onClick={onClose}
          className="tap-target w-full rounded-lg font-semibold inline-flex items-center justify-center px-4 py-2.5"
          style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
        >
          Open Digital Twin ({equipmentId}) →
        </Link>
      </div>
    </div>
  );
};
