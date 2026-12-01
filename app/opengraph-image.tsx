import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'TaskFlow - Project Management Platform';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #0b1220 0%, #162644 60%, #1d3a7a 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '80px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '32px',
          }}
        >
          <svg width="72" height="72" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="7" fill="#2261dd" />
            <path d="M9 10.5l5.5 5.5L9 21.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M16.5 10.5L22 16l-5.5 5.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontSize: '48px', fontWeight: 'bold', color: 'white' }}>
            TaskFlow
          </span>
        </div>
        <h1
          style={{
            fontSize: '56px',
            fontWeight: 'bold',
            color: 'white',
            textAlign: 'center',
            lineHeight: 1.2,
            margin: 0,
          }}
        >
          Ship Projects Faster, Together
        </h1>
        <p
          style={{
            fontSize: '24px',
            color: '#b4c2e0',
            textAlign: 'center',
            marginTop: '24px',
            maxWidth: '800px',
          }}
        >
          Plan work, track progress, and collaborate with your team in one platform
        </p>
        <div
          style={{
            display: 'flex',
            gap: '32px',
            marginTop: '48px',
            color: '#b4c2e0',
            fontSize: '18px',
          }}
        >
          <span>Tasks</span>
          <span style={{ color: '#4a5a80' }}>|</span>
          <span>Projects</span>
          <span style={{ color: '#4a5a80' }}>|</span>
          <span>Teams</span>
          <span style={{ color: '#4a5a80' }}>|</span>
          <span>Notes</span>
          <span style={{ color: '#4a5a80' }}>|</span>
          <span>Activity Logs</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
