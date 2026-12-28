"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { etiqueta, formatoDinero, formatoFecha, formatoNumero } from "@/lib/formato";
import { enlaceWhatsapp, fechaLarga } from "@/lib/contacto";
import { LeyendaMedidor, limiteTexto, Medidor } from "@/components/agua";
import { Olas, Rombo } from "@/components/marca/rombo";
import { Estado } from "@/components/ui";

type Param = { nombre: string; unidad: string | null; crudo: string | null; tratado: string | null; minimo: number | null; maximo: number | null; cumple: boolean | null; efecto: string | null };
type Portal = {
  cliente: string; ciudad: string | null; empresa: { nombre: string; telefono: string | null; whatsapp: string | null; email: string | null } | null;
  iguala: { codigo: string; descripcion: string | null; frecuencia: string; vence: string | null } | null; proxima_visita: string | null;
  equipos: { equipo: string; serie: string; condicion: string; ultima_lectura: string | null; tds_salida: number | null; rechazo: number | null; proximo_cambio: { nombre: string; fecha: string } | null }[];
  analisis: { codigo: string; fecha: string; laboratorio: string | null; tipo: string; parametros: Param[] | null }[];
  servicios: { numero: string; fecha: string; tipo: string; trabajo: string | null; observaciones: string | null }[];
  facturas: { numero: string; ncf: string | null; fecha: string; vence: string; saldo: number }[] | null;
  solicitudes: { codigo: string; fecha: string; tipo: string; mensaje: string; estado: string; respuesta: string | null }[];
};
const CONDICION: Record<string, string> = { buena: "Funciona bien", atencion: "En seguimiento", critica: "Necesita servicio", sin_datos: "Sin mediciones" };

// Página pública del cliente. La clave viaja después de # para que no quede en registros del servidor.
export default function PortalCliente() {
  const [clave, setClave] = useState<string | null>(null);
  const [d, setD] = useState<Portal | null>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "invalido" | "error">("cargando");
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async (k: string) => {
    const { data, error } = await supabase().rpc("portal_cliente", { p_clave: k });
    if (error) return setEstado("error");
    setD(data as Portal | null);
    setEstado(data ? "listo" : "invalido");
  }, []);
  useEffect(() => {
    const leer = () => {
      const k = window.location.hash.slice(1);
      setClave(k);
      if (k) cargar(k);
      else setEstado("invalido");
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
  }, [cargar]);

  if (estado !== "listo" || !d) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-osmos-navy px-6 text-center text-white">
        <Rombo size={64} color="#fff" className={estado === "cargando" ? "animate-pulse" : ""} />
        {estado === "cargando" ? <p>Cargando su información…</p> : estado === "error" ? <><h1 className="text-xl font-bold">No pudimos cargar la página</h1><p className="text-[#C9D3E8]">Revise su conexión e intente de nuevo.</p><button type="button" onClick={() => { setEstado("cargando"); if (clave) cargar(clave); }} className="btn bg-white text-osmos-navy">Intentar de nuevo</button></> : <><h1 className="text-xl font-bold">Este enlace ya no está activo</h1><p className="max-w-sm text-[#C9D3E8]">Pida a Osmos un enlace nuevo para ver la información de su sistema de agua.</p></>}
      </main>
    );
  }

  // Interesa el agua que sale del sistema; si no hay muestra tratada, la última cruda.
  const ultimo = d.analisis.find((a) => a.parametros?.some((x) => x.tratado)) ?? d.analisis[0];
  const p = ultimo?.parametros ?? [];
  const tratada = p.some((x) => x.tratado);
  const mal = p.filter((x) => x.cumple === false);
  const alerta = d.equipos.some((e) => e.condicion === "critica");
  const titular = !ultimo ? "Su sistema de agua" : mal.length ? (tratada ? "Su agua necesita atención" : "Su agua necesita tratamiento") : "Su agua cumple con los límites";
  const wa = enlaceWhatsapp(d.empresa?.whatsapp ?? d.empresa?.telefono, `Saludos, escribo de ${d.cliente}.`);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setEnviando(true);
    setError(null);
    const { data, error } = await supabase().rpc("portal_solicitar", { p_clave: clave, p_tipo: f.get("tipo"), p_mensaje: f.get("mensaje"), p_contacto: f.get("contacto"), p_telefono: f.get("telefono") });
    setEnviando(false);
    if (error) return setError(error.message);
    setEnviado(String(data));
    form.reset();
    if (clave) cargar(clave);
  };

  return (
    <div className="min-h-screen bg-osmos-bg pb-10">
      <header className="relative overflow-hidden bg-osmos-navy px-5 pb-24 pt-6 text-white">
        <Rombo size={420} color="#fff" className="pointer-events-none absolute -right-24 -top-20 opacity-[0.06]" />
        <div className="relative mx-auto max-w-4xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/osmos-wordmark-blanco.png" alt="Osmos" className="h-auto w-32" />
          <p className="mt-8 text-[#C9D3E8]">{d.cliente}</p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight md:text-4xl">{titular}</h1>
          <p className="mt-2 max-w-xl text-[#C9D3E8]">{ultimo ? `Según el análisis del ${formatoFecha(ultimo.fecha)}${ultimo.laboratorio ? `, ${ultimo.laboratorio}` : ""}.` : "Aquí verá sus análisis, equipos y visitas."}{mal.length && tratada ? " Nuestro equipo ya recibió el aviso." : ""}</p>
        </div>
        <Olas className="absolute inset-x-0 bottom-0 h-12 w-full" />
      </header>

      <main className="relative mx-auto -mt-10 flex max-w-4xl flex-col gap-4 px-4">
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <div><span className="text-sm text-osmos-muted">Próxima visita</span><strong className="block text-lg text-osmos-navy">{d.proxima_visita ? fechaLarga(d.proxima_visita) : "Por programar"}</strong></div>
          <div><span className="text-sm text-osmos-muted">Contrato de mantenimiento</span><strong className="block text-lg text-osmos-navy">{d.iguala ? `Visita ${etiqueta(d.iguala.frecuencia).toLowerCase()}` : "Sin contrato activo"}</strong>{d.iguala?.vence ? <span className="text-sm text-osmos-muted">Vigente hasta {formatoFecha(d.iguala.vence)}</span> : null}</div>
        </section>

        {d.equipos.length ? (
          <section className="card p-5">
            <h2 className="mb-2 text-lg font-bold text-osmos-navy">Sus equipos</h2>
            {d.equipos.map((e) => (
              <div key={e.serie} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t border-osmos-soft py-3">
                <div><strong>{e.equipo}</strong><span className="block text-sm text-osmos-muted">Serie {e.serie}{e.ultima_lectura ? `. Última medición: ${formatoFecha(e.ultima_lectura)}` : ""}</span>{e.rechazo !== null ? <span className="block text-sm">Retira el {formatoNumero(e.rechazo)}% de las sales</span> : null}{e.proximo_cambio ? <span className="block text-sm">Próximo cambio: {e.proximo_cambio.nombre}, {formatoFecha(e.proximo_cambio.fecha)}</span> : null}</div>
                <Estado valor={e.condicion} texto={CONDICION[e.condicion] ?? e.condicion} />
              </div>
            ))}
          </section>
        ) : null}

        {ultimo ? (
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-osmos-navy">Resultados de su agua</h2><LeyendaMedidor tratada={tratada} /></div>
            {p.map((x) => (
              <div key={x.nombre} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-t border-osmos-soft py-2.5 sm:grid-cols-[1.1fr_1fr_130px]">
                <div><strong className="text-[15px]">{x.nombre}</strong><span className="block text-sm text-osmos-muted">{limiteTexto(x)}</span></div>
                <div className="order-3 col-span-2 sm:order-none sm:col-span-1"><Medidor p={x} crudo={x.crudo} tratado={x.tratado} /></div>
                <strong className={`text-right tabular-nums ${x.cumple === false ? "text-[#A12020]" : "text-osmos-tealdark"}`}>{x.tratado ?? x.crudo ?? "—"} <span className="text-xs font-normal text-osmos-muted">{x.unidad}</span></strong>
                {x.cumple === false && x.efecto ? <p className="order-4 col-span-full text-sm text-[#8A2B2B]">{x.efecto}</p> : null}
              </div>
            ))}
            {d.analisis.length > 1 ? <p className="mt-3 text-sm text-osmos-muted">Otros análisis: {d.analisis.filter((a) => a !== ultimo).map((a) => `${formatoFecha(a.fecha)}, ${(a.parametros ?? []).some((y) => y.tratado) ? "agua tratada" : "agua cruda"} (${(a.parametros ?? []).some((y) => y.cumple === false) ? "con observaciones" : "dentro de límites"})`).join(", ")}.</p> : null}
          </section>
        ) : null}

        <section className="card p-5">
          <h2 className="text-lg font-bold text-osmos-navy">¿Necesita algo?</h2>
          {alerta ? <p className="text-sm">Uno de sus equipos necesita servicio. Si nota baja presión, sabor u olor, escríbanos.</p> : null}
          {enviado ? <p role="status" className="mt-3 rounded-lg bg-[#E3F4E8] px-4 py-3 font-semibold text-[#1D6B3A]">Recibimos su solicitud {enviado}. Le contactaremos.</p> : null}
          <form onSubmit={enviar} className="campo mt-3 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="tipo">Tipo de solicitud</label><select id="tipo" name="tipo" className="input"><option value="averia">Tengo una avería</option><option value="mantenimiento">Quiero coordinar una visita</option><option value="analisis">Quiero un análisis de agua</option><option value="cotizacion">Quiero una cotización</option><option value="consulta">Otra consulta</option></select></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="mensaje">Cuéntenos</label><textarea id="mensaje" name="mensaje" required minLength={5} maxLength={1500} rows={3} className="input py-2" /></div>
            <div><label className="label" htmlFor="contacto">Su nombre</label><input id="contacto" name="contacto" required maxLength={120} autoComplete="name" className="input" /></div>
            <div><label className="label" htmlFor="telefono">Su teléfono</label><input id="telefono" name="telefono" type="tel" required maxLength={40} autoComplete="tel" className="input" /></div>
            {error ? <p role="alert" className="rounded-lg bg-[#FDE7E7] px-3 py-2 text-sm text-[#A12020] sm:col-span-2">{error}</p> : null}
            <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="submit" disabled={enviando} className="btn-primary">{enviando ? "Enviando…" : "Enviar solicitud"}</button>{wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-secondary">Escribir por WhatsApp</a> : null}{d.empresa?.telefono ? <a href={`tel:${d.empresa.telefono.replace(/[^\d+]/g, "")}`} className="btn-secondary">Llamar</a> : null}</div>
          </form>
          {d.solicitudes.length ? <div className="mt-5"><h3 className="text-sm font-bold text-osmos-navy">Solicitudes recientes</h3>{d.solicitudes.map((s) => <div key={s.codigo} className="flex justify-between gap-3 border-t border-osmos-soft py-2 text-sm"><span>{formatoFecha(s.fecha)}. {s.mensaje}{s.respuesta ? <span className="block text-osmos-tealdark">Respuesta: {s.respuesta}</span> : null}</span><Estado valor={s.estado} texto={s.estado === "nueva" ? "Recibida" : undefined} /></div>)}</div> : null}
        </section>

        {d.servicios.length ? <section className="card p-5"><h2 className="mb-2 text-lg font-bold text-osmos-navy">Servicios realizados</h2>{d.servicios.map((s) => <div key={s.numero} className="grid grid-cols-[92px_1fr] gap-3 border-t border-osmos-soft py-2.5 text-sm"><span className="text-osmos-muted">{formatoFecha(s.fecha)}</span><span><strong>{etiqueta(s.tipo)}</strong>{s.trabajo ? <span className="block">{s.trabajo}</span> : null}{s.observaciones ? <span className="block text-osmos-muted">Recomendación: {s.observaciones}</span> : null}</span></div>)}</section> : null}
        {d.facturas?.length ? <section className="card p-5"><h2 className="mb-2 text-lg font-bold text-osmos-navy">Facturas pendientes</h2>{d.facturas.map((f) => <div key={f.numero} className="flex justify-between gap-3 border-t border-osmos-soft py-2.5 text-sm"><span><strong>{f.numero}</strong><span className="block text-osmos-muted">Vence {formatoFecha(f.vence)}</span></span><strong className="tabular-nums">{formatoDinero(f.saldo)}</strong></div>)}</section> : null}
        <p className="text-center text-xs text-osmos-muted">Página privada de {d.cliente}. No comparta este enlace.</p>
      </main>
    </div>
  );
}
