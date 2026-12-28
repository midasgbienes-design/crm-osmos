"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { modulosDe, rutaSeccion } from "@/lib/modulos";
import { Icono } from "./iconos";
import { useSesion } from "./sesion";

type Hallazgo = { tipo: string; titulo: string; detalle: string | null; enlace: string };
const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Buscador general: clientes, equipos, documentos y pantallas del sistema (Ctrl + K).
export function Buscador({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const router = useRouter();
  const { perfil } = useSesion();
  const [q, setQ] = useState("");
  const [datos, setDatos] = useState<Hallazgo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [i, setI] = useState(0);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      setQ("");
      setDatos([]);
      d.showModal();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setDatos([]);
      setBuscando(false);
      return;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      const { data, error } = await supabase().rpc("buscar_todo", { q });
      if (!vigente) return;
      setDatos((data ?? []) as Hallazgo[]);
      setError(error ? "La búsqueda de registros no está disponible todavía. Falta la última actualización de la base de datos." : null);
      setBuscando(false);
    }, 180);
    return () => { vigente = false; clearTimeout(t); };
  }, [q]);

  const pantallas = useMemo(() => {
    const todas: Hallazgo[] = modulosDe(perfil?.rol).flatMap((m) => m.secciones.map((s) => ({ tipo: "Pantalla", titulo: s.nombre, detalle: m.nombre, enlace: rutaSeccion(m, s) })));
    const t = llano(q.trim());
    return (t ? todas.filter((p) => llano(`${p.titulo} ${p.detalle}`).includes(t)) : todas).slice(0, t ? 5 : 8);
  }, [q, perfil?.rol]);

  const lista = [...datos, ...pantallas];
  useEffect(() => setI(0), [q, datos.length]);

  const ir = (h?: Hallazgo) => {
    if (!h) return;
    cerrar();
    router.push(h.enlace);
  };

  return (
    <dialog
      ref={dialogo}
      onClose={cerrar}
      onClick={(e) => e.target === dialogo.current && cerrar()}
      aria-label="Buscar en el sistema"
      className="m-0 mx-auto mt-[8vh] w-[min(640px,94vw)] overflow-hidden rounded-2xl bg-white p-0 text-osmos-ink shadow-flotante backdrop:bg-osmos-noche/60"
    >
      <div className="flex items-center gap-3 border-b border-osmos-line px-4">
        <span className="text-osmos-teal"><Icono nombre="buscar" /></span>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(lista.length - 1, x + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
            if (e.key === "Enter") { e.preventDefault(); ir(lista[i]); }
          }}
          placeholder="Cliente, serie de equipo, factura, teléfono…"
          aria-label="Buscar"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#6B7A99]"
        />
        <button type="button" onClick={cerrar} className="rounded border border-osmos-line px-2 py-1 text-xs text-osmos-muted">Esc</button>
      </div>
      <ul className="max-h-[60vh] overflow-y-auto p-2">
        {error && q.trim().length > 1 ? <li className="px-3 py-2 text-xs text-[#7A5600]">{error}</li> : null}
        {lista.length === 0 ? <li className="px-3 py-6 text-center text-sm text-osmos-muted">{buscando ? "Buscando…" : `Nada coincide con «${q}».`}</li> : null}
        {lista.map((h, n) => (
          <li key={h.tipo + h.enlace}>
            <button
              type="button"
              onMouseEnter={() => setI(n)}
              onClick={() => ir(h)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${n === i ? "bg-osmos-hover" : ""}`}
            >
              <span className="w-20 shrink-0 text-xs font-semibold text-osmos-tealdark">{h.tipo}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{h.titulo}</span>
                {h.detalle ? <span className="block truncate text-xs text-osmos-muted">{h.detalle}</span> : null}
              </span>
              {n === i ? <span className="text-osmos-muted"><Icono nombre="flecha" /></span> : null}
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
