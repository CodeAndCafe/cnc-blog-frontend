import React, { useEffect, useRef } from 'react';

export interface BoardBuildingSpritesProps {
  houses: number;
  hotel: boolean;
  orientation?: 'horizontal' | 'vertical';
  reducedMotion?: boolean;
}

const IsometricHouseSvg: React.FC<{
  fresh: boolean;
  staggerIdx: number;
}> = React.memo(({ fresh, staggerIdx }) => (
  <svg
    className="mg-house-svg"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    data-fresh={fresh ? 'true' : undefined}
    style={
      fresh && staggerIdx > 0
        ? ({ animationDelay: `${staggerIdx * 55}ms` } as React.CSSProperties)
        : undefined
    }
  >
    {/* Baked directional ground shadow (zero CSS filter cost) */}
    <ellipse
      cx="12.6"
      cy="21.4"
      rx="9.4"
      ry="2.2"
      fill="rgba(10, 16, 12, 0.4)"
    />
    {/* Stone plinth base */}
    <polygon
      points="3.6,17.2 12,20.9 20.4,17.2 20.4,18.4 12,22 3.6,18.4"
      fill="#064E3B"
    />
    {/* Left sunlit emerald villa wall */}
    <polygon
      points="4,11.8 12,15.4 12,20.8 4,17.2"
      fill="#10B981"
      stroke="#064E3B"
      strokeWidth="0.85"
      strokeLinejoin="round"
    />
    {/* Right shaded deep-jade villa wall */}
    <polygon
      points="12,15.4 20,11.8 20,17.2 12,20.8"
      fill="#047857"
      stroke="#064E3B"
      strokeWidth="0.85"
      strokeLinejoin="round"
    />
    {/* Gabled ceramic tile roof */}
    <polygon
      points="12,4.2 21.8,11 12,15 2.2,11"
      fill="#34D399"
      stroke="#064E3B"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Shaded right roof slope */}
    <polygon points="12,4.2 21.8,11 12,15" fill="#059669" opacity="0.6" />
    {/* Subtle warm rooftop specular bevel */}
    <polygon points="12,4.6 5.2,9.8 12,12.4" fill="#A7F3D0" opacity="0.34" />
    {/* Warm glowing villa windows */}
    <polygon points="6.2,14.2 9.1,15.5 9.1,17.9 6.2,16.6" fill="#FEF08A" />
    <polygon points="14.9,15.4 17.6,14.2 17.6,16.6 14.9,17.8" fill="#FDE047" />
    {/* Brushed antique-gold ridge crest */}
    <line
      x1="12"
      y1="4.2"
      x2="12"
      y2="14.6"
      stroke="#F5DF94"
      strokeWidth="0.95"
      strokeLinecap="round"
    />
    <circle cx="12" cy="4.2" r="1" fill="#FEF08A" />
  </svg>
));

IsometricHouseSvg.displayName = 'IsometricHouseSvg';

const IsometricHotelSvg: React.FC<{ fresh: boolean }> = React.memo(
  ({ fresh }) => (
    <svg
      className="mg-hotel-svg"
      viewBox="0 0 32 28"
      fill="none"
      aria-hidden="true"
      data-fresh={fresh ? 'true' : undefined}
    >
      {/* Baked directional ground shadow (zero CSS filter cost) */}
      <ellipse
        cx="16.6"
        cy="24.8"
        rx="12.8"
        ry="2.6"
        fill="rgba(14, 8, 6, 0.46)"
      />
      {/* Carved marble & gold lower plinth */}
      <polygon
        points="3.6,19.4 16,24.6 28.4,19.4 28.4,20.7 16,25.9 3.6,20.7"
        fill="#7F1D1D"
      />
      {/* Lower grand palace left facade */}
      <polygon
        points="4,12.8 16,17.9 16,24.4 4,19.4"
        fill="#DC2626"
        stroke="#7F1D1D"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Lower grand palace right facade */}
      <polygon
        points="16,17.9 28,12.8 28,19.4 16,24.4"
        fill="#991B1B"
        stroke="#7F1D1D"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Mid imperial gilded roof eave */}
      <polygon
        points="16,7.4 29.6,12.7 16,18.1 2.4,12.7"
        fill="#EF4444"
        stroke="#F5DF94"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
      <polygon
        points="16,7.4 29.6,12.7 16,18.1"
        fill="#B91C1C"
        opacity="0.52"
      />
      {/* Upper penthouse tower */}
      <polygon
        points="10,7.5 16,10.2 16,14.2 10,11.5"
        fill="#B91C1C"
        stroke="#7F1D1D"
        strokeWidth="0.75"
      />
      <polygon
        points="16,10.2 22,7.5 22,11.5 16,14.2"
        fill="#7F1D1D"
        stroke="#450A0A"
        strokeWidth="0.75"
      />
      {/* Golden imperial pagoda roof + spire */}
      <polygon
        points="16,3.4 23.6,7.4 16,10.4 8.4,7.4"
        fill="#F59E0B"
        stroke="#92400E"
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      {/* Rooftop golden specular highlight */}
      <polygon points="16,3.7 10.6,7.1 16,9.2" fill="#FEF08A" opacity="0.58" />
      <line
        x1="16"
        y1="1.1"
        x2="16"
        y2="4.1"
        stroke="#FEF08A"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="16" cy="1.4" r="1.3" fill="#FEF08A" />
      {/* Warm illuminated palace windows */}
      <polygon points="6.8,16 9.4,17.1 9.4,19.3 6.8,18.2" fill="#FEF08A" />
      <polygon points="11.4,17.9 14,19 14,21.2 11.4,20.1" fill="#FEF08A" />
      <polygon points="18.1,19 20.6,17.9 20.6,20.1 18.1,21.2" fill="#FDE047" />
      <polygon points="22.6,17.1 25.1,16 25.1,18.2 22.6,19.3" fill="#FDE047" />
    </svg>
  ),
);

IsometricHotelSvg.displayName = 'IsometricHotelSvg';

export const BoardBuildingSprites: React.FC<BoardBuildingSpritesProps> =
  React.memo(({ houses, hotel, orientation = 'horizontal', reducedMotion }) => {
    const clampedHouses = Math.max(0, Math.min(4, Math.floor(houses)));

    // Track prior counts so ONLY newly built houses/hotels trigger drop-in pop-in
    const prevRef = useRef<{ houses: number; hotel: boolean } | null>(null);
    const buildGenRef = useRef<number>(0);

    const prev = prevRef.current;
    const isFreshHotel = Boolean(
      !reducedMotion && prev !== null && hotel && !prev.hotel,
    );
    const freshHouseFromIdx =
      !reducedMotion && prev !== null && !hotel && clampedHouses > prev.houses
        ? prev.houses
        : 99;

    if (
      prev !== null &&
      ((hotel && !prev.hotel) || (!hotel && clampedHouses > prev.houses))
    ) {
      buildGenRef.current += 1;
    }

    useEffect(() => {
      prevRef.current = { houses: clampedHouses, hotel };
    }, [clampedHouses, hotel]);

    if (!hotel && clampedHouses <= 0) {
      return null;
    }

    return (
      <span
        className={`mg-buildings mg-buildings--${orientation} ${
          hotel ? 'mg-buildings--hotel' : ''
        }`}
        aria-label={hotel ? '1 Khách sạn' : `${clampedHouses} Nhà`}
      >
        {hotel ? (
          <IsometricHotelSvg
            key={`hotel-${buildGenRef.current}`}
            fresh={isFreshHotel}
          />
        ) : (
          Array.from({ length: clampedHouses }, (_, idx) => {
            const isFresh = idx >= freshHouseFromIdx;
            return (
              <IsometricHouseSvg
                key={isFresh ? `h-${idx}-${buildGenRef.current}` : `h-${idx}`}
                fresh={isFresh}
                staggerIdx={isFresh ? idx - freshHouseFromIdx : 0}
              />
            );
          })
        )}
      </span>
    );
  });

BoardBuildingSprites.displayName = 'BoardBuildingSprites';
