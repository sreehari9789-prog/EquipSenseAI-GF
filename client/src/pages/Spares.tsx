import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Package, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { NextStepCard } from '../components/NextStepCard.js';
import { getNextSuggestion } from '../flow/orchestrator.js';
import { useGuidedFlow } from '../hooks/useGuidedFlow.js';
import { useVoice } from '../hooks/useVoice.js';
import { api, CasePartRecord, Equipment, SparePart } from '../lib/api.js';
import { useAppStore } from '../lib/store.js';

export const SparesPage: React.FC = () => {
  const { selectedEquipmentId, setSelectedEquipmentId, applyCaseUpdate } = useAppStore();
  const { activeCase, goToStep } = useGuidedFlow();
  const voice = useVoice();

  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [reorderAlerts, setReorderAlerts] = useState<SparePart[]>([]);
  const [filterId, setFilterId] = useState<string>(selectedEquipmentId || '');
  const [onlyReorders, setOnlyReorders] = useState(false);
  const [orderedPos, setOrderedPos] = useState<Record<string, { poNumber: string; qty: number }>>({});
  const [busyPartId, setBusyPartId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  // Guided case parts state
  const [caseParts, setCaseParts] = useState<CasePartRecord[]>([]);
  const [catalogParts, setCatalogParts] = useState<SparePart[]>([]);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [addPartId, setAddPartId] = useState('');
  const [caseBusy, setCaseBusy] = useState(false);
  const loadedPartsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    api.getEquipmentList().then(res => setEquipment(res.equipment || [])).catch(() => undefined);
  }, []);

  useEffect(() => {
    const targetFilter = activeCase?.equipment?.id || filterId;
    api.getSpares(targetFilter || undefined).then(res => {
      setParts(res.recommendations || []);
      setReorderAlerts(res.reorderAlerts || []);
    }).catch(() => undefined);
  }, [filterId, activeCase?.equipment?.id]);

  const isPartsStale = Boolean(activeCase?.staleSteps.includes('parts'));
  const diagSignature = activeCase?.diagnosis?.faults?.[0]?.name || '';

  useEffect(() => {
    if (!activeCase || !activeCase.equipment) return;
    const key = `${activeCase.id}:${activeCase.equipment.id}:${isPartsStale ? 'stale' : 'fresh'}:${diagSignature}`;
    if (loadedPartsKeyRef.current === key && activeCase.parts.length > 0) return;
    loadedPartsKeyRef.current = key;
    api.getCaseParts(activeCase.id)
      .then(res => {
        applyCaseUpdate(res.case);
        setCaseParts(res.case.parts || []);
        setCatalogParts(res.catalogParts || []);
        setConflictMsg(res.suggestion || null);
        if (res.catalogParts?.length && !addPartId) {
          setAddPartId(res.catalogParts[0].id);
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, activeCase?.equipment?.id, isPartsStale, diagSignature]);

  const updateCasePartQty = (partId: string, nextQty: number) => {
    const safeQty = Math.max(1, Math.min(200, nextQty || 1));
    setCaseParts(prev =>
      prev.map(p => (p.part_id === partId ? { ...p, qty: safeQty } : p)),
    );
  };

  const removeCasePart = (partId: string) => {
    setCaseParts(prev => prev.filter(p => p.part_id !== partId));
  };

  const handleAddCatalogPart = () => {
    const master = catalogParts.find(p => p.id === addPartId);
    if (!master) return;
    if (caseParts.some(p => p.part_id === master.id)) {
      updateCasePartQty(master.id, (caseParts.find(p => p.part_id === master.id)?.qty || 1) + 1);
      return;
    }
    const newRow: CasePartRecord = {
      id: `CP-${Date.now().toString(36)}`,
      case_id: activeCase!.id,
      part_id: master.id,
      partNo: master.part_number,
      name: master.name,
      qty: 1,
      stock: master.stock,
      cost: Number(master.unit_cost),
      leadTimeDays: master.lead_time_days,
      fitsSchedule: master.stock >= 1 || master.lead_time_days <= 3,
      supplier: master.supplier,
      locationBin: master.location_bin,
      selected: true,
      poNumber: null,
    };
    setCaseParts(prev => [...prev, newRow]);
  };

  const confirmCasePartsList = async (createPurchaseRequest: boolean) => {
    if (!activeCase) return;
    setCaseBusy(true);
    setBanner('');
    try {
      const res = await api.confirmCaseParts(activeCase.id, {
        parts: caseParts.map(p => ({ id: p.id, part_id: p.part_id, qty: p.qty, selected: p.selected })),
        createPurchaseRequest,
      });
      applyCaseUpdate(res.case);
      setCaseParts(res.case.parts || []);
      setBanner(
        res.purchaseRequestId
          ? `Confirmed parts list ($${res.totalCost.toFixed(2)}) & created Purchase Request ${res.purchaseRequestId} linked to work order.`
          : `Confirmed ${res.case.parts.filter(p => p.selected).length} repair part(s) totaling $${res.totalCost.toFixed(2)}.`,
      );
      voice.speak('Spare parts confirmed. Shall I compile your maintenance case report?');
    } catch (err: any) {
      setBanner(err?.message || 'Failed to confirm spare parts');
    } finally {
      setCaseBusy(false);
    }
  };

  useEffect(() => {
    const onVoiceAction = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.type === 'confirm_parts') {
        void confirmCasePartsList(false);
      }
    };
    window.addEventListener('equipsense:voice-action', onVoiceAction);
    return () => window.removeEventListener('equipsense:voice-action', onVoiceAction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase?.id, caseParts]);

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
  const totalCasePartsCost = caseParts
    .filter(p => p.selected)
    .reduce((sum, p) => sum + p.cost * p.qty, 0);
  const nextSuggestion = getNextSuggestion(activeCase, 'parts');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[44px] font-bold">
            {activeCase ? 'Step 5 · Case Spare Parts & Order List' : 'Spare Parts & Auto-Reorder'}
          </h1>
          <p className="text-[16px]" style={{ color: 'var(--muted)' }}>
            Compatible OEM spares linked to equipment types, diagnosed fault, and scheduled lead time (Sample Data).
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

      {/* Active Guided Case Parts Bill of Materials */}
      {activeCase && activeCase.equipment && (
        <section className="bp-card p-5 space-y-4 border-2" style={{ borderColor: 'var(--accent-teal)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs uppercase" style={{ color: 'var(--accent-teal)' }}>
                Case {activeCase.id} · {activeCase.equipment.name} ({activeCase.diagnosis?.faults?.[0]?.name || 'Fault Repair'})
              </div>
              <h2 className="font-display text-2xl font-bold">Required Spare Parts for This Repair</h2>
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: 'var(--accent-amber)' }}>
              Total: ${totalCasePartsCost.toFixed(2)}
            </div>
          </div>

          {conflictMsg && (
            <div className="rounded-lg border p-3 text-sm flex items-start gap-2.5" style={{ borderColor: 'var(--accent-amber)', backgroundColor: 'rgba(255,176,32,0.1)', color: 'var(--accent-amber)' }}>
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{conflictMsg}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b font-mono text-xs uppercase" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                  <th className="py-2 pr-3">Part No</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 pr-3">Unit Cost</th>
                  <th className="py-2 pr-3">Lead / Schedule Fit</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {caseParts.map(p => (
                  <tr key={p.part_id} className="border-b" style={{ borderColor: 'var(--line)' }}>
                    <td className="py-2.5 pr-3 font-mono font-semibold" style={{ color: 'var(--info)' }}>{p.partNo}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      {p.name}
                      {p.poNumber && (
                        <span className="ml-2 px-1.5 py-0.5 rounded font-mono text-[11px]" style={{ backgroundColor: 'rgba(31,209,181,0.16)', color: 'var(--accent-teal)' }}>
                          {p.poNumber}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={p.qty}
                        aria-label={`Quantity for ${p.partNo}`}
                        onChange={e => updateCasePartQty(p.part_id, Number(e.target.value))}
                        className="w-16 rounded border px-2 py-1 font-mono text-sm"
                        style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
                      />
                    </td>
                    <td className="py-2.5 pr-3 font-mono" style={{ color: p.stock < p.qty ? 'var(--danger)' : 'var(--accent-teal)' }}>
                      {p.stock} in stock
                    </td>
                    <td className="py-2.5 pr-3 font-mono">${p.cost.toFixed(2)}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs">
                      <span style={{ color: p.fitsSchedule ? 'var(--accent-teal)' : 'var(--accent-amber)' }}>
                        {p.leadTimeDays}d · {p.fitsSchedule ? 'Fits schedule' : 'Exceeds schedule'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeCasePart(p.part_id)}
                        aria-label={`Remove ${p.partNo}`}
                        className="p-1.5 rounded border text-red-400 hover:opacity-80"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={addPartId}
                onChange={e => setAddPartId(e.target.value)}
                aria-label="Add spare part from catalogue"
                className="tap-target rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--panel-elevated)', color: 'var(--text)' }}
              >
                {catalogParts.map(cp => (
                  <option key={cp.id} value={cp.id}>
                    {cp.part_number} — {cp.name} (${Number(cp.unit_cost).toFixed(0)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddCatalogPart}
                className="tap-target px-3.5 py-2 rounded-lg border text-sm font-semibold inline-flex items-center gap-1.5"
                style={{ borderColor: 'var(--accent-teal)', color: 'var(--accent-teal)' }}
              >
                <Plus className="w-4 h-4" /> Add Part
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={caseBusy}
                onClick={() => void confirmCasePartsList(false)}
                className="tap-target px-4 py-2 rounded-lg font-semibold text-sm"
                style={{ backgroundColor: 'var(--accent-teal)', color: '#0B1220' }}
              >
                {caseBusy ? 'Saving…' : 'Confirm Order List'}
              </button>
              <button
                type="button"
                disabled={caseBusy}
                onClick={() => void confirmCasePartsList(true)}
                className="tap-target px-4 py-2 rounded-lg font-semibold text-sm inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--accent-amber)', color: '#0B1220' }}
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Create Purchase Request</span>
              </button>
            </div>
          </div>

          {nextSuggestion && (
            <NextStepCard
              title={nextSuggestion.title}
              reason={nextSuggestion.reason}
              continueLabel="Generate Case Report"
              onContinue={() => void goToStep('report')}
            />
          )}
        </section>
      )}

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
