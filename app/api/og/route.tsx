import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Get parameters from query string
    const title = searchParams.get('title') || 'Daily Devotional';
    const scripture = searchParams.get('scripture') || '';
    const date = searchParams.get('date') || '';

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
              border: '1px solid rgba(201, 169, 110, 0.15)',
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
                stroke="#c9a96e"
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
                color: '#c9a96e',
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
                color: '#f0e8d8',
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
                  color: '#c9a96e',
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
              borderTop: '1px solid rgba(201, 169, 110, 0.1)',
              paddingTop: '20px',
            }}
          >
            <span
              style={{
                fontFamily: 'sans-serif',
                fontSize: '10px',
                textTransform: 'uppercase',
                letterSpacing: '0.2em',
                color: '#6b6560',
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
                  color: '#8a7f72',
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
