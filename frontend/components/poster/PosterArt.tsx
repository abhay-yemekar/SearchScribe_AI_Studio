/** A page under a magnifying glass, with the checked line highlighted. */
export default function PosterArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 640 560"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="500" cy="120" r="150" fill="#ffc727" />
      <rect y="430" width="640" height="130" fill="#17205c" />
      <g transform="rotate(-9 270 300)">
        <rect x="120" y="70" width="290" height="390" fill="#fff" />
        <rect x="154" y="112" width="196" height="26" fill="#17205c" />
        <path
          d="M154 166h222v12H154zM154 192h190v12H154zM154 276h222v12H154zM154 302h150v12H154z"
          fill="#b9e1ff"
        />
        <rect x="148" y="222" width="236" height="34" fill="#ffc727" />
        <rect x="154" y="233" width="214" height="12" fill="#17205c" />
        <rect x="154" y="340" width="104" height="82" fill="#ffc9dc" />
        <path d="M154 422l38-44 26 24 18-18 22 38z" fill="#d63312" />
      </g>
      <g transform="rotate(38 440 330)">
        <rect x="452" y="392" width="38" height="190" fill="#d63312" />
        <circle cx="471" cy="300" r="98" fill="none" stroke="#d63312" strokeWidth="30" />
        <circle cx="471" cy="300" r="84" fill="#fff" opacity="0.55" />
      </g>
      <path d="M30 470h170v44H30z" fill="#ffc9dc" />
      <path d="M200 470l34 22-34 22z" fill="#fff" />
      <path d="M222 484l12 8-12 8z" fill="#d63312" />
      <rect x="30" y="470" width="26" height="44" fill="#d63312" />
    </svg>
  );
}
