export function StarScore({ average, count }: { average: number; count: number }) {
  const filled = count === 0 ? 0 : Math.max(1, Math.min(5, Math.round(average)));
  const label = count === 0 ? "Sin valoraciones" : `${filled} de 5 estrellas, ${count} ${count === 1 ? "valoración" : "valoraciones"}`;
  return (
    <p className="flex items-center gap-1.5 text-sm" aria-label={label}>
      <span aria-hidden="true" className="tracking-tight">
        <span className="text-amber-500">{"★★★★★".slice(0, filled)}</span>
        <span className="text-muted-foreground/35">{"★★★★★".slice(filled)}</span>
      </span>
      <span className="text-muted-foreground">({count})</span>
    </p>
  );
}
