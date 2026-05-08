const colors: Record<string, string> = {
  smoke: "bg-blue-100 text-blue-700 border-blue-200",
  regression: "bg-purple-100 text-purple-700 border-purple-200",
  edge: "bg-orange-100 text-orange-700 border-orange-200",
};

export function LabelBadge({ label }: { label: string }) {
  const cls = colors[label.toLowerCase()] ?? "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border mr-1 ${cls}`}>
      {label}
    </span>
  );
}
