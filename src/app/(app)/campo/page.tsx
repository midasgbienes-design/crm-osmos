"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useDatos } from "@/lib/usar-datos";
import { enlaceMapa, enlaceWhatsapp, fechaLarga, hoyISO } from "@/lib/contacto";
import { cargarRuta, enviarPendientes, pendientes, type Borrador, type VisitaCampo } from "@/lib/campo";
import { Icono } from "@/components/iconos";
import { Aviso } from "@/components/ui";
import { Cargando, MensajesUrl } from "@/components/mensajes";
import { esGerencia, useSesion } from "@/components/sesion";

export default function MiRuta() {
  const { usuario, perfil } = useSesion();
  const [cola, setCola] = useState<Borrador[]>([]);
  const [enviadas, setEnviadas] = useState(0);
  const [todos, setTodos] = useState(false);
  const { datos, error, cargando, recargar } = useDatos(() => cargarRuta(usuario.id), [usuario.id]);

  const sincronizar = useCallback(async () => {
    const n = await enviarPendientes(usuario.id);
    setCola(await pendientes(usuario.id));
    if (n) { setEnviadas((x) => x + n); recargar(); }
  }, [usuario.id, recargar]);

  useEffect(() => {
    sincronizar();
    window.addEventListener("online", sincronizar);
    return () => window.removeEventListener("online", sincronizar);
  }, [sincronizar]);

  if (error) return <Aviso tono="bad">{error}</Aviso>;
  if (cargando && !datos) return <Cargando />;
  if (!datos) return null;

  const { ruta, sinConexion } = datos;
  const hoy = hoyISO();
  const jefe = esGerencia(perfil?.rol) || !ruta.empleado;
  const mias = ruta.visitas.filter((v) => jefe || todos || v.tecnico_id === ruta.empleado || !v.tecnico_id);
  const enCola = new Set(cola.map((c) => c.visita_id));
  const abiertas = mias.filter((v) => v.estado === "programada" && !enCola.has(v.id));
  const deHoy = abiertas.filter((v) => v.fecha_programada === hoy);
  const hechas = mias.filter((v) => v.fecha_programada === hoy && (v.estado === "completada" || enCola.has(v.id)));
  const atrasadas = abiertas.filter((v) => v.fecha_programada < hoy);
  const proximas = abiertas.filter((v) => v.fecha_programada > hoy);
  const total = deHoy.length + hechas.length;

  const tarjeta = (v: VisitaCampo, n?: number) => {
    const c = v.clientes;
    const wa = enlaceWhatsapp(c?.telefono, `Saludos, le escribe el equipo técnico de Osmos. Vamos en camino para ${(v.servicio ?? "el mantenimiento").toLowerCase()}.`);
    const equipos = ruta.equipos.filter((e) => e.cliente_id === v.cliente_id);
    const vencidos = equipos.flatMap((e) => e.equipo_componentes).filter((k) => k.proximo_reemplazo && k.proximo_reemplazo <= hoy);
    return (
      <li key={v.id} className="card flex flex-col gap-3 p-4">
        <div className="flex gap-3">
          {n ? <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-osmos-navy text-sm font-bold text-white">{n}</span> : null}
          <div className="min-w-0 flex-1">
            <strong className="block text-[17px] leading-snug text-osmos-navy">{c?.nombre ?? "Cliente"}</strong>
            <span className="block text-sm">{v.servicio ?? "Mantenimiento"}{v.fecha_programada !== hoy ? ` · ${fechaLarga(v.fecha_programada, { weekday: "short", day: "numeric", month: "short" })}` : ""}</span>
            <span className="block text-sm text-osmos-muted">{[c?.direccion, c?.ciudad].filter(Boolean).join(", ") || "Sin dirección registrada"}</span>
            <span className="block text-sm text-osmos-muted">{equipos.length === 0 ? "Sin equipos registrados" : equipos.length === 1 ? equipos[0].descripcion : `${equipos.length} equipos`}{v.igualas ? ` · ${v.igualas.codigo}` : ""}</span>
            {vencidos.length ? <span className="mt-1 block text-sm font-semibold text-[#A12020]">Llevar: {vencidos.map((k) => k.descripcion).join(", ")}</span> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/campo/visita/?id=${v.id}`} className="btn-primary h-12 w-full text-base">Empezar visita</Link>
          <a href={enlaceMapa(c ?? {})} target="_blank" rel="noopener noreferrer" className="btn-secondary h-11 flex-1 gap-1.5 !px-2"><Icono nombre="mapa" />Llegar</a>
          {c?.telefono ? <a href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`} className="btn-secondary h-11 flex-1 gap-1.5 !px-2"><Icono nombre="telefono" />Llamar</a> : null}
          {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Avisar por WhatsApp" className="btn-secondary h-11 flex-1 !px-2">WhatsApp</a> : null}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <header className="relative overflow-hidden rounded-2xl bg-osmos-navy px-5 py-5 text-white">
        <p className="text-sm text-[#C9D3E8]">{fechaLarga(hoy)}</p>
        <h1 className="mt-1 text-2xl font-bold">{total === 0 ? "No hay visitas para hoy" : deHoy.length === 0 ? "Ruta de hoy completada" : `${deHoy.length} visita${deHoy.length > 1 ? "s" : ""} por hacer`}</h1>
        {total ? (
          <div className="mt-4 flex gap-1.5" role="progressbar" aria-valuenow={hechas.length} aria-valuemin={0} aria-valuemax={total} aria-label="Avance del día">
            {Array.from({ length: total }, (_, k) => <span key={k} className={`h-2 flex-1 rounded-full ${k < hechas.length ? "bg-osmos-yellow" : "bg-white/20"}`} />)}
          </div>
        ) : null}
      </header>
      <MensajesUrl />
      {sinConexion ? <Aviso tono="warn">Sin conexión. Ruta guardada el {new Date(ruta.guardada).toLocaleString("es-DO", { dateStyle: "short", timeStyle: "short" })}.</Aviso> : null}
      {enviadas ? <Aviso tono="ok">{enviadas === 1 ? "Se envió una visita que estaba pendiente." : `Se enviaron ${enviadas} visitas pendientes.`}</Aviso> : null}
      {cola.length ? (
        <section className="card border-[#E5C76B] p-4">
          <div className="flex items-center justify-between gap-3">
            <strong className="text-osmos-navy">{cola.length === 1 ? "Una visita por enviar" : `${cola.length} visitas por enviar`}</strong>
            <button type="button" onClick={sincronizar} className="btn-secondary h-11">Enviar ahora</button>
          </div>
          {cola.map((b) => <p key={b.clave} className="mt-1 text-sm">{b.cliente}{b.error ? <span className="block font-semibold text-[#A12020]">No se aceptó: {b.error}</span> : <span className="text-osmos-muted">. Guardada en este equipo.</span>}</p>)}
        </section>
      ) : null}
      {deHoy.length ? <ol className="flex flex-col gap-3">{deHoy.map((v, i) => tarjeta(v, i + 1 + hechas.length))}</ol> : null}
      {atrasadas.length ? <section><h2 className="mb-2 text-base font-bold text-[#A12020]">Atrasadas ({atrasadas.length})</h2><ul className="flex flex-col gap-3">{atrasadas.slice(0, 15).map((v) => tarjeta(v))}</ul></section> : null}
      {proximas.length ? <section><h2 className="mb-2 text-base font-bold text-osmos-navy">Próximos 7 días</h2><ul className="flex flex-col gap-3">{proximas.map((v) => tarjeta(v))}</ul></section> : null}
      <div className="flex flex-wrap gap-2">
        <Link href="/campo/visita/" className="btn-secondary h-11">Visita sin programar</Link>
        {!jefe ? <button type="button" onClick={() => setTodos((t) => !t)} className="btn-secondary h-11">{todos ? "Ver solo mis visitas" : "Ver las de todo el equipo"}</button> : null}
      </div>
    </div>
  );
}
