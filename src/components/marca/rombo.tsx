// Rombo de Osmos en un solo color, dibujado con vectores para usarlo a cualquier tamaño.
export function Rombo({ size = 32, className, color = "currentColor" }: { size?: number; className?: string; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" stroke={color} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round">
      <path d="M50 5L95 50 50 95 5 50z" />
      <path d="M34 34c5.500 4 10.500 4 16 0s10.500-4 16 0" />
      <path d="M22 50c9 6 18.500 6 28 0s19-6 28 0" />
      <path d="M34 66c5.500 4 10.500 4 16 0s10.500-4 16 0" />
    </svg>
  );
}

// Superficie de agua: franja decorativa para encabezados.
export function Olas({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 62C150 22 300 22 450 58s300 36 450 0 220-30 300-14v76H0z" fill="#0093A5" opacity="0.35" />
      <path d="M0 82c170-34 330-26 480 0s320 28 470 0 190-22 250-12v50H0z" fill="#0093A5" opacity="0.55" />
      <path d="M0 101c200-24 380-14 560 2s360 12 640-8v25H0z" fill="#D3D200" />
    </svg>
  );
}
