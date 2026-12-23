/**
 * One of the character drawings from public/cast. Decorative: whatever it
 * shows is also said in text next to it, so it has an empty alt.
 */
export function Drawing({
  src,
  className,
  style,
}: {
  src: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    // next/image does not resize SVGs, so it would add nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" draggable={false} className={`max-w-none ${className ?? ""}`} style={style} />
  );
}
