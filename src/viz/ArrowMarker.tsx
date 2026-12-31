/** Đầu mũi tên cỡ cố định: cạnh được tô đậm thì mũi tên không phình theo. */
export function ArrowMarker({ id }: { id: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="1"
      refY="5"
      markerUnits="userSpaceOnUse"
      markerWidth="12"
      markerHeight="12"
      orient="auto"
    >
      <path className="arrow-head" d="M0 0L10 5L0 10z" />
    </marker>
  )
}
