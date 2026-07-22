export default function Card({
  children,
  className = "",
  hoverable = false,
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  padded?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border border-border bg-card transition-colors duration-150 ${
        padded ? "p-5" : ""
      } ${hoverable ? "hover:bg-hover hover:border-border-strong" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
