import React, { useId } from 'react';
import type { ShirtSilhouette } from '../types';

interface ShirtPreviewProps {
  silhouette: ShirtSilhouette;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  side?: 'front' | 'back';
  customName?: string;
  customNumber?: string;
  customSubtitle?: string;
  className?: string;
}

export const CrownIcon: React.FC<{ color?: string; className?: string }> = ({
  color = 'currentColor',
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 36 26" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 21L2 7L11 14L18 3L25 14L34 7L32 21H4Z"
      stroke={color}
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M5 24H31" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="18" cy="2.5" r="1.5" fill={color} />
    <circle cx="2" cy="6.5" r="1.4" fill={color} />
    <circle cx="34" cy="6.5" r="1.4" fill={color} />
  </svg>
);

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}

export const ShirtPreview: React.FC<ShirtPreviewProps> = ({
  silhouette,
  primaryColor,
  secondaryColor,
  accentColor,
  side = 'front',
  customName,
  customNumber,
  customSubtitle,
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/:/g, '');
  const isHoodie = silhouette === 'hoodie-club';
  const isPolo =
    silhouette === 'polo-slash' ||
    silhouette === 'polo-classic' ||
    silhouette === 'polo-stripe' ||
    silhouette === 'polo-varsity';
  const isVNeck = silhouette === 'jersey-esport';
  const isOversize = silhouette === 'tshirt-oversize';

  const lightBody = isLightHex(primaryColor);
  const inkColor = lightBody ? '#111215' : '#FFFFFF';
  const seamColor = lightBody ? 'rgba(17,18,21,0.16)' : 'rgba(255,255,255,0.16)';

  // Garment torso + sleeves path
  const bodyPath = isHoodie
    ? 'M86 58 C100 50, 140 50, 154 58 L196 78 L222 162 L192 174 L178 122 L176 238 C176 244, 172 248, 166 248 L74 248 C68 248, 64 244, 64 238 L62 122 L48 174 L18 162 L44 78 Z'
    : isOversize
      ? 'M88 46 C104 54, 136 54, 152 46 L194 64 L224 128 L188 142 L174 106 L172 244 C172 248, 168 250, 163 250 L77 250 C72 250, 68 248, 68 244 L66 106 L52 142 L16 128 L46 64 Z'
      : 'M90 46 C106 54, 134 54, 150 46 L190 62 L218 118 L184 132 L172 98 L170 242 C170 247, 166 250, 161 250 L79 250 C74 250, 70 247, 70 242 L68 98 L56 132 L22 118 L50 62 Z';

  return (
    <svg
      viewBox="0 0 240 270"
      className={className}
      role="img"
      aria-label={`แบบเสื้อ ${silhouette} ด้าน${side === 'front' ? 'หน้า' : 'หลัง'}`}
    >
      <defs>
        <clipPath id={`clip-${uid}`}>
          <path d={bodyPath} />
        </clipPath>
        <linearGradient id={`shade-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={lightBody ? '0.12' : '0.09'} />
          <stop offset="50%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity={lightBody ? '0.08' : '0.26'} />
        </linearGradient>
        <pattern id={`mesh-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
          <path
            d="M0 4 L4 0 L8 4 L4 8 Z"
            fill="none"
            stroke={inkColor}
            strokeOpacity="0.035"
            strokeWidth="0.6"
          />
        </pattern>
        <filter id={`drop-${uid}`} x="-10%" y="-10%" width="120%" height="125%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.14" />
        </filter>
      </defs>

      <g filter={`url(#drop-${uid})`}>
        {/* Base garment silhouette */}
        <path d={bodyPath} fill={primaryColor} />

        {/* Graphic patterns clipped to garment */}
        <g clipPath={`url(#clip-${uid})`}>
          {/* Subtle fabric micro-weave */}
          <rect x="0" y="0" width="240" height="270" fill={`url(#mesh-${uid})`} />

          {silhouette === 'polo-slash' && (
            <>
              {/* Upper shoulder dynamic slash */}
              <polygon points="15,52 94,108 82,118 10,72" fill={secondaryColor} />
              <polygon points="18,80 76,120 68,128 12,92" fill={accentColor} opacity="0.92" />
              <polygon points="168,52 225,84 218,96 164,62" fill={secondaryColor} />

              {/* Lower diagonal dynamic sweep */}
              <polygon points="56,142 184,232 178,255 50,168" fill={secondaryColor} />
              <polygon points="58,128 158,202 150,209 54,140" fill={accentColor} opacity="0.9" />
              <polygon points="62,178 148,244 134,254 56,192" fill={accentColor} opacity="0.78" />
              <polygon points="132,250 185,204 190,224 156,254" fill={secondaryColor} opacity="0.88" />
            </>
          )}

          {silhouette === 'polo-classic' && (
            <>
              {/* Subtle cuff stripes */}
              <polygon points="20,108 58,123 55,132 17,117" fill={secondaryColor} />
              <polygon points="220,108 182,123 185,132 223,117" fill={secondaryColor} />
              <polygon points="22,102 60,117 59,120 21,105" fill={accentColor} />
              <polygon points="218,102 180,117 181,120 219,105" fill={accentColor} />
            </>
          )}

          {silhouette === 'polo-stripe' && (
            <>
              {/* Side athletic panels */}
              <polygon points="64,95 85,105 83,252 62,252" fill={secondaryColor} />
              <polygon points="176,95 155,105 157,252 178,252" fill={secondaryColor} />
              <polygon points="85,105 89,107 87,252 83,252" fill={accentColor} />
              <polygon points="155,105 151,107 153,252 157,252" fill={accentColor} />
              {/* Shoulder piping */}
              <polygon points="48,60 88,46 90,52 50,66" fill={secondaryColor} />
              <polygon points="192,60 152,46 150,52 190,66" fill={secondaryColor} />
            </>
          )}

          {silhouette === 'polo-varsity' && (
            <>
              {/* Raglan sleeves */}
              <polygon points="16,120 50,60 94,46 72,110 56,136" fill={secondaryColor} />
              <polygon points="224,120 190,60 146,46 168,110 184,136" fill={secondaryColor} />
              {/* Collegiate chest stripe */}
              {side === 'front' && (
                <>
                  <rect x="66" y="128" width="108" height="10" fill={secondaryColor} />
                  <rect x="66" y="140" width="108" height="3" fill={accentColor} />
                </>
              )}
            </>
          )}

          {silhouette === 'tshirt-oversize' && (
            <>
              {/* Streetwear graphic bar & sleeve trim */}
              <polygon points="16,122 54,136 51,144 13,130" fill={secondaryColor} />
              <polygon points="224,122 186,136 189,144 227,130" fill={secondaryColor} />
              {side === 'back' && (
                <rect
                  x="86"
                  y="142"
                  width="68"
                  height="64"
                  rx="2"
                  fill={secondaryColor}
                  fillOpacity="0.16"
                  stroke={secondaryColor}
                  strokeWidth="1.5"
                />
              )}
            </>
          )}

          {silhouette === 'tshirt-minimal' && (
            <>
              {/* Clean minimal hem tag */}
              <rect x="76" y="238" width="14" height="5" rx="1" fill={secondaryColor} />
            </>
          )}

          {silhouette === 'jersey-esport' && (
            <>
              {/* Aerodynamic chevron speed pattern */}
              <polygon points="56,158 120,192 184,158 184,174 120,208 56,174" fill={secondaryColor} />
              <polygon points="56,184 120,218 184,184 184,191 120,225 56,191" fill={accentColor} opacity="0.85" />
              <polygon points="18,108 60,124 56,134 14,118" fill={secondaryColor} />
              <polygon points="222,108 180,124 184,134 226,118" fill={secondaryColor} />
            </>
          )}

          {silhouette === 'hoodie-club' && (
            <>
              {/* Sleeve racing stripes + ribbed bottom cuff */}
              <polygon points="16,150 50,164 47,174 13,160" fill={secondaryColor} />
              <polygon points="224,150 190,164 193,174 227,160" fill={secondaryColor} />
              <rect x="64" y="232" width="112" height="16" fill={primaryColor} />
              <line x1="64" y1="232" x2="176" y2="232" stroke={seamColor} strokeWidth="1" />
              {/* Kangaroo pocket on front */}
              {side === 'front' && (
                <path
                  d="M84 176 H156 L162 224 H78 Z"
                  fill={primaryColor}
                  stroke={seamColor}
                  strokeWidth="1.2"
                />
              )}
            </>
          )}

          {/* Sleeve cuffs for polo-slash */}
          {silhouette === 'polo-slash' && (
            <>
              <polygon points="20,111 58,125 55,134 17,120" fill={secondaryColor} />
              <polygon points="220,111 182,125 185,134 223,120" fill={secondaryColor} />
            </>
          )}

          {/* Lighting gradient overlay */}
          <rect x="0" y="0" width="240" height="270" fill={`url(#shade-${uid})`} />

          {/* Garment stitching & outline */}
          <path d={bodyPath} fill="none" stroke={seamColor} strokeWidth="1.4" />
        </g>

        {/* Necklines, Collars & Hoods */}
        {isPolo && (
          <g>
            {side === 'front' ? (
              <>
                {/* Inner back neck */}
                <path
                  d="M92 46 Q120 62 148 46 Q142 36 120 36 Q98 36 92 46 Z"
                  fill="#0B0C0E"
                  opacity="0.88"
                />
                {/* Placket */}
                <rect
                  x="114"
                  y="54"
                  width="12"
                  height="38"
                  rx="2"
                  fill={silhouette === 'polo-slash' ? secondaryColor : primaryColor}
                  stroke={seamColor}
                  strokeWidth="1"
                />
                <circle cx="120" cy="64" r="1.8" fill={accentColor} />
                <circle cx="120" cy="75" r="1.8" fill={accentColor} />
                <circle cx="120" cy="86" r="1.8" fill={accentColor} />
                {/* Left & Right Collar flaps */}
                <path
                  d="M90 45 L114 58 L106 69 L84 52 Z"
                  fill={primaryColor}
                  stroke={secondaryColor}
                  strokeWidth="1.2"
                />
                <path
                  d="M150 45 L126 58 L134 69 L156 52 Z"
                  fill={primaryColor}
                  stroke={secondaryColor}
                  strokeWidth="1.2"
                />
              </>
            ) : (
              /* Back collar */
              <path
                d="M88 46 Q120 55 152 46 L148 34 Q120 40 92 34 Z"
                fill={primaryColor}
                stroke={secondaryColor}
                strokeWidth="1.3"
              />
            )}
          </g>
        )}

        {!isPolo && !isHoodie && (
          <g>
            {side === 'front' ? (
              isVNeck ? (
                <path
                  d="M92 46 L120 72 L148 46"
                  fill="none"
                  stroke={secondaryColor}
                  strokeWidth="4.5"
                  strokeLinejoin="round"
                />
              ) : (
                <path
                  d="M92 46 Q120 68 148 46"
                  fill="none"
                  stroke={silhouette === 'tshirt-oversize' ? secondaryColor : seamColor}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              )
            ) : (
              <path
                d="M92 46 Q120 56 148 46"
                fill="none"
                stroke={seamColor}
                strokeWidth="4"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {isHoodie && (
          <g>
            {/* Hood structure */}
            <path
              d="M86 58 Q90 22 120 20 Q150 22 154 58 Q120 70 86 58 Z"
              fill={primaryColor}
              stroke={seamColor}
              strokeWidth="1.4"
            />
            {side === 'front' && (
              <>
                <path
                  d="M96 56 Q120 74 144 56 Q138 40 120 40 Q102 40 96 56 Z"
                  fill="#0B0C0E"
                  opacity="0.7"
                />
                {/* Drawstrings */}
                <line x1="112" y1="64" x2="112" y2="96" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
                <line x1="128" y1="64" x2="128" y2="96" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
              </>
            )}
          </g>
        )}

        {/* Front Branding */}
        {side === 'front' && (
          <g transform="translate(137, 84)">
            <path
              d="M2 10 L0.5 3 L5.5 6.5 L9 1 L12.5 6.5 L17.5 3 L16 10 H2 Z"
              fill="none"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <text
              x="9"
              y="17"
              textAnchor="middle"
              fill={inkColor}
              fontSize="4.6"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
              letterSpacing="0.4"
            >
              CROWNLINE
            </text>
          </g>
        )}

        {/* Back Branding + Custom Print */}
        {side === 'back' && (
          <g>
            {/* Center Crown */}
            <g transform="translate(107, 68)">
              <path
                d="M2 14 L0 4 L7 9 L13 1 L19 9 L26 4 L24 14 H2 Z"
                fill="none"
                stroke={accentColor}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
            <text
              x="120"
              y="97"
              textAnchor="middle"
              fill={inkColor}
              fontSize="10.5"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
              letterSpacing="0.7"
            >
              CROWN
              <tspan fill={secondaryColor}>LINE</tspan>
            </text>

            {/* Custom Name */}
            {customName && (
              <text
                x="120"
                y="115"
                textAnchor="middle"
                fill={inkColor}
                fontSize="8.5"
                fontWeight="700"
                fontFamily="Outfit, Noto Sans Thai, sans-serif"
                letterSpacing="0.9"
              >
                {customName.toUpperCase()}
              </text>
            )}

            {/* Custom Number */}
            {customNumber && (
              <text
                x="120"
                y="148"
                textAnchor="middle"
                fill={secondaryColor}
                fontSize="26"
                fontWeight="800"
                fontFamily="Outfit, sans-serif"
                fontStyle="italic"
              >
                {customNumber}
              </text>
            )}

            {/* Custom Subtitle / Class */}
            {customSubtitle && (
              <text
                x="120"
                y={customNumber ? '164' : '132'}
                textAnchor="middle"
                fill={inkColor}
                opacity="0.9"
                fontSize="8"
                fontWeight="600"
                fontFamily="Outfit, Noto Sans Thai, sans-serif"
                letterSpacing="0.6"
              >
                {customSubtitle}
              </text>
            )}
          </g>
        )}
      </g>
    </svg>
  );
};
