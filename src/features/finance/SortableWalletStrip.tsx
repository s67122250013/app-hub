import React, { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formatCurrency } from '../../lib/format';
import { DynamicIcon } from '../../lib/icons';
import type { Wallet } from '../../types/database';

interface SortableWalletStripProps {
  wallets: Wallet[];
  balances: Map<string, number>;
  activeWalletFilter: string;
  onSelectWallet: (walletId: string) => void;
  onReorder: (reordered: Wallet[]) => void;
}

interface WalletCardFaceProps {
  wallet: Wallet;
  balance: number;
  active: boolean;
  isOverlay?: boolean;
}

function WalletCardFace({ wallet, balance, active, isOverlay = false }: WalletCardFaceProps) {
  return (
    <div
      className={`min-w-[165px] bg-white border rounded-2xl p-3.5 text-left transition-all select-none [-webkit-touch-callout:none] ${
        isOverlay
          ? 'border-[#0F766E] ring-2 ring-[#0F766E]/35 shadow-xl scale-[1.04] cursor-grabbing'
          : active
            ? 'border-[#0F766E] ring-1 ring-[#0F766E]'
            : 'border-[#E6E6E1] hover:border-[#0F766E]/50'
      }`}
    >
      <div className="flex items-center gap-2">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
          style={{ backgroundColor: wallet.color }}
        >
          <DynamicIcon name={wallet.icon} className="w-3.5 h-3.5" />
        </div>
        <span className="text-xs font-medium text-[#64748B] truncate">{wallet.name}</span>
      </div>
      <p
        className={`mt-2.5 text-base font-semibold tabular-nums ${
          balance < 0 ? 'text-[#B91C1C]' : 'text-[#18181B]'
        }`}
      >
        {formatCurrency(balance)}
      </p>
    </div>
  );
}

interface SortableWalletCardProps {
  wallet: Wallet;
  balance: number;
  active: boolean;
  onSelect: () => void;
}

function SortableWalletCard({ wallet, balance, active, onSelect }: SortableWalletCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: wallet.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => {
        if (!isDragging) onSelect();
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-pressed={active}
      aria-label={`กระเป๋า ${wallet.name} คงเหลือ ${formatCurrency(balance)} (กดค้างแล้วลากเพื่อจัดลำดับ)`}
      className={`shrink-0 rounded-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] select-none [-webkit-touch-callout:none] transition-opacity ${
        isDragging ? 'opacity-35' : 'cursor-pointer'
      }`}
    >
      <WalletCardFace wallet={wallet} balance={balance} active={active} />
    </button>
  );
}

export function SortableWalletStrip({
  wallets,
  balances,
  activeWalletFilter,
  onSelectWallet,
  onReorder,
}: SortableWalletStripProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // Separate MouseSensor and TouchSensor so quick horizontal touch swipes scroll
  // the carousel natively without accidentally starting a drag.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 260, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeWallet = activeId ? wallets.find((w) => w.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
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

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <SortableContext items={wallets.map((w) => w.id)} strategy={horizontalListSortingStrategy}>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 pt-0.5 px-0.5">
          {wallets.map((wallet) => (
            <SortableWalletCard
              key={wallet.id}
              wallet={wallet}
              balance={balances.get(wallet.id) ?? wallet.initial_balance}
              active={activeWalletFilter === wallet.id}
              onSelect={() => onSelectWallet(wallet.id)}
            />
          ))}
        </div>
      </SortableContext>

      <DragOverlay dropAnimation={null}>
        {activeWallet ? (
          <WalletCardFace
            wallet={activeWallet}
            balance={balances.get(activeWallet.id) ?? activeWallet.initial_balance}
            active={activeWalletFilter === activeWallet.id}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
