"use client";

import { useEffect, useRef } from "react";
import { Icono } from "./iconos";

// Ventana emergente accesible (elemento <dialog> del navegador).
export function Ventana({ abierta, titulo, cerrar, children }: { abierta: boolean; titulo: string; cerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (abierta && !d?.open) d?.showModal();
    if (!abierta && d?.open) d.close();
  }, [abierta]);
  return (
    <dialog ref={ref} onClose={cerrar} aria-label={titulo} onClick={(e) => e.target === ref.current && cerrar()} className="m-auto w-[min(560px,94vw)] rounded-2xl bg-white p-0 text-osmos-ink shadow-flotante backdrop:bg-osmos-noche/60">
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-osmos-navy">{titulo}</h2>
          <button type="button" aria-label="Cerrar" onClick={cerrar} className="-mr-2 -mt-1.5 flex h-10 w-10 items-center justify-center rounded-lg text-osmos-muted hover:bg-osmos-bg"><Icono nombre="cerrar" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
