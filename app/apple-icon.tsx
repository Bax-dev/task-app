import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Same mark as BrandMark, full-bleed: iOS applies its own corner mask.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', background: '#2261dd', display: 'flex' }}>
        <svg width="180" height="180" viewBox="0 0 32 32">
          <path d="M9 10.5l5.5 5.5L9 21.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16.5 10.5L22 16l-5.5 5.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size
  );
}
