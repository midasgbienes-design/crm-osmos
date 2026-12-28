"use client";

import { useEffect, useState } from "react";

type EventoInstalar = Event & { prompt: () => Promise<void> };
let evento: EventoInstalar | null = null;

// Activa el modo sin conexión y guarda la oferta de instalación del navegador.
export function Instalador() {
  useEffect(() => {
    if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const alOfrecer = (e: Event) => {
      e.preventDefault();
      evento = e as EventoInstalar;
      window.dispatchEvent(new Event("osmos-instalable"));
    };
    window.addEventListener("beforeinstallprompt", alOfrecer);
    return () => window.removeEventListener("beforeinstallprompt", alOfrecer);
  }, []);
  return null;
}

export function InstalarApp() {
  const [listo, setListo] = useState(false);
  const [instalada, setInstalada] = useState(false);
  useEffect(() => {
    setListo(Boolean(evento));
    setInstalada(window.matchMedia("(display-mode: standalone)").matches);
    const f = () => setListo(true);
    window.addEventListener("osmos-instalable", f);
    return () => window.removeEventListener("osmos-instalable", f);
  }, []);
  return (
    <section className="card flex max-w-xl flex-col gap-3 p-5">
      <h2 className="text-sm font-bold text-osmos-navy">Osmos en su teléfono</h2>
      {instalada ? (
        <p className="text-sm">Ya está usando Osmos como aplicación.</p>
      ) : listo ? (
        <button type="button" className="btn-primary self-start" onClick={() => evento?.prompt().then(() => setListo(false))}>Instalar en este equipo</button>
      ) : (
        <p className="text-sm text-osmos-muted">
          En iPhone: abra esta página en Safari, toque Compartir y luego «Agregar a inicio». En Android: menú de Chrome y «Instalar aplicación».
        </p>
      )}
    </section>
  );
}
