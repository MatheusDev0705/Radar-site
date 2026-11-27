"use client";

import { createContext, useContext, useState } from "react";
import type { ContactContext } from "@/server/messaging";

type Value = ContactContext & { countSent: () => void };

const Context = createContext<Value | null>(null);

/** Mantém a contagem de mensagens atualizada enquanto a tela está aberta. */
export function ContactProvider({
  value,
  children,
}: {
  value: ContactContext;
  children: React.ReactNode;
}) {
  const [sent, setSent] = useState(0);
  return (
    <Context
      value={{
        ...value,
        sentToday: value.sentToday + sent,
        sentTotal: value.sentTotal + sent,
        countSent: () => setSent((n) => n + 1),
      }}
    >
      {children}
    </Context>
  );
}

export function useContact() {
  const value = useContext(Context);
  if (!value) throw new Error("ContactProvider ausente");
  return value;
}
