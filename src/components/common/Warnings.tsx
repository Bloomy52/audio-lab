export function Warnings({ items }: { items?: string[] }) {
  return items?.map((w, i) => (
    <p className="notice" key={i}>
      {w}
    </p>
  ));
}
