"use client";

import { formatoNumero } from "@/lib/formato";
import { numeroAgua, type Parametro } from "@/lib/agua";
import { recomendar, type Demanda, type Recomendacion } from "@/lib/tratamiento";

// ---------------------------------------------------------------- Medidor
// Posición de un valor en la regla (0–100). El límite siempre queda en el mismo sitio,
// así todos los parámetros se leen igual aunque tengan escalas muy distintas.
function posicion(n: number, min: number | null, max: number | null) {
  if (min !== null && max !== null) {
    if (n < min) return (25 * n) / (min || 1);
    if (n > max) return 75 + 23 * (1 - max / n);
    return 25 + (50 * (n - min)) / (max - min || 1);
  }
  if (max === null) return null;
  if (max === 0) return n === 0 ? 2 : 62 + 36 * (1 - 1 / (1 + n / 10));
  return n <= max ? (60 * n) / max : 60 + 38 * (1 - max / n);
}

export function limiteTexto(p: { minimo: number | null; maximo: number | null; unidad: string | null }) {
  const u = p.unidad ? ` ${p.unidad}` : "";
  if (p.minimo !== null && p.maximo !== null) return `${p.minimo} a ${p.maximo}${u}`;
  if (p.maximo !== null) return p.maximo === 0 ? "Ausencia" : `Hasta ${formatoNumero(p.maximo) === "0" ? p.maximo : p.maximo.toLocaleString("es-DO", { maximumFractionDigits: 4 })}${u}`;
  return "Sin límite";
}

export function Medidor({ p, crudo, tratado }: { p: Pick<Parametro, "nombre" | "minimo" | "maximo" | "unidad">; crudo?: string | null; tratado?: string | null }) {
  // "< 1" en bacterias quiere decir que no se detectaron.
  const leer = (v?: string | null) => { const n = numeroAgua(v); return p.maximo === 0 && n !== null && n <= 2 && v?.trim().startsWith("<") ? 0 : n; };
  const c = leer(crudo), t = leer(tratado);
  if (p.maximo === null || (c === null && t === null)) return null;
  const rango = p.minimo !== null;
  const pc = c === null ? null : posicion(c, p.minimo, p.maximo);
  const pt = t === null ? null : posicion(t, p.minimo, p.maximo);
  return (
    <div role="img" aria-label={`${p.nombre}: ${crudo ? `cruda ${crudo}` : ""} ${tratado ? `tratada ${tratado}` : ""}, límite ${limiteTexto(p)}`} className="relative h-5 min-w-[150px]">
      <div className="absolute inset-x-0 top-1/2 flex h-2 -translate-y-1/2 overflow-hidden rounded-full">
        {rango ? <span className="w-1/4 bg-[#F6CFCF]" /> : null}
        <span className={rango ? "w-1/2 bg-[#BFE5D0]" : "w-[60%] bg-[#BFE5D0]"} />
        <span className="flex-1 bg-[#F6CFCF]" />
      </div>
      {pc !== null && pt !== null ? <span className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-osmos-navy/50" style={{ left: `${Math.min(pc, pt)}%`, width: `${Math.abs(pc - pt)}%` }} /> : null}
      {pc !== null ? <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#9A5B13] bg-white" style={{ left: `${pc}%` }} /> : null}
      {pt !== null ? <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-osmos-teal shadow" style={{ left: `${pt}%` }} /> : null}
    </div>
  );
}

export function LeyendaMedidor({ tratada = true }: { tratada?: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-osmos-muted">
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-[3px] border-[#9A5B13] bg-white" />Agua cruda</span>
      {tratada ? <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-osmos-teal" />Agua tratada</span> : null}
      <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-[#BFE5D0]" />Dentro del límite</span>
      <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-[#F6CFCF]" />Fuera</span>
    </div>
  );
}

// ---------------------------------------------------------------- Tren de tratamiento
export function Tren({ r, compacto = false }: { r: Recomendacion; compacto?: boolean }) {
  if (!r.etapas.length) return <p className="text-sm text-osmos-muted">{r.notas.length && r.notas[0].startsWith("Escriba") ? r.notas[0] : "Con estos resultados no hace falta un sistema de tratamiento."}</p>;
  return (
    <ol className="relative flex flex-col">
      {r.etapas.map((e, i) => (
        <li key={e.clave} className="relative flex gap-3.5 pb-4 last:pb-0">
          {i < r.etapas.length - 1 ? <span className="absolute left-[13px] top-7 h-[calc(100%-26px)] w-[2px] bg-gradient-to-b from-osmos-navy to-osmos-teal opacity-40" /> : null}
          <span className="z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-osmos-navy text-xs font-bold text-white">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <strong className="text-[15px] text-osmos-navy">{e.nombre}</strong>
              <span className="text-[13px] font-semibold text-osmos-tealdark">{e.tamano}</span>
            </div>
            <p className="text-[13px] text-osmos-ink">{e.motivos.join(". ")}.</p>
            {!compacto && e.operacion ? <p className="text-xs text-osmos-muted">{e.operacion}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

const N = ({ id, texto, valor, onChange, sufijo, max }: { id: string; texto: string; valor: number; onChange: (n: number) => void; sufijo?: string; max?: number }) => (
  <div>
    <label className="label" htmlFor={id}>{texto}</label>
    <div className="flex items-center gap-1.5">
      <input id={id} type="number" inputMode="decimal" min={0} max={max} step="any" value={Number.isFinite(valor) ? valor : ""} onChange={(e) => onChange(Number(e.target.value))} className="input text-right" />
      {sufijo ? <span className="shrink-0 text-xs text-osmos-muted">{sufijo}</span> : null}
    </div>
  </div>
);

// Cuánta agua necesita el cliente: cambia el tamaño de cada etapa al momento.
export function PanelDemanda({ d, onCambio, r }: { d: Demanda; onCambio: (d: Demanda) => void; r: ReturnType<typeof recomendar> }) {
  const set = (k: keyof Demanda) => (n: number) => onCambio({ ...d, [k]: n });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex rounded-lg bg-osmos-bg p-1 text-[13px] font-semibold">
        {(["personas", "volumen"] as const).map((m) => (
          <button key={m} type="button" aria-pressed={d.modo === m} onClick={() => onCambio({ ...d, modo: m })} className={`h-8 flex-1 rounded-md ${d.modo === m ? "bg-white text-osmos-navy shadow-tarjeta" : "text-osmos-muted"}`}>
            {m === "personas" ? "Por personas" : "Por volumen"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {d.modo === "personas" ? (
          <>
            <N id="d-unidades" texto="Viviendas o unidades" valor={d.unidades} onChange={set("unidades")} />
            <N id="d-personas" texto="Personas por unidad" valor={d.personas} onChange={set("personas")} />
            <N id="d-litros" texto="Litros por persona al día" valor={d.litros} onChange={set("litros")} />
          </>
        ) : (
          <N id="d-m3" texto="Consumo por día" valor={d.m3dia} onChange={set("m3dia")} sufijo="m³" />
        )}
        <N id="d-horas" texto="Horas de operación al día" valor={d.horas} onChange={set("horas")} max={24} />
        {r.etapas.some((e) => e.clave === "osmosis") ? <N id="d-oi" texto="Agua que va a ósmosis" valor={Math.round(r.osmosisPct)} onChange={set("osmosisPct")} sufijo="%" max={100} /> : null}
      </div>
      <p className="rounded-lg bg-osmos-bg px-3 py-2 text-sm">
        Caudal de diseño: <strong>{formatoNumero(Math.round(r.gpm * 10) / 10)} gpm</strong> para <strong>{formatoNumero(r.m3dia)} m³ al día</strong>
      </p>
    </div>
  );
}
