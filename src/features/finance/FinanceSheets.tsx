import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Trash2 } from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ColorPicker } from '../../components/ui/ColorPicker';
import { getBangkokToday } from '../../lib/date';
import {
  formatCurrency,
  parsePositiveDecimal,
  parseSignedDecimal,
} from '../../lib/format';
import {
  DynamicIcon,
  FINANCE_CATEGORY_ICON_OPTIONS,
  WALLET_ICON_OPTIONS,
} from '../../lib/icons';
import {
  SWATCH_COLORS,
  type FinanceCategory,
  type FinanceCategoryType,
  type Transaction,
  type TransactionType,
  type Wallet,
} from '../../types/database';

/* ======================== Transaction Sheet ======================== */

interface TransactionSheetProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: FinanceCategory[];
  editingTx: Transaction | null;
  saving: boolean;
  onSave: (payload: {
    type: TransactionType;
    amount: number;
    wallet_id: string;
    to_wallet_id: string | null;
    category_id: string | null;
    note: string;
    transaction_date: string;
  }) => Promise<void>;
  onDelete?: (tx: Transaction) => void;
}

export function TransactionSheet({
  open,
  onClose,
  wallets,
  categories,
  editingTx,
  saving,
  onSave,
  onDelete,
}: TransactionSheetProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [txDate, setTxDate] = useState(getBangkokToday());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => (type === 'transfer' ? [] : categories.filter((c) => c.type === type)),
    [categories, type],
  );

  const destinationWallets = useMemo(
    () => wallets.filter((w) => w.id !== walletId),
    [wallets, walletId],
  );

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setWalletId(editingTx.wallet_id);
      setToWalletId(editingTx.to_wallet_id ?? '');
      setCategoryId(editingTx.category_id ?? '');
      setTxDate(editingTx.transaction_date.slice(0, 10));
      setNote(editingTx.note);
    } else {
      setType('expense');
      setAmount('');
      const firstWallet = wallets[0]?.id ?? '';
      setWalletId(firstWallet);
      setToWalletId(wallets.find((w) => w.id !== firstWallet)?.id ?? '');
      setCategoryId('');
      setTxDate(getBangkokToday());
      setNote('');
    }
    setError(null);
  }, [open, editingTx, wallets]);

  // Keep destination wallet valid when switching source wallet
  useEffect(() => {
    if (type !== 'transfer') return;
    if (!toWalletId || toWalletId === walletId) {
      setToWalletId(wallets.find((w) => w.id !== walletId)?.id ?? '');
    }
  }, [type, walletId, toWalletId, wallets]);

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setError(null);
    if (next === 'transfer') {
      setCategoryId('');
    } else {
      // Clear category if it doesn't match the new type
      const match = categories.find((c) => c.id === categoryId && c.type === next);
      if (!match) setCategoryId('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parsePositiveDecimal(amount);
    if (parsedAmount === null) {
      setError('กรุณากรอกจำนวนเงินมากกว่า 0');
      return;
    }
    if (!walletId) {
      setError('กรุณาเลือกกระเป๋าเงิน');
      return;
    }
    if (type === 'transfer') {
      if (wallets.length < 2) {
        setError('ต้องมีอย่างน้อย 2 กระเป๋าเงินจึงจะโอนเงินได้');
        return;
      }
      if (!toWalletId || toWalletId === walletId) {
        setError('กรุณาเลือกกระเป๋าปลายทางที่แตกต่างจากต้นทาง');
        return;
      }
    }
    if (!txDate) {
      setError('กรุณาเลือกวันที่');
      return;
    }

    setError(null);
    await onSave({
      type,
      amount: parsedAmount,
      wallet_id: walletId,
      to_wallet_id: type === 'transfer' ? toWalletId : null,
      category_id: type === 'transfer' ? null : categoryId || null,
      note: note.trim(),
      transaction_date: txDate,
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingTx ? 'แก้ไขรายการ' : 'บันทึกรายการใหม่'}
      subtitle="บันทึกรายจ่าย รายรับ หรือโอนเงินระหว่างกระเป๋า"
      footer={
        <div className="flex items-center justify-between gap-2.5">
          {editingTx && onDelete ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => onDelete(editingTx)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบ</span>
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl border border-[#E6E6E1] text-sm font-medium text-[#18181B] hover:bg-[#F6F6F4]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="transaction-form"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </div>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented toggle */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F6F6F4]">
          {(
            [
              { id: 'expense', label: 'รายจ่าย', activeColor: '#B91C1C' },
              { id: 'income', label: 'รายรับ', activeColor: '#15803D' },
              { id: 'transfer', label: 'โอนเงิน', activeColor: '#18181B' },
            ] as const
          ).map((item) => {
            const active = type === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTypeChange(item.id)}
                className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-white' : 'text-[#64748B] hover:text-[#18181B]'
                }`}
                style={active ? { backgroundColor: item.activeColor } : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Amount */}
        <div>
          <label htmlFor="tx-amount" className="block text-sm font-medium text-[#18181B] mb-1.5">
            จำนวนเงิน (บาท) *
          </label>
          <input
            id="tx-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full min-h-[54px] px-4 rounded-xl border border-[#E6E6E1] text-2xl font-semibold tabular-nums text-[#18181B] placeholder:text-[#CBD5E1] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        {/* Wallets */}
        <div className={`grid gap-3 ${type === 'transfer' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label htmlFor="tx-wallet" className="block text-sm font-medium text-[#18181B] mb-1.5">
              {type === 'transfer' ? 'จากกระเป๋า *' : 'กระเป๋าเงิน *'}
            </label>
            <select
              id="tx-wallet"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {type === 'transfer' && (
            <div>
              <label htmlFor="tx-to-wallet" className="block text-sm font-medium text-[#18181B] mb-1.5">
                ไปกระเป๋า *
              </label>
              <select
                id="tx-to-wallet"
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                disabled={destinationWallets.length === 0}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB] disabled:opacity-60"
              >
                {destinationWallets.length === 0 ? (
                  <option value="">ต้องมีอีก 1 กระเป๋า</option>
                ) : (
                  destinationWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>

        {/* Category (only for income/expense) */}
        {type !== 'transfer' && (
          <div>
            <label htmlFor="tx-category" className="block text-sm font-medium text-[#18181B] mb-1.5">
              หมวดหมู่
            </label>
            <select
              id="tx-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] bg-white text-sm text-[#18181B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">ไม่มีหมวดหมู่</option>
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Date */}
        <div>
          <label htmlFor="tx-date" className="block text-sm font-medium text-[#18181B] mb-1.5">
            วันที่ (เวลาประเทศไทย) *
          </label>
          <input
            id="tx-date"
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        {/* Note */}
        <div>
          <label htmlFor="tx-note" className="block text-sm font-medium text-[#18181B] mb-1.5">
            หมายเหตุ (ถ้ามี)
          </label>
          <input
            id="tx-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={type === 'transfer' ? 'เช่น ย้ายเงินเข้าบัญชีออม' : 'เช่น ก๋วยเตี๋ยวกลางวัน'}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#B91C1C]">
            {error}
          </p>
        )}
      </form>
    </BottomSheet>
  );
}

/* ======================== Wallet Manager Sheet ======================== */

interface WalletManagerSheetProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  balances: Map<string, number>;
  onCreate: (payload: {
    name: string;
    initial_balance: number;
    icon: string;
    color: string;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    payload: { name: string; initial_balance: number; icon: string; color: string },
  ) => Promise<void>;
  onReorder: (reordered: Wallet[]) => void;
  onDelete: (wallet: Wallet) => void;
}

interface SortableWalletRowProps {
  wallet: Wallet;
  liveBal: number;
  onEdit: (w: Wallet) => void;
  onDelete: (w: Wallet) => void;
}

function SortableWalletRow({ wallet, liveBal, onEdit, onDelete }: SortableWalletRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: wallet.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border bg-white transition-shadow ${
        isDragging ? 'border-[#0F766E] shadow-lg opacity-95' : 'border-[#E6E6E1]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`ลากเพื่อจัดลำดับกระเป๋า ${wallet.name}`}
          className="min-h-[34px] min-w-[26px] -ml-1 flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#18181B] hover:bg-[#F6F6F4] cursor-grab active:cursor-grabbing touch-none shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
          style={{ backgroundColor: wallet.color }}
        >
          <DynamicIcon name={wallet.icon} className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#18181B] truncate">{wallet.name}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            คงเหลือ {formatCurrency(liveBal)} · ตั้งต้น {formatCurrency(wallet.initial_balance, { compact: true })}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          aria-label={`แก้ไขกระเป๋า ${wallet.name}`}
          onClick={() => onEdit(wallet)}
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F6F6F4]"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label={`ลบกระเป๋า ${wallet.name}`}
          onClick={() => onDelete(wallet)}
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function WalletManagerSheet({
  open,
  onClose,
  wallets,
  balances,
  onCreate,
  onUpdate,
  onReorder,
  onDelete,
}: WalletManagerSheetProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = wallets.findIndex((w) => w.id === active.id);
    const newIndex = wallets.findIndex((w) => w.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(wallets, oldIndex, newIndex).map((w, idx) => ({
      ...w,
      sort_order: idx,
    }));
    onReorder(reordered);
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [initialBalance, setInitialBalance] = useState('0');
  const [icon, setIcon] = useState('wallet');
  const [color, setColor] = useState('#0F766E');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditingId(null);
    setName('');
    setInitialBalance('0');
    setIcon('wallet');
    setColor('#0F766E');
    setError(null);
  };

  useEffect(() => {
    if (!open) reset();
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('กรุณากรอกชื่อกระเป๋าเงิน');
      return;
    }
    const parsedBal = parseSignedDecimal(initialBalance);
    if (parsedBal === null) {
      setError('ยอดตั้งต้นไม่ถูกต้อง');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (editingId) {
        await onUpdate(editingId, { name: trimmed, initial_balance: parsedBal, icon, color });
      } else {
        await onCreate({ name: trimmed, initial_balance: parsedBal, icon, color });
      }
      reset();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="จัดการกระเป๋าเงิน"
      subtitle="ยอดคงเหลือคำนวณจากยอดตั้งต้นและรายการทั้งหมดทุกช่วงเวลา"
    >
      <form onSubmit={handleSubmit} className="space-y-3 pb-4 border-b border-[#E6E6E1]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ชื่อกระเป๋า เช่น เงินสด, KBank"
            className="min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
          <input
            type="text"
            inputMode="decimal"
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            placeholder="ยอดตั้งต้น (บาท)"
            aria-label="ยอดตั้งต้น"
            className="min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm tabular-nums text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WALLET_ICON_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setIcon(opt.key)}
              aria-label={`ไอคอน ${opt.label}`}
              className={`min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center transition-colors ${
                icon === opt.key
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E6E1] bg-white text-[#64748B]'
              }`}
            >
              <DynamicIcon name={opt.key} className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <ColorPicker
            value={color}
            onChange={setColor}
            presets={SWATCH_COLORS.slice(0, 7)}
            size="sm"
          />
          <div className="ml-auto flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={reset}
                className="text-xs font-medium text-[#64748B] hover:text-[#18181B]"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {editingId ? 'บันทึก' : 'เพิ่มกระเป๋า'}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}
      </form>

      <div className="mt-4 space-y-2">
        {wallets.length > 1 && (
          <p className="text-xs text-[#94A3B8] pb-0.5">
            ลากไอคอนจุดด้านซ้ายเพื่อจัดลำดับการแสดงผลกระเป๋าเงิน
          </p>
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={wallets.map((w) => w.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {wallets.map((w) => (
                <SortableWalletRow
                  key={w.id}
                  wallet={w}
                  liveBal={balances.get(w.id) ?? w.initial_balance}
                  onEdit={(wallet) => {
                    setEditingId(wallet.id);
                    setName(wallet.name);
                    setInitialBalance(String(wallet.initial_balance));
                    setIcon(wallet.icon);
                    setColor(wallet.color);
                  }}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {wallets.length === 0 && (
          <p className="py-6 text-center text-sm text-[#94A3B8]">ยังไม่มีกระเป๋าเงิน</p>
        )}
      </div>
    </BottomSheet>
  );
}

/* ======================== Finance Category Manager Sheet ======================== */

interface FinanceCategoryManagerProps {
  open: boolean;
  onClose: () => void;
  categories: FinanceCategory[];
  onCreate: (payload: {
    name: string;
    type: FinanceCategoryType;
    icon: string;
    color: string;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    payload: { name: string; type: FinanceCategoryType; icon: string; color: string },
  ) => Promise<void>;
  onDelete: (category: FinanceCategory) => void;
}

export function FinanceCategoryManagerSheet({
  open,
  onClose,
  categories,
  onCreate,
  onUpdate,
  onDelete,
}: FinanceCategoryManagerProps) {
  const [tab, setTab] = useState<FinanceCategoryType>('expense');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('utensils');
  const [color, setColor] = useState('#2563EB');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setEditingId(null);
    setName('');
    setIcon(tab === 'income' ? 'briefcase' : 'utensils');
    setColor(tab === 'income' ? '#15803D' : '#2563EB');
  };

  useEffect(() => {
    if (!open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const list = useMemo(
    () => categories.filter((c) => c.type === tab),
    [categories, tab],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdate(editingId, { name: trimmed, type: tab, icon, color });
      } else {
        await onCreate({ name: trimmed, type: tab, icon, color });
      }
      reset();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="จัดการหมวดหมู่การเงิน"
      subtitle="แยกหมวดหมู่รายจ่ายและรายรับอย่างชัดเจน"
    >
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F6F4] mb-4">
        <button
          type="button"
          onClick={() => {
            setTab('expense');
            setEditingId(null);
          }}
          className={`min-h-[38px] rounded-lg text-sm font-medium ${
            tab === 'expense' ? 'bg-white text-[#B91C1C] border border-[#E6E6E1]' : 'text-[#64748B]'
          }`}
        >
          รายจ่าย
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('income');
            setEditingId(null);
          }}
          className={`min-h-[38px] rounded-lg text-sm font-medium ${
            tab === 'income' ? 'bg-white text-[#15803D] border border-[#E6E6E1]' : 'text-[#64748B]'
          }`}
        >
          รายรับ
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 pb-4 border-b border-[#E6E6E1]">
        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tab === 'expense' ? 'เช่น อาหาร, ค่าเดินทาง' : 'เช่น เงินเดือน, ฟรีแลนซ์'}
            className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl border border-[#E6E6E1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {editingId ? 'บันทึก' : 'เพิ่ม'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FINANCE_CATEGORY_ICON_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setIcon(opt.key)}
              aria-label={`ไอคอน ${opt.label}`}
              className={`min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center ${
                icon === opt.key
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E6E6E1] bg-white text-[#64748B]'
              }`}
            >
              <DynamicIcon name={opt.key} className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <ColorPicker
            value={color}
            onChange={setColor}
            presets={SWATCH_COLORS}
            size="sm"
          />
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="ml-auto text-xs font-medium text-[#64748B]"
            >
              ยกเลิกแก้ไข
            </button>
          )}
        </div>
      </form>

      <div className="mt-4 space-y-2">
        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#94A3B8]">
            ยังไม่มีหมวดหมู่{tab === 'expense' ? 'รายจ่าย' : 'รายรับ'}
          </p>
        ) : (
          list.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#E6E6E1] bg-white"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <DynamicIcon name={cat.icon} className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-[#18181B] truncate">{cat.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`แก้ไขหมวดหมู่ ${cat.name}`}
                  onClick={() => {
                    setEditingId(cat.id);
                    setName(cat.name);
                    setIcon(cat.icon);
                    setColor(cat.color);
                  }}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F6F6F4]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`ลบหมวดหมู่ ${cat.name}`}
                  onClick={() => onDelete(cat)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </BottomSheet>
  );
}
