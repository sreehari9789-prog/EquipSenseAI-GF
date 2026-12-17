import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Package, ShoppingCart } from 'lucide-react';
import { api, Equipment, SparePart } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const SparesPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId } = useAppStore();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [reorderAlerts, setReorderAlerts] = useState<SparePart[]>([]);
  const [filterId, setFilterId] = useState<string>(selectedEquipmentId || '');
  const [onlyReorders, setOnlyReorders] = useState(false);
  const [orderedPos, setOrderedPos] = useState<Record<string, { poNumber: string; qty: number }>>({});
  const [busyPartId, setBusyPartId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  useEffect(() => {
    api.getEquipmentList().then(res => setEquipment(res.equipment || [])).catch(() => undefined);
  }, []);

  useEffect(() => {
    api.getSpares(filterId || undefined).then(res => {
      setParts(res.recommendations || []);
      setReorderAlerts(res.reorderAlerts || []);
    }).catch(() => undefined);
  }, [filterId]);

  const requestReorder = async (part: SparePart) => {
    const qty = part.suggestedOrderQty && part.suggestedOrderQty > 0 ? part.suggestedOrderQty : Math.max(2, part.min_stock);
    setBusyPartId(part.id);
    setBanner('');
    try {
      const res = await api.reorderSpare(part.id, qty);
      setOrderedPos(prev => ({ ...prev, [part.id]: { poNumber: res.poNumber, qty: res.quantity } }));
      setBanner(`Submitted purchase order ${res.poNumber} for ${res.quantity}x ${part.part_number} ($${res.estimatedTotal}, ${res.expectedLeadDays}d lead).`);
    } catch (e: any) {
      setBanner(e.message || 'Reorder request failed');
    } finally {
      setBusyPartId(null);
    }
  };

  const displayed = onlyReorders ? parts.filter(p => p.reorderSuggested) : parts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold">Spare Parts & Auto-Reorder</h1>
          <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
            Compatible OEM spares linked to equipment types, active work orders, and minimum stock thresholds (Sample Data).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterId}
            onChange={e => {
              setFilterId(e.target.value);
              if (e.target.value) setSelectedEquipmentId(e.target.value);
            }}
            aria-label="Filter spare parts by equipment"
            className="tap-target rounded-lg border px-3 py-2 text-[15px]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel)', color: 'var(--text)' }}
          >
            <option value="">All Compatible Fleet Parts</option>
            {equipment.map(eq => (
              <option key={eq.id} value={eq.id}>{eq.id} — {eq.name}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyReorders(v => !v)}
            className="tap-target px-4 rounded-lg border text-sm font-semibold"
            style={{
              borderColor: onlyReorders ? 'var(--accent-amber)' : 'var(--line)',
              color: onlyReorders ? 'var(--accent-amber)' : 'var(--text)',
              backgroundColor: 'var(--panel)',
            }}
          >
            Reorder Suggestions ({reorderAlerts.length})
          </button>
        </div>
      </div>

      {banner && (
        <div role="status" className="rounded-lg border px-4 py-3 text-[15px]" style={{ borderColor: 'var(--accent-teal)', backgroundColor: 'var(--panel)', color: 'var(--accent-teal)' }}>
          {banner}
        </div>
      )}

      {reorderAlerts.length > 0 && (
        <div className="bp-card p-4 border-l-4 flex items-start gap-3" style={{ borderLeftColor: 'var(--accent-amber)' }}>
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-amber)' }} />
          <div>
            <div className="font-semibold text-[16px]">
              {reorderAlerts.length} part{reorderAlerts.length > 1 ? 's' : ''} flagged for automatic reorder
            </div>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Stock is at/below minimum threshold or required by an open work order with long supplier lead time.
            </p>
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayed.map(part => (
          <div key={part.id} className="bp-card p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded border" style={{ borderColor: 'var(--info)', color: 'var(--info)' }}>
                  {part.part_number}
                </span>
                <span className="font-mono text-xs uppercase" style={{ color: 'var(--muted)' }}>
                  {part.compatible_type} · Bin {part.location_bin}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold mt-2 flex items-start gap-2">
                <Package className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-teal)' }} />
                <span>{part.name}</span>
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-sm">
              <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Stock / Min</div>
                <div className="font-bold" style={{ color: part.stock <= part.min_stock ? 'var(--danger)' : 'var(--accent-teal)' }}>
                  {part.stock} / {part.min_stock}
                </div>
              </div>
              <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Unit Cost</div>
                <div className="font-bold">${Number(part.unit_cost).toFixed(0)}</div>
              </div>
              <div className="rounded border p-2" style={{ borderColor: 'var(--line)' }}>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>Lead</div>
                <div className="font-bold">{part.lead_time_days}d</div>
              </div>
            </div>

            {part.reorderSuggested ? (
              <div className="rounded-lg border p-2.5 text-sm font-medium" style={{ borderColor: 'var(--accent-amber)', backgroundColor: 'rgba(255,176,32,0.1)', color: 'var(--accent-amber)' }}>
                Reorder {part.suggestedOrderQty} units · {part.reorderReason}
              </div>
            ) : (
              <div className="text-sm" style={{ color: 'var(--muted)' }}>
                {part.recommendation} · Supplier: {part.supplier}
              </div>
            )}

            {orderedPos[part.id] ? (
              <div className="rounded-lg border px-3 py-2 text-sm font-mono inline-flex items-center gap-2" style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}>
                <CheckCircle2 className="w-4 h-4" />
                <span>Ordered +{orderedPos[part.id].qty} ({orderedPos[part.id].poNumber})</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyPartId === part.id}
                onClick={() => void requestReorder(part)}
                className="tap-target w-full rounded-lg border px-3 py-2 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
                style={{
                  borderColor: part.reorderSuggested ? 'var(--accent-amber)' : 'var(--line)',
                  backgroundColor: part.reorderSuggested ? 'var(--accent-amber)' : 'var(--panel-elevated)',
                  color: part.reorderSuggested ? '#0B1220' : 'var(--text)',
                }}
              >
                <ShoppingCart className="w-4 h-4" />
                <span>
                  {busyPartId === part.id
                    ? 'Submitting PO…'
                    : part.reorderSuggested
                      ? `Request Reorder (+${part.suggestedOrderQty})`
                      : 'Order Replacement Stock'}
                </span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
