"use client";

import { useState } from "react";
import { formatoFecha, formatoNumero } from "@/lib/formato";
import { TD, TH } from "./hoja-documento";

export type Lectura = {
  id: string; equipo_id: string; orden_servicio_id: string | null; fecha: string; tds_entrada: number | null; tds_salida: number | null; presion_entrada: number | null; presion_salida: number | null;
  presion_membrana: number | null; caudal_producto: number | null; caudal_rechazo: number | null; ph: number | null; cloro: number | null; dureza_salida: number | null;
  rechazo_pct: number | null; recuperacion_pct: number | null; caida_presion: number | null; equipos_instalados?: { serie: string; descripcion: string; tipo: string } | null;
};
export type CampoLectura = "tds_entrada" | "tds_salida" | "presion_entrada" | "presion_salida" | "presion_membrana" | "caudal_producto" | "caudal_rechazo" | "ph" | "cloro" | "dureza_salida";

export const CAMPOS_LECTURA: Record<CampoLectura, [string, string]> = {
  tds_entrada: ["TDS a la entrada", "mg/L"], tds_salida: ["TDS a la salida", "mg/L"],
  presion_entrada: ["Presión de entrada", "psi"], presion_salida: ["Presión tras los filtros", "psi"], presion_membrana: ["Presión en membrana", "psi"],
  caudal_producto: ["Caudal de producto", "gpm"], caudal_rechazo: ["Caudal de rechazo", "gpm"],
  ph: ["pH", ""], cloro: ["Cloro libre", "mg/L"], dureza_salida: ["Dureza a la salida", "mg/L"],
};

// Qué se mide en cada tipo de equipo.
export const LECTURAS_POR_TIPO: Record<string, CampoLectura[]> = {
  osmosis: ["tds_entrada", "tds_salida", "presion_entrada", "presion_salida", "presion_membrana", "caudal_producto", "caudal_rechazo"],
  suavizador: ["dureza_salida", "presion_entrada", "presion_salida"],
  filtro: ["presion_entrada", "presion_salida", "cloro"],
  uv: ["caudal_producto"],
  clorador: ["cloro", "ph"],
  bomba: ["presion_salida", "caudal_producto"],
  otro: ["tds_salida", "ph", "cloro", "presion_entrada", "presion_salida"],
};

// Tabla de mediciones para la orden de servicio impresa.
export function Mediciones({ lecturas }: { lecturas: Lectura[] }) {
  if (!lecturas.length) return null;
  return (
    <section className="mt-5 break-inside-avoid">
      <h4 className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-osmos-navy">Mediciones</h4>
      <table className="w-full border-collapse text-[12px]">
        <thead><tr>{["Equipo", "Valores medidos", "Rendimiento"].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
        <tbody>
          {lecturas.map((l) => (
            <tr key={l.id}>
              <td className={TD}><strong>{l.equipos_instalados?.descripcion ?? "Equipo"}</strong><br /><span className="text-osmos-muted">{l.equipos_instalados?.serie}</span></td>
              <td className={TD}>{(Object.keys(CAMPOS_LECTURA) as CampoLectura[]).filter((c) => l[c] !== null).map((c) => `${CAMPOS_LECTURA[c][0]}: ${formatoNumero(l[c])} ${CAMPOS_LECTURA[c][1]}`.trim()).join(" · ") || "—"}</td>
              <td className={TD}>{[l.rechazo_pct !== null && l.equipos_instalados?.tipo === "osmosis" ? `Rechazo de sales ${l.rechazo_pct}%` : "", l.recuperacion_pct !== null ? `Recuperación ${l.recuperacion_pct}%` : "", l.caida_presion !== null ? `Caída ${l.caida_presion} psi` : ""].filter(Boolean).join(" · ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// Evolución de una medición con su límite. Muestra el dato al pasar el cursor o tocar.
export function Tendencia({ titulo, puntos, unidad, limite, peorSi, color = "#0093A5", desde }: { titulo: string; puntos: { fecha: string; valor: number }[]; unidad: string; limite?: number; peorSi?: "sube" | "baja"; color?: string; desde?: number }) {
  const [i, setI] = useState<number | null>(null);
  if (!puntos.length) return null;
  const W = 520, H = 170, m = { t: 12, r: 14, b: 26, l: 40 };
  const vals = [...puntos.map((p) => p.valor), ...(limite !== undefined ? [limite] : [])];
  let min = desde ?? Math.min(...vals), max = Math.max(...vals);
  const aire = (max - min || Math.abs(max) * 0.1 || 1) * 0.15;
  min = desde ?? min - aire;
  max += aire;
  const t = puntos.map((p) => new Date(p.fecha).getTime());
  const x = (k: number) => (puntos.length === 1 ? m.l + (W - m.l - m.r) / 2 : m.l + ((t[k] - t[0]) / (t[t.length - 1] - t[0] || 1)) * (W - m.l - m.r));
  const y = (v: number) => m.t + (1 - (v - min) / (max - min || 1)) * (H - m.t - m.b);
  const ult = puntos[puntos.length - 1].valor;
  const mal = limite !== undefined && (peorSi === "sube" ? ult >= limite : ult < limite);
  const ver = i ?? puntos.length - 1;
  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{titulo}</span>
        <span className={`text-sm font-bold tabular-nums ${mal ? "text-[#A12020]" : "text-osmos-navy"}`}>{formatoNumero(puntos[ver].valor)} {unidad} <span className="font-normal text-osmos-muted">{formatoFecha(puntos[ver].fecha)}</span></span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${titulo}: ${puntos.map((p) => `${formatoFecha(p.fecha)} ${p.valor} ${unidad}`).join(", ")}`} onMouseLeave={() => setI(null)}>
        {[min, (min + max) / 2, max].map((v) => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="#E4E8F0" /><text x={m.l - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="#4A5A7E">{formatoNumero(Math.round(v * 10) / 10)}</text></g>)}
        {limite !== undefined ? <g><line x1={m.l} x2={W - m.r} y1={y(limite)} y2={y(limite)} stroke="#C53030" strokeDasharray="5 4" /><text x={m.l + 4} y={y(limite) - 5} fontSize={12} fill="#A12020">{peorSi === "sube" ? "máximo" : "mínimo"} {formatoNumero(limite)}</text></g> : null}
        <polyline points={puntos.map((p, k) => `${x(k)},${y(p.valor)}`).join(" ")} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {puntos.map((p, k) => (
          <g key={k} onMouseEnter={() => setI(k)} onClick={() => setI(k)}>
            <circle cx={x(k)} cy={y(p.valor)} r={14} fill="transparent" />
            <circle cx={x(k)} cy={y(p.valor)} r={ver === k ? 5.5 : 3.5} fill={ver === k ? color : "#fff"} stroke={color} strokeWidth={2} />
          </g>
        ))}
        <text x={m.l} y={H - 6} fontSize={12} fill="#4A5A7E">{formatoFecha(puntos[0].fecha)}</text>
        {puntos.length > 1 ? <text x={W - m.r} y={H - 6} textAnchor="end" fontSize={12} fill="#4A5A7E">{formatoFecha(puntos[puntos.length - 1].fecha)}</text> : null}
      </svg>
    </figure>
  );
}
