// ONE NUMBER on a dashboard. A good first reusable component to study.
import Icon from "./Icon";

// One number on a dashboard: a big value, a label and an icon.
function StatCard({ label, value, icon, hint }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className="rounded-lg bg-(--accent-50) p-3 text-(--accent-700)">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className="break-words text-xl font-extrabold leading-tight">{value}</p>
        <p className="truncate text-sm text-stone-500">{label}</p>
        {hint && <p className="truncate text-xs text-stone-400">{hint}</p>}
      </div>
    </div>
  );
}

export default StatCard;
