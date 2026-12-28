"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos, o } from "@/lib/usar-datos";
import { compacto } from "@/components/graficos";
import { formatoDinero, formatoFecha } from "@/lib/formato";
import { hoyISO } from "@/lib/contacto";
import { Aviso, Encabezado } from "@/components/ui";
import { Cargando, MensajesUrl } from "@/components/mensajes";
import { Ventana } from "@/components/ventana";

type Op = {
  id: string; codigo: string; titulo: string; etapa: string; valor_estimado: number | null; probabilidad: number | null; fecha_cierre_estimada: string | null; proxima_accion: string | null;
  updated_at: string; cliente_id: string | null; prospecto_id: string | null; clientes: { nombre: string } | null; prospectos: { nombre: string; empresa: string | null } | null; vendedores: { id: string; nombre: string } | null;
};
const ETAPAS: [string, string, number][] = [
  ["prospecto", "Prospecto", 10], ["visita_tecnica", "Visita técnica", 25], ["analisis_agua", "Análisis de agua", 40], ["cotizacion_enviada", "Cotización enviada", 60], ["negociacion", "Negociación", 80],
];
const MOTIVOS: [string, string][] = [["precio", "Precio"], ["competidor", "Se fue con un competidor"], ["tiempo", "Tiempo de entrega"], ["sin_presupuesto", "Sin presupuesto"], ["sin_respuesta", "No respondió"], ["otro", "Otro"]];

export default function Pipeline() {
  const [vendedor, setVendedor] = useState("");
  const [encima, setEncima] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tono: "ok" | "bad"; texto: string } | null>(null);
  const [perdida, setPerdida] = useState<Op | null>(null);
  const { datos, error, recargar } = useDatos(async () => {
    const sb = supabase();
    const inicioMes = `${hoyISO().slice(0, 7)}-01`;
    const [a, c] = await Promise.all([
      sb.from("oportunidades").select("id,codigo,titulo,etapa,valor_estimado,probabilidad,fecha_cierre_estimada,proxima_accion,updated_at,cliente_id,prospecto_id,clientes(nombre),prospectos(nombre,empresa),vendedores(id,nombre)").not("etapa", "in", "(ganada,perdida)").order("valor_estimado", { ascending: false }).limit(500),
      sb.from("oportunidades").select("etapa,valor_estimado").in("etapa", ["ganada", "perdida"]).gte("updated_at", inicioMes),
    ]);
    return { ops: o(a) as unknown as Op[], cerradas: (c.data ?? []) as { etapa: string; valor_estimado: number }[] };
  }, []);

  const cambiar = async (op: Op, etapa: string, extra: Record<string, unknown> = {}) => {
    if (op.etapa === etapa) return;
    if (etapa === "perdida" && !extra.motivo_perdida) return setPerdida(op);
    const prob = etapa === "ganada" ? 100 : etapa === "perdida" ? 0 : ETAPAS.find((e) => e[0] === etapa)?.[2];
    const { error } = await supabase().from("oportunidades").update({ etapa, probabilidad: prob, ...extra }).eq("id", op.id);
    setAviso(error ? { tono: "bad", texto: error.message } : { tono: "ok", texto: etapa === "ganada" ? `¡${op.titulo} ganada! Cree la cotización o la iguala desde la ficha del cliente.` : etapa === "perdida" ? "Oportunidad cerrada como perdida." : `${op.titulo} pasó a ${ETAPAS.find((e) => e[0] === etapa)?.[1].toLowerCase()}.` });
    setPerdida(null);
    recargar();
  };

  if (error) return <Aviso tono="bad">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const vendedores = [...new Map(datos.ops.filter((x) => x.vendedores).map((x) => [x.vendedores!.id, x.vendedores!.nombre])).entries()];
  const ops = datos.ops.filter((x) => !vendedor || x.vendedores?.id === vendedor);
  const suma = (l: { valor_estimado: number | null }[]) => l.reduce((t, x) => t + Number(x.valor_estimado ?? 0), 0);
  const probable = ops.reduce((t, x) => t + (Number(x.valor_estimado ?? 0) * Number(x.probabilidad ?? 0)) / 100, 0);
  const ganadas = datos.cerradas.filter((x) => x.etapa === "ganada");
  const cierre = datos.cerradas.length ? Math.round((100 * ganadas.length) / datos.cerradas.length) : null;
  const hoy = hoyISO();
  const nombre = (x: Op) => x.clientes?.nombre ?? x.prospectos?.empresa ?? x.prospectos?.nombre ?? "—";

  const soltar = (etapa: string) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setEncima(etapa); },
    onDragLeave: () => setEncima((x) => (x === etapa ? null : x)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setEncima(null); const op = datos.ops.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (op) cambiar(op, etapa); },
  });

  return (
    <>
      <Encabezado migas={[{ texto: "Comercial", href: "/comercial/" }, { texto: "Embudo" }]} titulo="Embudo de ventas" descripcion="Arrastre cada oportunidad a su etapa, o cámbiela desde la tarjeta.">
        <Link href="/comercial/oportunidades/" className="btn-secondary">Ver como lista</Link>
        <Link href="/editar/?f=comercial/oportunidades&volver=/pipeline/" className="btn-primary">Nueva oportunidad</Link>
      </Encabezado>
      {aviso ? <Aviso tono={aviso.tono}>{aviso.texto}</Aviso> : <MensajesUrl />}

      <section className="flex flex-wrap items-center gap-x-10 gap-y-4 rounded-xl bg-osmos-navy px-5 py-4 text-white">
        {[["En juego", formatoDinero(suma(ops))], ["Valor probable", formatoDinero(probable)], ["Ganado este mes", formatoDinero(suma(ganadas))], ["Tasa de cierre del mes", cierre === null ? "—" : `${cierre}%`]].map(([k, v]) => (
          <div key={k}><span className="block text-xs text-[#C9D3E8]">{k}</span><strong className="text-xl tabular-nums">{v}</strong></div>
        ))}
        <label className="ml-auto text-xs text-[#C9D3E8]">Vendedor
          <select value={vendedor} onChange={(e) => setVendedor(e.target.value)} className="input mt-0.5 block w-[190px] text-osmos-ink"><option value="">Todos</option>{vendedores.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
        </label>
      </section>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:-mx-6 md:px-6">
        {ETAPAS.map(([clave, titulo]) => {
          const lista = ops.filter((x) => x.etapa === clave);
          return (
            <section key={clave} {...soltar(clave)} className={`flex w-[82vw] max-w-[300px] shrink-0 snap-start flex-col gap-2 rounded-xl p-2.5 md:w-auto md:min-w-[220px] md:max-w-none md:flex-1 ${encima === clave ? "bg-osmos-hover ring-2 ring-osmos-teal" : "bg-[#EAEEF5]"}`}>
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-sm font-bold text-osmos-navy">{titulo} <span className="font-medium text-osmos-muted">{lista.length}</span></h2>
                <span className="text-xs font-semibold tabular-nums text-osmos-muted">{lista.length ? `RD$ ${compacto(suma(lista))}` : ""}</span>
              </div>
              {lista.map((x) => {
                const dias = Math.floor((Date.now() - new Date(x.updated_at).getTime()) / 86400000);
                const tarde = x.fecha_cierre_estimada && x.fecha_cierre_estimada < hoy;
                return (
                  <article key={x.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", x.id)} className="flex cursor-grab flex-col gap-1.5 rounded-lg bg-white p-3 shadow-tarjeta ring-1 ring-osmos-line active:cursor-grabbing">
                    <Link href={`/editar/?f=comercial/oportunidades&id=${x.id}&volver=/pipeline/`} className="text-sm font-semibold leading-[18px] hover:underline">{x.titulo}</Link>
                    {x.cliente_id ? <Link href={`/cliente/?id=${x.cliente_id}`} className="text-xs text-osmos-navy2 underline">{nombre(x)}</Link> : <span className="text-xs text-osmos-muted">{nombre(x)}</span>}
                    <strong className="tabular-nums text-osmos-navy">{formatoDinero(x.valor_estimado)}</strong>
                    {x.proxima_accion ? <p className="rounded bg-osmos-bg px-2 py-1 text-xs">{x.proxima_accion}</p> : <p className="text-xs font-semibold text-[#7A5600]">Sin próxima acción</p>}
                    <p className="text-xs text-osmos-muted">
                      {x.fecha_cierre_estimada ? <span className={tarde ? "font-semibold text-[#A12020]" : ""}>Cierre {formatoFecha(x.fecha_cierre_estimada)}</span> : "Sin fecha de cierre"}
                      {dias >= 14 ? <span className="font-semibold text-[#7A5600]"> · {dias} días sin mover</span> : null}
                    </p>
                    <div className="flex gap-1.5">
                      <select aria-label={`Etapa de ${x.titulo}`} value={x.etapa} onChange={(e) => cambiar(x, e.target.value)} className="input h-9 min-w-0 flex-1 px-2 text-xs">
                        {ETAPAS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}<option value="ganada">Ganada</option><option value="perdida">Perdida</option>
                      </select>
                      {clave === "analisis_agua" ? <Link href={`/analisis/nuevo/?${x.cliente_id ? `cliente=${x.cliente_id}` : `prospecto=${x.prospecto_id}`}`} className="btn-secondary h-9 !px-2 text-xs">Analizar</Link> : null}
                      {["visita_tecnica", "cotizacion_enviada", "negociacion"].includes(clave) ? <Link href={`/cotizacion/nueva/?${x.cliente_id ? `cliente=${x.cliente_id}` : `prospecto=${x.prospecto_id}`}`} className="btn-secondary h-9 !px-2 text-xs">Cotizar</Link> : null}
                    </div>
                  </article>
                );
              })}
              {!lista.length ? <p className="px-1 py-6 text-center text-xs text-osmos-muted">Nada en esta etapa</p> : null}
            </section>
          );
        })}
      </div>
      <div className="hidden grid-cols-2 gap-3 md:grid">
        {([["ganada", "Soltar aquí si se ganó", "border-[#7FBF9A] text-[#1D6B3A]"], ["perdida", "Soltar aquí si se perdió", "border-[#E2A5A5] text-[#A12020]"]] as const).map(([k, t, c]) => (
          <div key={k} {...soltar(k)} className={`flex h-14 items-center justify-center rounded-xl border-2 border-dashed text-sm font-semibold ${c} ${encima === k ? "bg-white" : ""}`}>{t}</div>
        ))}
      </div>

      <Ventana abierta={Boolean(perdida)} titulo="¿Por qué se perdió?" cerrar={() => setPerdida(null)}>
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (perdida) cambiar(perdida, "perdida", { motivo_perdida: f.get("motivo"), competidor: String(f.get("competidor") ?? "") || null }); }}>
          <p className="text-sm text-osmos-muted">{perdida?.titulo}. Este dato alimenta los tableros de gerencia.</p>
          <div><label className="label" htmlFor="motivo">Motivo *</label><select id="motivo" name="motivo" required defaultValue="" className="input"><option value="" disabled>Seleccione…</option>{MOTIVOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          <div><label className="label" htmlFor="competidor">Competidor</label><input id="competidor" name="competidor" className="input" /></div>
          <button type="submit" className="btn-primary self-start">Cerrar como perdida</button>
        </form>
      </Ventana>
    </>
  );
}
