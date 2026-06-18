import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

function formatColor(colorStr: string | null, defaultColor: string): string {
  if (!colorStr) return defaultColor;
  let clean = colorStr.trim();
  if (clean.startsWith('#')) return clean;
  if (/^[0-9A-Fa-f]{3,8}$/.test(clean)) {
    return `#${clean}`;
  }
  return clean;
}

function hexToRgba(hex: string, alpha: number): string {
  if (!hex.startsWith('#')) return hex;
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Get parameters from query string
    const title = searchParams.get('title') || 'Daily Devotional';
    const scripture = searchParams.get('scripture') || '';
    const date = searchParams.get('date') || '';

    // Get color parameters
    const rawTextColor = searchParams.get('textColor') || searchParams.get('color');
    const rawAccentColor = searchParams.get('accentColor') || searchParams.get('accent');

    const textColor = formatColor(rawTextColor, '#f0e8d8');
    const accentColor = formatColor(rawAccentColor, '#c9a96e');

    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0c0b09',
            backgroundImage: 'linear-gradient(to bottom right, #151310, #0c0b09)',
            border: '24px solid #111009',
            padding: '40px 80px',
            boxSizing: 'border-box',
            position: 'relative',
          }}
        >
          {/* Subtle gold inner border line */}
          <div
            style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              right: '20px',
              bottom: '20px',
              border: `1px solid ${hexToRgba(accentColor, 0.15)}`,
              pointerEvents: 'none',
            }}
          />

          {/* Cross Icon & Header */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginBottom: '30px',
            }}
          >
            {/* Simple SVG Cross */}
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" style={{ marginBottom: '12px' }}>
              <path
                d="M12 2v20M7 8h10"
                stroke={accentColor}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              style={{
                fontFamily: 'sans-serif',
                fontSize: '12px',
                fontWeight: '600',
                textTransform: 'uppercase',
                letterSpacing: '0.4em',
                color: accentColor,
              }}
            >
              LWNRA Devotionals
            </span>
          </div>

          {/* Title */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              textAlign: 'center',
              marginBottom: '20px',
              maxWidth: '900px',
            }}
          >
            <h1
              style={{
                fontFamily: 'Georgia, serif',
                fontSize: '52px',
                fontWeight: 'normal',
                fontStyle: 'italic',
                color: textColor,
                lineHeight: '1.2',
                margin: 0,
              }}
            >
              {title}
            </h1>
          </div>

          {/* Scripture Citation */}
          {scripture && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                marginBottom: '40px',
              }}
            >
              <span
                style={{
                  fontFamily: 'Georgia, serif',
                  fontSize: '22px',
                  color: accentColor,
                  opacity: 0.9,
                }}
              >
                {scripture}
              </span>
            </div>
          )}

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              marginTop: 'auto',
              borderTop: `1px solid ${hexToRgba(accentColor, 0.1)}`,
              paddingTop: '20px',
            }}
          >
            <span
              style={{
                fontFamily: 'sans-serif',
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.2em',
                color: hexToRgba(textColor, 0.45),
              }}
            >
              Living Word NRA · Daily Word
            </span>
            {date && (
              <span
                style={{
                  fontFamily: 'sans-serif',
                  fontSize: '10px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.15em',
                  color: hexToRgba(textColor, 0.6),
                }}
              >
                {date}
              </span>
            )}
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch (e: any) {
    return new Response(`Failed to generate the image`, {
      status: 500,
    });
  }
}
