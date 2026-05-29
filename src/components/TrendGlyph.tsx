/** Small multi-color sparkline glyph used as the app mark. */
export default function TrendGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden
    >
      <polyline
        points="2,17 7,9 12,13 17,5 24,11"
        stroke="#e6007e"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="2,22 8,19 13,21 19,16 24,20"
        stroke="#1b9ce6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.85"
      />
    </svg>
  );
}
