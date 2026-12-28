"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { explicarAgua } from "@/lib/agua";
import { enlaceWhatsapp } from "@/lib/contacto";
import { esGerencia, useSesion } from "./sesion";
import { Aviso } from "./ui";

type Acceso = { clave: string; activo: boolean; ver_facturas: boolean; ultimo_uso: string | null } | null;

// Enlace privado del cliente: activar, copiar, enviar o anular.
export function PortalBloque({ clienteId, nombre, telefono, portal, alCambiar }: { clienteId: string; nombre: string; telefono: unknown; portal: Acceso; alCambiar: () => void }) {
  const { perfil } = useSesion();
  const [aviso, setAviso] = useState<{ tono: "ok" | "bad"; texto: string } | null>(null);
  if (!esGerencia(perfil?.rol) && perfil?.rol !== "ventas") return null;

  const cambiar = async (activo: boolean, facturas: boolean, renovar: boolean, ok: string) => {
    const { error } = await supabase().rpc("activar_portal", { p_cliente: clienteId, p_activo: activo, p_facturas: facturas, p_renovar: renovar });
    setAviso(error ? { tono: "bad", texto: explicarAgua(error.message) } : { tono: "ok", texto: ok });
    alCambiar();
  };
  const url = portal?.activo ? `${window.location.origin}/portal/#${portal.clave}` : "";
  const wa = enlaceWhatsapp(telefono, `Saludos, ${nombre}. En este enlace privado puede ver los análisis de su agua, el estado de sus equipos, sus visitas y pedir servicio: ${url}`);

  return (
    <section className="card flex flex-col gap-3 p-4">
      <h3 className="text-sm font-bold text-osmos-navy">Portal del cliente</h3>
      {aviso ? <Aviso tono={aviso.tono}>{aviso.texto}</Aviso> : null}
      {!portal?.activo ? (
        <>
          <p className="text-[13px] text-osmos-muted">Un enlace privado donde el cliente ve su agua, sus equipos y sus visitas, y pide servicio. No necesita contraseña.</p>
          <button type="button" onClick={() => cambiar(true, false, Boolean(portal), "Portal activado.")} className="btn-primary self-start">Activar portal</button>
        </>
      ) : (
        <>
          <input readOnly aria-label="Enlace del portal" value={url} onFocus={(e) => e.target.select()} className="input text-xs" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => navigator.clipboard.writeText(url).then(() => setAviso({ tono: "ok", texto: "Enlace copiado." }), () => setAviso({ tono: "bad", texto: "Seleccione el enlace y cópielo a mano." }))}>Copiar</button>
            {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-secondary">WhatsApp</a> : null}
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary">Ver</a>
          </div>
          <label className="flex min-h-[32px] items-center gap-2 text-[13px]"><input type="checkbox" checked={portal.ver_facturas} onChange={(e) => cambiar(true, e.target.checked, false, e.target.checked ? "El cliente ya ve sus facturas pendientes." : "Las facturas ya no se muestran.")} className="h-4 w-4 accent-osmos-navy" />Mostrar facturas pendientes</label>
          <p className="text-xs text-osmos-muted">{portal.ultimo_uso ? `Última visita: ${new Date(portal.ultimo_uso).toLocaleString("es-DO", { dateStyle: "short", timeStyle: "short" })}.` : "El cliente aún no lo ha abierto."} Quien tenga el enlace puede ver esta información.</p>
          <div className="flex gap-4 text-[13px] font-semibold">
            <button type="button" onClick={() => cambiar(true, portal.ver_facturas, true, "Enlace nuevo creado. El anterior dejó de funcionar.")} className="text-osmos-navy2 underline">Cambiar enlace</button>
            <button type="button" onClick={() => cambiar(false, portal.ver_facturas, false, "Portal desactivado.")} className="text-[#A12020] underline">Desactivar</button>
          </div>
        </>
      )}
    </section>
  );
}
