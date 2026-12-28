"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { useDatos, o } from "@/lib/usar-datos";
import { enlaceWhatsapp, fechaLarga, hoyISO, sumarDias } from "@/lib/contacto";
import { explicarAgua } from "@/lib/agua";
import { formatoFecha } from "@/lib/formato";
import { Aviso, Encabezado } from "@/components/ui";
import { Cargando } from "@/components/mensajes";
import { Ventana } from "@/components/ventana";

type Visita = { id: string; fecha_programada: string; servicio: string | null; estado: string; tecnico_id: string | null; orden_servicio_id: string | null; cliente_id: string; clientes: { nombre: string; ciudad: string | null; telefono: string | null } | null; igualas: { codigo: string } | null };
const lunes = (iso: string) => sumarDias(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
const COLORES = ["#00246A", "#0093A5", "#9A5B13", "#6B3FA0", "#1D6B3A", "#A12055"];

export default function Agenda() {
  const hoy = hoyISO();
  const [semana, setSemana] = useState(lunes(hoy));
  const [tecnico, setTecnico] = useState("");
  const [aviso, setAviso] = useState<{ tono: "ok" | "bad"; texto: string } | null>(null);
  const [mover, setMover] = useState<Visita | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const fin = sumarDias(semana, 6);

  const { datos, error, recargar } = useDatos(async () => {
    const sb = supabase();
    const sel = "id,fecha_programada,servicio,estado,tecnico_id,orden_servicio_id,cliente_id,clientes(nombre,ciudad,telefono),igualas(codigo)";
    const [v, atras, t, c] = await Promise.all([
      sb.from("visitas").select(sel).gte("fecha_programada", semana).lte("fecha_programada", fin).neq("estado", "cancelada").order("fecha_programada"),
      sb.from("visitas").select(sel).lt("fecha_programada", hoy < semana ? hoy : semana).eq("estado", "programada").order("fecha_programada").limit(40),
      sb.from("v_directorio").select("id,nombre,cargo").eq("estado", "activo").order("nombre"),
      sb.from("clientes").select("id,nombre").eq("estado", "activo").order("nombre").limit(1000),
    ]);
    return { visitas: o(v) as unknown as Visita[], atrasadas: (atras.data ?? []) as unknown as Visita[], tecnicos: (t.data ?? []) as { id: string; nombre: string; cargo: string | null }[], clientes: (c.data ?? []) as { id: string; nombre: string }[] };
  }, [semana]);

  const color = useMemo(() => {
    const usados = [...new Set([...(datos?.visitas ?? []), ...(datos?.atrasadas ?? [])].map((v) => v.tecnico_id).filter(Boolean))].sort();
    return (id: string | null) => (id ? COLORES[usados.indexOf(id) % COLORES.length] : "#8A94A8");
  }, [datos]);
  const nombre = (id: string | null) => datos?.tecnicos.find((t) => t.id === id)?.nombre ?? (id ? "Técnico" : "Sin asignar");

  const cambiar = async (v: Visita, fecha: string, tec: string | null) => {
    const { error } = await supabase().rpc("mover_visita", { p_visita: v.id, p_fecha: fecha, p_tecnico: tec });
    setAviso(error ? { tono: "bad", texto: explicarAgua(error.message) } : { tono: "ok", texto: `${v.clientes?.nombre}: ${fechaLarga(fecha)}${tec ? `, ${nombre(tec)}` : ""}.` });
    setMover(null);
    recargar();
  };

  const programar = async () => {
    setOcupado(true);
    const { data, error } = await supabase().rpc("programar_visitas", { p_periodo: semana });
    setOcupado(false);
    setAviso(error ? { tono: "bad", texto: error.message } : { tono: "ok", texto: `${data ?? 0} visita(s) de igualas programadas para el mes.` });
    recargar();
  };

  if (error) return <Aviso tono="bad">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const filtro = (v: Visita) => !tecnico || (tecnico === "sin" ? !v.tecnico_id : v.tecnico_id === tecnico);
  const visitas = datos.visitas.filter(filtro);
  const atrasadas = datos.atrasadas.filter(filtro);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(semana, i)).filter((d, i) => i < 6 || visitas.some((v) => v.fecha_programada === d));

  const ficha = (v: Visita, conFecha = false) => {
    const hecha = v.estado === "completada";
    const contenido = (
      <>
        <strong className="line-clamp-2 text-[13px] leading-[17px]">{v.clientes?.nombre ?? "Cliente"}</strong>
        <span className="line-clamp-2 text-xs text-osmos-muted">{v.servicio ?? "Mantenimiento"}</span>
        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: color(v.tecnico_id) }}>
          <span className="h-2 w-2 rounded-full" style={{ background: color(v.tecnico_id) }} />{hecha ? "Completada" : nombre(v.tecnico_id)}
        </span>
        {conFecha ? <span className="text-xs font-semibold text-[#A12020]">Era el {formatoFecha(v.fecha_programada)}</span> : null}
      </>
    );
    const clase = `flex w-full flex-col gap-0.5 rounded-lg border-l-4 px-2.5 py-2 text-left ${hecha ? "bg-osmos-bg opacity-75" : "bg-white shadow-tarjeta ring-1 ring-osmos-line hover:ring-osmos-teal"}`;
    const borde = { borderLeftColor: hecha ? "#7FBF9A" : color(v.tecnico_id) };
    return hecha && v.orden_servicio_id ? (
      <Link key={v.id} href={`/orden/?id=${v.orden_servicio_id}`} className={clase} style={borde}>{contenido}</Link>
    ) : (
      <button key={v.id} type="button" draggable={!hecha} onDragStart={(e) => e.dataTransfer.setData("text/plain", v.id)} onClick={() => !hecha && setMover(v)} className={clase} style={borde}>{contenido}</button>
    );
  };

  return (
    <>
      <Encabezado migas={[{ texto: "Servicio" }, { texto: "Agenda" }]} titulo="Agenda de servicio" descripcion="Arrastre una visita a otro día, o tóquela para moverla y asignar técnico.">
        <button type="button" onClick={programar} disabled={ocupado} className="btn-secondary">{ocupado ? "Programando…" : "Programar igualas del mes"}</button>
        <button type="button" onClick={() => setNueva(hoy > semana && hoy <= fin ? hoy : semana)} className="btn-primary">Nueva visita</button>
      </Encabezado>
      {aviso ? <Aviso tono={aviso.tono}>{aviso.texto}</Aviso> : null}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Semana anterior" onClick={() => setSemana(sumarDias(semana, -7))} className="btn-secondary w-10 !px-0">‹</button>
        <button type="button" onClick={() => setSemana(lunes(hoy))} className="btn-secondary">Esta semana</button>
        <button type="button" aria-label="Semana siguiente" onClick={() => setSemana(sumarDias(semana, 7))} className="btn-secondary w-10 !px-0">›</button>
        <strong className="px-1 text-osmos-navy">{fechaLarga(semana, { day: "numeric", month: "short" })} al {fechaLarga(fin, { day: "numeric", month: "short", year: "numeric" })}</strong>
        <label className="ml-auto flex items-center gap-2 text-sm">Técnico
          <select value={tecnico} onChange={(e) => setTecnico(e.target.value)} className="input w-[190px]"><option value="">Todos</option><option value="sin">Sin asignar</option>{datos.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select>
        </label>
      </div>

      {atrasadas.length ? (
        <section className="rounded-xl border border-[#EFC2C2] bg-[#FFF7F7] p-3">
          <h2 className="mb-2 text-sm font-bold text-[#A12020]">Atrasadas sin reprogramar ({atrasadas.length})</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">{atrasadas.map((v) => ficha(v, true))}</div>
        </section>
      ) : null}

      <div className="grid gap-2 lg:auto-cols-fr lg:grid-flow-col">
        {dias.map((d) => {
          const lista = visitas.filter((v) => v.fecha_programada === d);
          return (
            <section
              key={d}
              onDragOver={(e) => { e.preventDefault(); setEncima(d); }}
              onDragLeave={() => setEncima((x) => (x === d ? null : x))}
              onDrop={(e) => {
                e.preventDefault();
                setEncima(null);
                const v = [...datos.visitas, ...datos.atrasadas].find((x) => x.id === e.dataTransfer.getData("text/plain"));
                if (v && v.fecha_programada !== d) cambiar(v, d, null);
              }}
              className={`flex min-w-0 flex-col gap-2 rounded-xl p-2 lg:min-h-[420px] ${encima === d ? "bg-osmos-hover ring-2 ring-osmos-teal" : "bg-[#EAEEF5]"}`}
            >
              <div className={`flex items-baseline justify-between rounded-lg px-2 py-1.5 ${d === hoy ? "bg-osmos-navy text-white" : "text-osmos-navy"}`}>
                <span className="text-sm font-bold">{fechaLarga(d, { weekday: "short", day: "numeric" })}</span>
                <span className="text-xs">{lista.length || ""}</span>
              </div>
              {lista.map((v) => ficha(v))}
              <button type="button" onClick={() => setNueva(d)} className="min-h-[36px] rounded-lg text-xs font-semibold text-osmos-muted hover:bg-white">Agregar</button>
            </section>
          );
        })}
      </div>

      <Ventana abierta={Boolean(mover)} titulo={mover?.clientes?.nombre ?? ""} cerrar={() => setMover(null)}>
        {mover ? (
          <form key={mover.id} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); cambiar(mover, String(f.get("fecha")), String(f.get("tecnico") ?? "") || null); }}>
            <p className="text-sm text-osmos-muted">{mover.servicio ?? "Mantenimiento"}{mover.igualas ? ` · ${mover.igualas.codigo}` : ""}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="m-fecha">Fecha</label><input id="m-fecha" name="fecha" type="date" required defaultValue={mover.fecha_programada} className="input" /></div>
              <div><label className="label" htmlFor="m-tec">Técnico</label><select id="m-tec" name="tecnico" defaultValue={mover.tecnico_id ?? ""} className="input"><option value="">Sin cambio</option>{datos.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary">Guardar</button>
              <Link href={`/orden/nueva/?visita=${mover.id}`} className="btn-secondary">Registrar servicio</Link>
              <Link href={`/cliente/?id=${mover.cliente_id}`} className="btn-secondary">Cliente</Link>
              {enlaceWhatsapp(mover.clientes?.telefono) ? <a target="_blank" rel="noopener noreferrer" className="btn-secondary" href={enlaceWhatsapp(mover.clientes?.telefono, `Saludos. Le confirmamos su visita de ${(mover.servicio ?? "mantenimiento").toLowerCase()} para el ${fechaLarga(mover.fecha_programada).toLowerCase()}. ¿Le queda bien?`)!}>Confirmar por WhatsApp</a> : null}
              <button type="button" className="btn-secondary text-[#A12020]" onClick={async () => {
                const { error } = await supabase().from("visitas").update({ estado: "cancelada" }).eq("id", mover.id);
                setAviso(error ? { tono: "bad", texto: error.message } : { tono: "ok", texto: "Visita cancelada." });
                setMover(null);
                recargar();
              }}>Cancelar visita</button>
            </div>
          </form>
        ) : null}
      </Ventana>

      <Ventana abierta={Boolean(nueva)} titulo="Nueva visita" cerrar={() => setNueva(null)}>
        <form key={nueva ?? ""} className="flex flex-col gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const cliente = String(f.get("cliente"));
          const { data: iguala } = await supabase().from("igualas").select("id").eq("cliente_id", cliente).in("estado", ["vigente", "por_renovar"]).limit(1).maybeSingle();
          const { error } = await supabase().from("visitas").insert({ cliente_id: cliente, iguala_id: iguala?.id ?? null, fecha_programada: f.get("fecha"), servicio: String(f.get("servicio") ?? "") || null, tecnico_id: String(f.get("tecnico") ?? "") || null });
          setAviso(error ? { tono: "bad", texto: error.message } : { tono: "ok", texto: "Visita programada." });
          setNueva(null);
          recargar();
        }}>
          <div><label className="label" htmlFor="n-cli">Cliente *</label><select id="n-cli" name="cliente" required className="input"><option value="">Seleccione…</option>{datos.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
          <div><label className="label" htmlFor="n-ser">Servicio</label><input id="n-ser" name="servicio" placeholder="Ej. revisión por baja presión" className="input" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="n-fec">Fecha</label><input id="n-fec" name="fecha" type="date" required defaultValue={nueva ?? ""} className="input" /></div>
            <div><label className="label" htmlFor="n-tec">Técnico</label><select id="n-tec" name="tecnico" className="input"><option value="">Sin asignar</option>{datos.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></div>
          </div>
          <button type="submit" className="btn-primary self-start">Programar</button>
        </form>
      </Ventana>
    </>
  );
}
