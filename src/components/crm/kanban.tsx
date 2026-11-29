"use client";

import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { useId } from "react";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/business";
import type { Lead } from "@/lib/crm";
import { LeadSummary, RemoveButton, StatusSelect } from "./lead-summary";

interface Actions {
  onMove: (lead: Lead, status: LeadStatus) => void;
  onRemove: (lead: Lead) => void;
}

function Card({ lead, today, onMove, onRemove }: { lead: Lead; today: string } & Actions) {
  const locked = lead.status === "nao_contatar";
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({ id: lead.id, disabled: locked });

  return (
    <li
      ref={setNodeRef}
      aria-label={lead.business.name}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={`space-y-2 rounded-2xl border bg-surface p-3 ${isDragging ? "relative z-50 rotate-2 border-brand shadow-2xl" : "border-line"}`}
    >
      <div className="flex items-start gap-2">
        {!locked && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="-m-2 flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted"
            aria-label={`Arrastar ${lead.business.name}`}
            {...listeners}
            {...attributes}
          >
            <GripVertical aria-hidden className="size-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <LeadSummary lead={lead} today={today} />
        </div>
      </div>
      <StatusSelect lead={lead} onMove={onMove} />
      <RemoveButton name={lead.business.name} onClick={() => onRemove(lead)} />
    </li>
  );
}

function Column({
  status,
  leads,
  ...card
}: { status: LeadStatus; leads: Lead[]; today: string } & Actions) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={LEAD_STATUS_LABELS[status]}
      className={`flex w-64 shrink-0 snap-start flex-col gap-2 rounded-3xl border-2 border-dashed p-2 transition-colors duration-200 ${
        isOver ? "border-brand bg-brand-soft" : "border-transparent bg-line/50"
      }`}
    >
      <h2 className="flex items-center justify-between gap-2 px-2 pt-1 font-bold">
        {LEAD_STATUS_LABELS[status]}
        {/* A chave faz o número saltar quando um lead entra ou sai. */}
        <span key={leads.length} className="pop min-w-7 rounded-full bg-surface px-2 text-center text-sm text-muted">
          {leads.length}
        </span>
      </h2>
      <ul className="min-h-24 space-y-2">
        {leads.map((lead) => (
          <Card key={lead.id} lead={lead} {...card} />
        ))}
      </ul>
    </section>
  );
}

export function Kanban({
  leads,
  today,
  onMove,
  onRemove,
}: { leads: Lead[]; today: string } & Actions) {
  const id = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    const lead = leads.find((l) => l.id === active.id);
    if (lead && over && over.id !== lead.status) onMove(lead, over.id as LeadStatus);
  }

  return (
    <DndContext id={id} sensors={sensors} onDragEnd={onDragEnd}>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3">
        {LEAD_STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            leads={leads.filter((l) => l.status === status)}
            today={today}
            onMove={onMove}
            onRemove={onRemove}
          />
        ))}
      </div>
    </DndContext>
  );
}
