// Número dominicano para WhatsApp: 809/829/849 + 7 dígitos → 1 + número.
export function numeroWhatsapp(tel: unknown) {
  const d = String(tel ?? "").replace(/\D/g, "");
  if (d.length === 10 && /^(809|829|849)/.test(d)) return `1${d}`;
  if (d.length === 11 && d.startsWith("1")) return d;
  return d.length >= 10 ? d : null;
}

export function enlaceWhatsapp(tel: unknown, texto = "") {
  const n = numeroWhatsapp(tel);
  return n ? `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}` : null;
}

// Cómo llegar: usa las coordenadas si existen; si no, la dirección escrita.
export function enlaceMapa(c: { latitud?: unknown; longitud?: unknown; direccion?: unknown; ciudad?: unknown; nombre?: unknown }) {
  const destino = c.latitud && c.longitud ? `${c.latitud},${c.longitud}` : [c.direccion ?? c.nombre, c.ciudad, "República Dominicana"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}

export const hoyISO = () => new Date().toLocaleDateString("sv-SE");
export function sumarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toLocaleDateString("sv-SE");
}
export function fechaLarga(iso: string, opciones: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  const t = new Intl.DateTimeFormat("es-DO", opciones).format(new Date(`${iso}T12:00:00`));
  return t.charAt(0).toUpperCase() + t.slice(1);
}
