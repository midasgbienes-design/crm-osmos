"use client";

import Link from "next/link";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos } from "@/lib/usar-datos";
import { modulosDe, rutaSeccion } from "@/lib/modulos";
import { formatoDinero, formatoFecha, formatoNumero } from "@/lib/formato";
import { fechaLarga, hoyISO, sumarDias } from "@/lib/contacto";
import { cargarAvisos } from "@/lib/avisos";
import { Rombo } from "@/components/marca/rombo";
import { Icono } from "@/components/iconos";
import { Estado } from "@/components/ui";
import { esGerencia, useSesion } from "@/components/sesion";

const suma = (f: Record<string, unknown>[] | null, c: string) => (f ?? []).reduce((t, x) => t + Number(x[c] ?? 0), 0);

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;

export default function Inicio() {
  const { perfil, usuario } = useSesion();
  const rol = perfil?.rol ?? "consulta";
  const g = esGerencia(rol);
  const ventas = g || rol === "ventas";
  const servicio = ventas || rol === "tecnico";
  const dinero = g || ["cobros", "contabilidad", "ventas"].includes(rol);
  const hoy = hoyISO();

  const { datos } = useDatos(async () => {
    const sb = supabase();
    const nada = Promise.resolve({ data: null, error: null });
    const [cxc, rec, igualas, ops, equipos, visitas, cot] = await Promise.all([
      dinero ? sb.from("facturas").select("saldo,vence").gt("saldo", 0).not("estado", "in", "(anulada,borrador)") : nada,
      dinero ? sb.from("recibos").select("monto").gte("fecha", `${hoy.slice(0, 7)}-01`).neq("estado", "anulado") : nada,
      dinero ? sb.from("igualas").select("cuota_mensual,fecha_fin").in("estado", ["vigente", "por_renovar"]) : nada,
      ventas ? sb.from("oportunidades").select("valor_estimado,probabilidad").not("etapa", "in", "(ganada,perdida)") : nada,
      servicio ? sb.from("v_salud_equipos").select("equipo_id,equipo,serie,cliente,condicion,hallazgos,salud").order("salud") : nada,
      servicio ? sb.from("visitas").select("id,fecha_programada,servicio,estado,clientes(nombre,ciudad)").gte("fecha_programada", hoy).lte("fecha_programada", sumarDias(hoy, 3)).in("estado", ["programada", "completada"]).order("fecha_programada").limit(8) : nada,
      ventas ? sb.from("cotizaciones").select("id,numero,total,fecha,estado,clientes(nombre),prospectos(nombre,empresa)").in("estado", ["enviada", "por_aprobar", "aprobada"]).order("fecha").limit(5) : nada,
    ]);
    type R = Record<string, unknown>;
    return { cxc: cxc.data as R[] | null, rec: rec.data as R[] | null, igualas: igualas.data as R[] | null, ops: ops.data as R[] | null, equipos: equipos.data as R[] | null, visitas: visitas.data as R[] | null, cot: cot.data as R[] | null };
  }, [rol]);
  const { datos: avisos } = useDatos(() => cargarAvisos().catch(() => []), []);
  const importantes = (avisos ?? []).filter((a) => a.prioridad <= 2);
  const urgentes = importantes.filter((a) => a.prioridad === 1).length;

  const h = new Date().getHours();
  const saludo = `${h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"}, ${(perfil?.nombre ?? usuario.email ?? "").split(/[\s@]/)[0]}`;
  const vencido = (datos?.cxc ?? []).filter((f) => String(f.vence) < hoy);
  const cond = (c: string) => (datos?.equipos ?? []).filter((e) => e.condicion === c).length;
  const equipos = datos?.equipos?.length ?? 0;

  const cifras: [string, string, string, string][] = [];
  if (datos?.igualas) cifras.push(["Igualas al mes", formatoDinero(suma(datos.igualas, "cuota_mensual")), n(datos.igualas.length, "contrato activo", "contratos activos"), "/igualas/contratos/"]);
  if (datos?.rec) cifras.push(["Cobrado este mes", formatoDinero(suma(datos.rec, "monto")), n(datos.rec.length, "recibo", "recibos"), "/cobros/recibos/"]);
  if (datos?.cxc) cifras.push(["Por cobrar", formatoDinero(suma(datos.cxc, "saldo")), vencido.length ? `${formatoDinero(suma(vencido, "saldo"))} vencido` : "Nada vencido", "/cobros/antiguedad/"]);
  if (datos?.ops) cifras.push(["Ventas en juego", formatoDinero(suma(datos.ops, "valor_estimado")), n(datos.ops.length, "oportunidad", "oportunidades"), "/pipeline/"]);

  return (
    <>
      <section className="relative overflow-hidden rounded-2xl bg-osmos-navy text-white">
        <Rombo size={360} color="#fff" className="pointer-events-none absolute -right-16 -top-28 opacity-[0.06]" />
        <div className="relative px-5 pb-5 pt-6 md:px-7">
          <p className="text-sm text-[#C9D3E8]">{fechaLarga(hoy)}</p>
          <h1 className="mt-0.5 text-2xl font-bold md:text-[28px]">{saludo}</h1>
          <p className="mt-1 text-[#C9D3E8]">{avisos === null ? "Revisando pendientes…" : importantes.length ? <Link href="/avisos/" className="underline decoration-white/40 underline-offset-4 hover:decoration-white">{importantes.length} asuntos requieren atención{urgentes ? `, ${urgentes} urgente${urgentes > 1 ? "s" : ""}` : ""}</Link> : "No hay asuntos urgentes."}</p>
        </div>
        {cifras.length ? (
          <div className="relative grid grid-cols-2 border-t border-white/15 xl:grid-cols-4">
            {cifras.map(([k, v, x, href], i) => (
              <Link key={k} href={href} className={`min-w-0 px-5 py-4 hover:bg-white/[0.06] md:px-7 ${i % 2 ? "border-l border-white/15" : i ? "xl:border-l xl:border-white/15" : ""} ${i > 1 ? "border-t border-white/15 xl:border-t-0" : ""}`}>
                <span className="block text-sm text-[#C9D3E8]">{k}</span>
                <strong className="block whitespace-nowrap text-[17px] tabular-nums md:text-2xl">{v}</strong>
                <span className={`block text-xs ${x.endsWith("vencido") ? "font-semibold text-osmos-yellow" : "text-[#C9D3E8]"}`}>{x}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="card min-w-0">
          <div className="flex items-center justify-between px-5 pb-2 pt-4"><h2 className="text-base font-bold text-osmos-navy">Qué atender primero</h2><Link href="/avisos/" className="text-sm font-bold text-osmos-navy2 underline">Ver todo</Link></div>
          {avisos && !importantes.length ? <p className="px-5 pb-5 text-sm text-osmos-muted">Todo al día.</p> : null}
          <ul>
            {importantes.slice(0, 7).map((a) => (
              <li key={`${a.categoria}-${a.registro_id}-${a.titulo}`} className="border-t border-osmos-soft">
                <Link href={a.enlace ?? "/avisos/"} className="grid grid-cols-[4px_1fr_auto] items-center gap-3 px-5 py-2.5 hover:bg-osmos-bg">
                  <span className={`h-9 rounded-full ${a.prioridad === 1 ? "bg-[#C53030]" : "bg-[#D9A514]"}`} aria-label={a.prioridad === 1 ? "Urgente" : "Importante"} />
                  <span className="min-w-0"><strong className="block truncate text-sm">{a.titulo}</strong><span className="block truncate text-[13px] text-osmos-muted">{a.detalle}</span></span>
                  <span className="text-right text-xs text-osmos-muted">{a.monto && Number(a.monto) > 0 ? <strong className="block text-[13px] tabular-nums text-osmos-ink">{formatoDinero(a.monto)}</strong> : null}{formatoFecha(a.fecha)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          {datos?.visitas ? (
            <section className="card">
              <div className="flex items-center justify-between px-5 pb-2 pt-4"><h2 className="text-base font-bold text-osmos-navy">Próximas visitas</h2><Link href="/agenda/" className="text-sm font-bold text-osmos-navy2 underline">Agenda</Link></div>
              {!datos.visitas.length ? <p className="px-5 pb-5 text-sm text-osmos-muted">No hay visitas en los próximos tres días.</p> : datos.visitas.slice(0, 5).map((v) => {
                const c = v.clientes as { nombre: string; ciudad: string | null } | null;
                return <div key={String(v.id)} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 border-t border-osmos-soft px-5 py-2.5 text-sm"><strong className={v.fecha_programada === hoy ? "text-osmos-tealdark" : "text-osmos-muted"}>{v.fecha_programada === hoy ? "Hoy" : fechaLarga(String(v.fecha_programada), { weekday: "short", day: "numeric" })}</strong><span className="min-w-0"><strong className="block truncate">{c?.nombre}</strong><span className="block truncate text-[13px] text-osmos-muted">{String(v.servicio ?? "Mantenimiento")}</span></span>{v.estado === "completada" ? <span className="text-[#1D6B3A]" aria-label="Completada"><Icono nombre="listo" /></span> : null}</div>;
              })}
            </section>
          ) : null}

          {datos?.equipos && equipos ? (
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-bold text-osmos-navy">Equipos instalados</h2><Link href="/agua/salud/" className="text-sm font-bold text-osmos-navy2 underline">Ver los {equipos}</Link></div>
              <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${cond("buena")} bien, ${cond("atencion")} en atención, ${cond("critica")} críticos, ${cond("sin_datos")} sin mediciones`}>
                {([["buena", "#1D8A4A"], ["atencion", "#D9A514"], ["critica", "#C53030"], ["sin_datos", "#C3CAD8"]] as const).map(([c, col]) => (cond(c) ? <span key={c} style={{ width: `${(100 * cond(c)) / equipos}%`, background: col }} /> : null))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 text-[13px]"><span><strong>{cond("buena")}</strong> bien</span><span><strong>{cond("atencion")}</strong> en atención</span><span><strong>{cond("critica")}</strong> {cond("critica") === 1 ? "crítico" : "críticos"}</span><span><strong>{cond("sin_datos")}</strong> sin mediciones</span></div>
              {datos.equipos.filter((e) => (e.hallazgos as string[]).length).slice(0, 2).map((e) => <Link key={String(e.equipo_id)} href={`/equipo/?id=${e.equipo_id}`} className="mt-3 block rounded-lg bg-[#FFF7F7] px-3 py-2 text-sm hover:bg-[#FDECEC]"><strong>{String(e.equipo)}</strong> en {String(e.cliente)}<span className="block text-[13px] text-[#8A2B2B]">{(e.hallazgos as string[]).join(". ")}</span></Link>)}
            </section>
          ) : null}

          {datos?.cot?.length ? (
            <section className="card">
              <div className="flex items-center justify-between px-5 pb-2 pt-4"><h2 className="text-base font-bold text-osmos-navy">Cotizaciones abiertas</h2><Link href="/comercial/cotizaciones/" className="text-sm font-bold text-osmos-navy2 underline">Ver todas</Link></div>
              {datos.cot.map((c) => { const cl = c.clientes as { nombre: string } | null, p = c.prospectos as { nombre: string; empresa: string | null } | null; return <Link key={String(c.id)} href={`/cotizacion/?id=${c.id}`} className="flex items-center justify-between gap-3 border-t border-osmos-soft px-5 py-2.5 text-sm hover:bg-osmos-bg"><span className="min-w-0"><strong className="block truncate">{cl?.nombre ?? p?.empresa ?? p?.nombre}</strong><span className="text-[13px] text-osmos-muted">{String(c.numero)}, {formatoFecha(c.fecha)}</span></span><span className="text-right"><strong className="block tabular-nums">{formatoDinero(c.total)}</strong><Estado valor={c.estado} /></span></Link>; })}
            </section>
          ) : null}
        </div>
      </div>

      <details className="card group">
        <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-base font-bold text-osmos-navy">Todas las funciones <span className="text-sm font-medium text-osmos-muted">{formatoNumero(modulosDe(rol).reduce((t, m) => t + m.secciones.length, 0))} pantallas</span></summary>
        <div className="grid gap-x-8 gap-y-5 border-t border-osmos-soft px-5 py-5 sm:grid-cols-2 lg:grid-cols-4">
          {modulosDe(rol).map((m) => (
            <div key={m.slug}><h3 className="mb-1 text-sm font-bold text-osmos-navy">{m.nombre}</h3>{m.secciones.map((s) => <Link key={s.slug} href={rutaSeccion(m, s)} className="block py-1 text-sm hover:text-osmos-tealdark hover:underline">{s.nombre}</Link>)}</div>
          ))}
        </div>
      </details>
    </>
  );
}
