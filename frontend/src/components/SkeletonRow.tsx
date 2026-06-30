// Skeleton loading row used in the candidate table while data is fetching
export function SkeletonRow({ cols = 6 }: { cols?: number }) {
  return (
    <tr className="border-b border-border animate-pulse">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-4">
          <div className="h-4 bg-secondary rounded w-full max-w-[120px]" />
        </td>
      ))}
    </tr>
  );
}

// Generic skeleton block used for cards and detail sections
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-secondary rounded ${className}`} />;
}
