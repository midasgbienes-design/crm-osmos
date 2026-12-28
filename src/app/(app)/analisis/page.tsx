"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos } from "@/lib/usar-datos";
import { enlaceWhatsapp } from "@/lib/contacto";
import { cargarAnalisis, explicarAgua, firmarServicio, resumen, veredicto } from "@/lib/agua";
import { recomendar, type Demanda } from "@/lib/tratamiento";
import { etiqueta, formatoFecha } from "@/lib/formato";
import { LeyendaMedidor, limiteTexto, Medidor, PanelDemanda, Tren } from "@/components/agua";
import { Aviso, Encabezado, Estado } from "@/components/ui";
import { Cargando, MensajesUrl } from "@/components/mensajes";
import { esGerencia, useSesion } from "@/components/sesion";

export default function DetalleAnalisis() {
  const id = useSearchParams().get("id") ?? "";
  const { perfil } = useSesion();
  const vende = esGerencia(perfil?.rol) || perfil?.rol === "ventas";
  const edita = vende || perfil?.rol === "tecnico";
  const [demanda, setDemanda] = useState<Demanda | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(true);

  const { datos, error, cargando } = useDatos(async () => {
    const [d, cot] = await Promise.all([cargarAnalisis(id), supabase().from("cotizaciones").select("id,numero,estado").eq("analisis_id", id)]);
    if (!d) return null;
    const url = d.analisis.archivo_url ? (await firmarServicio([d.analisis.archivo_url]))[d.analisis.archivo_url] : null;
    return { ...d, url, cotizaciones: (cot.data ?? []) as { id: string; numero: string; estado: string }[] };
  }, [id]);

  const s = useMemo(() => (datos ? resumen(datos.analisis) : null), [datos]);
  useEffect(() => { if (s) setDemanda(s.demanda); }, [s]);
  const r = useMemo(() => (s && demanda && datos ? recomendar(s.valores, datos.analisis.uso, demanda) : null), [s, demanda, datos]);

  // El tamaño del sistema se guarda solo, un segundo después del último cambio.
  useEffect(() => {
    if (guardado || !demanda) return;
    const t = setTimeout(async () => {
      const { error } = await supabase().rpc("guardar_diseno_analisis", { p_id: id, p_diseno: { demanda } });
      setAviso(error ? explicarAgua(error.message) : null);
      if (!error) setGuardado(true);
    }, 1000);
    return () => clearTimeout(t);
  }, [demanda, guardado, id]);

  if (error) return <Aviso tono="bad">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  if (!datos || !s || !r || !demanda) return datos ? <Cargando /> : <Aviso tono="warn">Análisis no encontrado o sin permiso para verlo.</Aviso>;

  const a = datos.analisis;
  const v = veredicto(a);
  const normas = new Map(datos.parametros.map((p) => [p.clave, p]));
  const tel = a.clientes?.telefono ?? a.prospectos?.telefono;
  const wa = enlaceWhatsapp(tel, `Saludos, ${s.nombre}. Ya tenemos los resultados de su agua (${a.codigo}, ${formatoFecha(a.fecha)}). ${v.texto} Le comparto el informe.`);

  return (
    <>
      <Encabezado
        migas={[{ texto: "Agua y laboratorio", href: "/agua/analisis/" }, { texto: a.codigo }]}
        titulo={`Análisis ${a.codigo}`}
        descripcion={`${s.lugar} · ${formatoFecha(a.fecha)} · ${etiqueta(a.tipo)}${a.laboratorio ? ` · ${a.laboratorio}` : ""}`}
      >
        <Link href={`/imprimir/?doc=analisis&id=${id}`} className="btn-secondary">Informe para el cliente</Link>
        {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-secondary">WhatsApp</a> : null}
        {edita ? <Link href={`/analisis/nuevo/?id=${id}`} className="btn-secondary">Editar</Link> : null}
        {vende ? <Link href={`/cotizacion/nueva/?analisis=${id}`} className="btn-primary">Crear cotización</Link> : null}
      </Encabezado>
      <MensajesUrl error={aviso} />

      <section className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-xl px-5 py-4 text-white ${v.tono === "bad" ? "bg-[#8F1D1D]" : v.tono === "warn" ? "bg-osmos-navy" : "bg-osmos-tealdark"}`}>
        <div className="min-w-0">
          {a.cliente_id ? <Link href={`/cliente/?id=${a.cliente_id}`} className="text-sm text-white/80 underline">{s.nombre}</Link> : <span className="text-sm text-white/80">{s.nombre} (prospecto)</span>}
          <p className="text-lg font-semibold leading-snug">{v.texto}</p>
        </div>
        <span className="text-sm text-white/80">{etiqueta(a.uso)} · {a.analisis_parametros.length} parámetros medidos</span>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="card min-w-0 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-osmos-navy">Resultados contra la norma</h2>
            <LeyendaMedidor tratada={s.conTratada} />
          </div>
          <ul>
            {a.analisis_parametros.map((p) => {
              const n = p.clave ? normas.get(p.clave) : undefined;
              const fuera = p.cumple === false || (p.cumple === null && p.cumple_crudo === false);
              return (
                <li key={p.parametro} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-osmos-soft py-2.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(150px,1fr)_150px]">
                  <div>
                    <span className="text-sm font-semibold">{p.parametro}</span>
                    {n ? <span className="block text-xs text-osmos-muted">{limiteTexto(n)}</span> : null}
                  </div>
                  <div className="order-3 col-span-2 sm:order-none sm:col-span-1">{n ? <Medidor p={n} crudo={p.valor_crudo} tratado={p.valor_tratado} /> : null}</div>
                  <div className="text-right text-sm tabular-nums">
                    <span className={p.cumple_crudo === false ? "font-bold text-[#A12020]" : "font-semibold"}>{p.valor_crudo ?? "—"}</span>
                    {s.conTratada ? <> <span className="text-osmos-muted">→</span> <span className={p.cumple === false ? "font-bold text-[#A12020]" : "font-bold text-osmos-tealdark"}>{p.valor_tratado ?? "—"}</span></> : null}
                    <span className="text-xs text-osmos-muted"> {p.unidad}</span>
                  </div>
                  {fuera && n?.efecto ? <p className="order-4 col-span-full text-[13px] text-[#8A2B2B]">{n.efecto}</p> : null}
                </li>
              );
            })}
          </ul>
          {a.notas ? <p className="mt-3 border-t border-osmos-soft pt-3 text-sm"><strong>Observaciones:</strong> {a.notas}</p> : null}
          {datos.url ? <a href={datos.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-bold text-osmos-navy2 underline">Ver informe original del laboratorio</a> : null}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="card flex flex-col gap-4 p-5">
            <h2 className="text-base font-bold text-osmos-navy">Sistema recomendado</h2>
            <Tren r={r} />
            {r.consumos.length ? (
              <dl className="grid gap-1 border-t border-osmos-soft pt-3 text-sm">
                <dt className="mb-1 font-semibold text-osmos-navy">Consumo estimado, para calcular la iguala</dt>
                {r.consumos.map((c) => <dd key={c.nombre} className="flex justify-between gap-3"><span>{c.nombre}</span><strong className="tabular-nums">{c.cantidad}</strong></dd>)}
              </dl>
            ) : null}
            {r.notas.length ? <ul className="flex list-disc flex-col gap-1.5 rounded-lg bg-[#FFF9E6] py-3 pl-8 pr-4 text-[13px] text-[#5E4300]">{r.notas.map((n) => <li key={n}>{n}</li>)}</ul> : null}
            <p className="text-xs text-osmos-muted">Prediseño para cotizar. Un técnico debe confirmarlo con el caudal real y la ficha del fabricante.</p>
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between"><h2 className="text-base font-bold text-osmos-navy">Cuánta agua necesita</h2>{!guardado ? <span className="text-xs text-osmos-muted">Guardando…</span> : null}</div>
            <PanelDemanda d={demanda} r={r} onCambio={(d) => { setDemanda(d); if (edita) setGuardado(false); }} />
          </section>
          {datos.cotizaciones.length ? (
            <section className="card flex flex-col gap-2 p-5">
              <h2 className="text-base font-bold text-osmos-navy">Cotizaciones de este análisis</h2>
              {datos.cotizaciones.map((c) => <div key={c.id} className="flex justify-between text-sm"><Link href={`/cotizacion/?id=${c.id}`} className="font-semibold text-osmos-navy2 underline">{c.numero}</Link><Estado valor={c.estado} /></div>)}
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
