export default function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm transition-colors duration-150 ${
        active ? "bg-accent-pill-bg text-accent-pill-text" : "border border-border text-text-secondary"
      }`}
    >
      {children}
    </button>
  );
}
