"use client";

import { supabase } from "@/lib/supabase/cliente";

export type AvisoFila = {
  categoria: string; prioridad: number; titulo: string; detalle: string | null; fecha: string | null; monto: number | null;
  enlace: string | null; cliente: string | null; telefono: string | null; email: string | null; registro_id: string;
};

export async function cargarAvisos() {
  const [general, agua] = await Promise.all([supabase().rpc("avisos"), supabase().rpc("avisos_agua")]);
  if (general.error) throw new Error(general.error.message);
  // Si aún no se ejecutó la actualización de agua, se muestran solo los avisos generales.
  return ([...(general.data ?? []), ...(agua.data ?? [])] as AvisoFila[]).sort((a, b) => a.prioridad - b.prioridad || String(a.fecha).localeCompare(String(b.fecha)));
}

