interface SealProps {
  top?: string;
  main?: string;
  bottom?: string;
  className?: string;
}

/**
 * 受理戳記：朱紅雙圈印，蓋在回執與公文預覽上。
 */
export default function Seal({
  top = "開票監察",
  main = "受理",
  bottom = "EW 2027",
  className = "",
}: SealProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      role="img"
      aria-label={`${top}${main}戳記`}
    >
      <g fill="none" stroke="#C8102E" strokeLinecap="round">
        <circle cx="100" cy="100" r="92" strokeWidth="7" />
        <circle cx="100" cy="100" r="80" strokeWidth="2.5" />
      </g>
      <path
        d="M100 30 l6.6 13.6 15.2 2.2-11 10.8 2.6 15.2L100 62.6 86.6 71.8l2.6-15.2-11-10.8 15.2-2.2z"
        fill="#C8102E"
      />
      <text
        x="100"
        y="94"
        textAnchor="middle"
        fill="#C8102E"
        fontFamily="'Noto Serif TC', serif"
        fontWeight="700"
        fontSize="21"
        letterSpacing="4"
      >
        {top}
      </text>
      <text
        x="100"
        y="140"
        textAnchor="middle"
        fill="#C8102E"
        fontFamily="'Noto Serif TC', serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="6"
      >
        {main}
      </text>
      <text
        x="100"
        y="166"
        textAnchor="middle"
        fill="#C8102E"
        fontFamily="'IBM Plex Mono', monospace"
        fontSize="13"
        letterSpacing="5"
      >
        {bottom}
      </text>
    </svg>
  );
}
