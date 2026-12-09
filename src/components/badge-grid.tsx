type B = { id: string; name: string; description: string; metric: string; threshold: number };

export function BadgeGrid({ all, owned, metrics }: { all: B[]; owned: Set<string>; metrics?: Record<string, number> }) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {all.map((b) => {
        const has = owned.has(b.id);
        const prog = metrics && b.metric !== "class_star" ? Math.min(metrics[b.metric] ?? 0, b.threshold) : null;
        return (
          <div key={b.id} title={b.description} className={`flex flex-col items-center gap-1 text-center ${has ? "" : "opacity-45 grayscale"}`}>
            <div className="grid size-16 place-items-center bg-sun font-display text-xl font-extrabold text-night [clip-path:polygon(50%_0%,61%_8%,75%_6%,81%_19%,94%_25%,92%_39%,100%_50%,92%_61%,94%_75%,81%_81%,75%_94%,61%_92%,50%_100%,39%_92%,25%_94%,19%_81%,6%_75%,8%_61%,0%_50%,8%_39%,6%_25%,19%_19%,25%_6%,39%_8%)]">{b.name[0]}</div>
            <span className="text-xs font-bold leading-tight">{b.name}</span>
            {!has && prog !== null && <span className="text-[10px] text-muted-foreground">{prog}/{b.threshold}</span>}
          </div>
        );
      })}
    </div>
  );
}
