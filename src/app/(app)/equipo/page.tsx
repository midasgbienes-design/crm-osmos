"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos } from "@/lib/usar-datos";
import { explicarAgua } from "@/lib/agua";
import { etiqueta, formatoFecha, formatoNumero } from "@/lib/formato";
import { hoyISO } from "@/lib/contacto";
import { CAMPOS_LECTURA, LECTURAS_POR_TIPO, Tendencia, type Lectura } from "@/components/lecturas";
import { Aviso, Encabezado, Estado } from "@/components/ui";
import { Cargando, MensajesUrl } from "@/components/mensajes";
import { Ventana } from "@/components/ventana";

type F = Record<string, unknown> & { id: string };

function Salud({ n, condicion }: { n: number; condicion: string }) {
  const color = condicion === "critica" ? "#C53030" : condicion === "atencion" ? "#B7791F" : condicion === "sin_datos" ? "#8A94A8" : "#1D8A4A";
  const c = 2 * Math.PI * 42;
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" role="img" aria-label={condicion === "sin_datos" ? "Sin mediciones" : `Salud ${n} de 100`}>
      <circle cx={50} cy={50} r={42} fill="none" stroke="#E4E8F0" strokeWidth={9} />
      {condicion !== "sin_datos" ? <circle cx={50} cy={50} r={42} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" strokeDasharray={`${(c * n) / 100} ${c}`} transform="rotate(-90 50 50)" /> : null}
      <text x={50} y={58} textAnchor="middle" fontSize={26} fontWeight={700} fill="#00246A">{condicion === "sin_datos" ? "—" : n}</text>
    </svg>
  );
}

export default function HojaDeVida() {
  const id = useSearchParams().get("id") ?? "";
  const [qr, setQr] = useState<string | null>(null);
  const [verQr, setVerQr] = useState(false);
  const [medir, setMedir] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const { datos, error, recargar } = useDatos(async () => {
    const sb = supabase();
    const [e, s, l, k, os, par] = await Promise.all([
      sb.from("equipos_instalados").select("*, clientes(id,nombre)").eq("id", id).maybeSingle(),
      sb.from("v_salud_equipos").select("*").eq("equipo_id", id).maybeSingle(),
      sb.from("lecturas_equipo").select("*").eq("equipo_id", id).order("fecha").order("created_at"),
      sb.from("equipo_componentes").select("*").eq("equipo_id", id).order("proximo_reemplazo", { nullsFirst: false }),
      sb.from("ordenes_servicio").select("id,numero,fecha,tipo,trabajo_realizado,estado").eq("equipo_id", id).order("fecha", { ascending: false }).limit(20),
      sb.from("parametros").select("clave,valor").in("clave", ["rechazo_minimo_osmosis_pct", "caida_presion_maxima_psi", "dureza_maxima_suavizada"]),
    ]);
    if (e.error) throw new Error(explicarAgua(e.error.message));
    if (s.error) throw new Error(explicarAgua(s.error.message));
    if (!e.data) return null;
    return { e: e.data as F, s: s.data as Record<string, unknown> | null, l: (l.data ?? []) as unknown as Lectura[], k: (k.data ?? []) as F[], os: (os.data ?? []) as F[], par: Object.fromEntries((par.data ?? []).map((p) => [p.clave, Number(p.valor)])) as Record<string, number> };
  }, [id]);

  useEffect(() => {
    if (!verQr || qr) return;
    import("qrcode").then((q) => q.toDataURL(`${window.location.origin}/equipo/?id=${id}`, { width: 520, margin: 1, color: { dark: "#00246A" } })).then(setQr);
  }, [verQr, qr, id]);

  if (error) return <Aviso tono="bad">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { e, s, l, k, os, par } = datos;
  const cliente = e.clientes as { id: string; nombre: string };
  const tipo = String(e.tipo ?? "otro");
  const hallazgos = (s?.hallazgos ?? []) as string[];
  const serie = (c: keyof Lectura) => l.filter((x) => x[c] !== null).map((x) => ({ fecha: x.fecha, valor: Number(x[c]) }));
  const hoy = hoyISO();
  const volver = encodeURIComponent(`/equipo/?id=${id}`);
  const graficos = [
    tipo === "osmosis" ? <Tendencia key="r" titulo="Rechazo de sales" puntos={serie("rechazo_pct")} unidad="%" limite={par.rechazo_minimo_osmosis_pct ?? 90} peorSi="baja" /> : null,
    tipo === "osmosis" ? <Tendencia key="c" titulo="Caudal de producto" puntos={serie("caudal_producto")} unidad="gpm" color="#3366CC" desde={0} /> : null,
    tipo === "suavizador" ? <Tendencia key="d" titulo="Dureza a la salida" puntos={serie("dureza_salida")} unidad="mg/L" limite={par.dureza_maxima_suavizada ?? 17} peorSi="sube" desde={0} /> : null,
    <Tendencia key="p" titulo="Caída de presión en filtros" puntos={serie("caida_presion")} unidad="psi" limite={par.caida_presion_maxima_psi ?? 15} peorSi="sube" color="#9A5B13" desde={0} />,
    <Tendencia key="t" titulo="TDS a la salida" puntos={serie("tds_salida")} unidad="mg/L" color="#6B3FA0" desde={0} />,
  ].filter((g) => g && g.props.puntos.length);

  return (
    <>
      <Encabezado migas={[{ texto: "Agua y laboratorio", href: "/agua/salud/" }, { texto: String(e.serie) }]} titulo={String(e.descripcion)} descripcion={`Serie ${e.serie}${e.capacidad ? ` · ${e.capacidad}` : ""}${e.ubicacion ? ` · ${e.ubicacion}` : ""}`}>
        <button type="button" onClick={() => setVerQr(true)} className="btn-secondary">Etiqueta QR</button>
        <Link href={`/editar/?f=comercial/equipos&id=${id}&volver=${volver}`} className="btn-secondary">Editar</Link>
        <button type="button" onClick={() => setMedir(true)} className="btn-secondary">Anotar medición</button>
        <Link href={`/campo/visita/?cliente=${cliente.id}`} className="btn-primary">Atender ahora</Link>
      </Encabezado>
      <MensajesUrl error={aviso} />

      <section className="card flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
        <Salud n={Number(s?.salud ?? 0)} condicion={String(s?.condicion ?? "sin_datos")} />
        <div className="min-w-[240px] flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2"><Estado valor={s?.condicion ?? "sin_datos"} /><Estado valor={e.estado} /></div>
          {hallazgos.length ? <ul className="text-[15px] font-semibold text-[#8F1D1D]">{hallazgos.map((h) => <li key={h}>{h}</li>)}</ul> : <p className="text-[15px]">{l.length ? "Las últimas mediciones están dentro de lo esperado." : "Todavía no hay mediciones. Anótelas en la próxima visita para seguir su desempeño."}</p>}
          {Number(s?.vencidos ?? 0) ? <p className="text-sm text-[#7A5600]">{String(s?.vencidos)} componente(s) con el reemplazo vencido.</p> : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
          {[["Cliente", <Link key="c" href={`/cliente/?id=${cliente.id}`} className="font-semibold text-osmos-navy2 underline">{cliente.nombre}</Link>], ["Tipo", etiqueta(tipo)], ["Instalado", formatoFecha(e.fecha_instalacion)], ["Garantía", e.garantia_hasta ? `${String(e.garantia_hasta) < hoy ? "Venció" : "Hasta"} ${formatoFecha(e.garantia_hasta)}` : "—"]].map(([t, v]) => <div key={String(t)}><dt className="text-xs text-osmos-muted">{t}</dt><dd className="font-semibold">{v}</dd></div>)}
        </dl>
      </section>

      {graficos.length ? <section className="card grid gap-x-8 gap-y-5 p-5 md:grid-cols-2">{graficos}</section> : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-2 flex justify-between"><h2 className="text-base font-bold text-osmos-navy">Componentes</h2><Link href={`/editar/?f=comercial/componentes&equipo_id=${id}&volver=${volver}`} className="text-sm font-bold text-osmos-navy2 underline">Agregar</Link></div>
          {k.length === 0 ? <p className="text-sm text-osmos-muted">Registre membranas, lámparas, resinas y cartuchos para recibir avisos de reemplazo.</p> : k.map((x) => {
            const prox = x.proximo_reemplazo ? String(x.proximo_reemplazo) : null, ult = x.ultimo_reemplazo ? String(x.ultimo_reemplazo) : null;
            const total = prox && ult ? new Date(prox).getTime() - new Date(ult).getTime() : 0;
            const uso = total ? Math.min(100, Math.max(0, (100 * (Date.now() - new Date(ult!).getTime())) / total)) : 0;
            return (
              <div key={x.id} className="border-t border-osmos-soft py-2.5 text-sm">
                <div className="flex justify-between gap-3"><Link href={`/editar/?f=comercial/componentes&id=${x.id}&volver=${volver}`} className="font-semibold hover:underline">{String(x.descripcion)}{Number(x.cantidad) > 1 ? ` (${formatoNumero(x.cantidad)})` : ""}</Link><span className={prox && prox < hoy ? "font-bold text-[#A12020]" : "text-osmos-muted"}>{prox ? `${prox < hoy ? "Venció" : "Cambiar"} ${formatoFecha(prox)}` : "Sin fecha"}</span></div>
                {total ? <div className="mt-1.5 h-1.5 rounded-full bg-osmos-soft"><div className="h-full rounded-full" style={{ width: `${uso}%`, background: uso >= 100 ? "#C53030" : uso > 85 ? "#B7791F" : "#0093A5" }} /></div> : null}
              </div>
            );
          })}
        </section>
        <section className="card p-5">
          <h2 className="mb-2 text-base font-bold text-osmos-navy">Servicios realizados</h2>
          {os.length === 0 ? <p className="text-sm text-osmos-muted">Aún no hay órdenes de servicio de este equipo.</p> : os.map((x) => (
            <Link key={x.id} href={`/orden/?id=${x.id}`} className="grid grid-cols-[84px_1fr] gap-3 border-t border-osmos-soft py-2.5 text-sm hover:bg-osmos-bg"><span className="text-osmos-muted">{formatoFecha(x.fecha)}</span><span><strong>{etiqueta(x.tipo)}</strong> {String(x.numero)}<span className="block text-osmos-muted">{String(x.trabajo_realizado ?? "")}</span></span></Link>
          ))}
        </section>
      </div>

      <Ventana abierta={verQr} titulo="Etiqueta para el equipo" cerrar={() => setVerQr(false)}>
        <p className="mb-3 text-sm text-osmos-muted">Imprímala y péguela en el equipo. El técnico la escanea y abre esta hoja de vida. Solo funciona con usuario de Osmos.</p>
        <div className="mx-auto flex max-w-[300px] flex-col items-center gap-1 rounded-xl border-2 border-osmos-navy p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/osmos-wordmark.png" alt="Osmos" className="h-7 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} alt={`Código QR del equipo ${e.serie}`} className="w-48" /> : <span className="flex h-48 items-center text-sm">Generando…</span>}
          <strong className="text-lg text-osmos-navy">{String(e.serie)}</strong><span className="text-xs">{String(e.descripcion)}</span>
        </div>
        <button type="button" disabled={!qr} className="btn-primary mx-auto mt-4" onClick={async () => {
          const { jsPDF } = await import("jspdf");
          const d = new jsPDF({ unit: "mm", format: [60, 80] });
          d.addImage(qr!, "PNG", 6, 5, 48, 48);
          d.setTextColor("#00246A").setFont("helvetica", "bold").setFontSize(13).text(String(e.serie), 30, 60, { align: "center" });
          d.setFont("helvetica", "normal").setFontSize(8).text(String(e.descripcion).replace("³", "3"), 30, 66, { align: "center", maxWidth: 52 });
          d.setFontSize(7).text("Osmos Tecnología del Agua", 30, 75, { align: "center" });
          d.save(`Etiqueta ${e.serie}.pdf`);
        }}>Descargar etiqueta (PDF)</button>
      </Ventana>

      <Ventana abierta={medir} titulo="Anotar medición" cerrar={() => setMedir(false)}>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          const fila = Object.fromEntries([...f.entries()].filter(([, v]) => v !== "").map(([c, v]) => [c, c === "fecha" ? v : Number(v)]));
          if (Object.keys(fila).length < 2) return;
          const { error } = await supabase().from("lecturas_equipo").insert({ ...fila, equipo_id: id });
          setAviso(error ? error.message : null);
          setMedir(false);
          recargar();
        }}>
          <div className="sm:col-span-2"><label className="label" htmlFor="l-fecha">Fecha</label><input id="l-fecha" name="fecha" type="date" defaultValue={hoy} max={hoy} className="input" /></div>
          {(LECTURAS_POR_TIPO[tipo] ?? LECTURAS_POR_TIPO.otro).map((c) => <div key={c}><label className="label" htmlFor={`l-${c}`}>{CAMPOS_LECTURA[c][0]}{CAMPOS_LECTURA[c][1] ? ` (${CAMPOS_LECTURA[c][1]})` : ""}</label><input id={`l-${c}`} name={c} type="number" step="any" min={0} inputMode="decimal" className="input" /></div>)}
          <button type="submit" className="btn-primary justify-self-start">Guardar medición</button>
        </form>
      </Ventana>
    </>
  );
}
