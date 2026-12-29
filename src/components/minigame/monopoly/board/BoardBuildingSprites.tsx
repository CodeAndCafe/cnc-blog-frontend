import React from 'react';

export interface BoardBuildingSpritesProps {
  houses: number;
  hotel: boolean;
  orientation?: 'horizontal' | 'vertical';
}

const IsometricHouseSvg: React.FC = () => (
  <svg
    className="mg-house-svg"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    {/* Contact shadow */}
    <ellipse cx="12" cy="21" rx="9" ry="2.2" fill="rgba(0,0,0,0.34)" />
    {/* Left emerald wall */}
    <polygon
      points="4,12 12,15.5 12,21 4,17.5"
      fill="#10B981"
      stroke="#064E3B"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Right deep jade wall */}
    <polygon
      points="12,15.5 20,12 20,17.5 12,21"
      fill="#047857"
      stroke="#064E3B"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Gabled ceramic tile roof */}
    <polygon
      points="12,4.5 21.5,11.2 12,15.2 2.5,11.2"
      fill="#34D399"
      stroke="#064E3B"
      strokeWidth="0.95"
      strokeLinejoin="round"
    />
    <polygon points="12,4.5 21.5,11.2 12,15.2" fill="#059669" opacity="0.58" />
    {/* Warm lantern window glint */}
    <polygon points="6.5,14.5 9.2,15.7 9.2,18.1 6.5,16.9" fill="#FEF08A" />
    <polygon points="15,15.6 17.5,14.5 17.5,16.8 15,17.9" fill="#FDE047" />
    {/* Gold ridge crest */}
    <line
      x1="12"
      y1="4.5"
      x2="12"
      y2="14.8"
      stroke="#F3D98B"
      strokeWidth="0.8"
      strokeOpacity="0.8"
    />
  </svg>
);

const IsometricHotelSvg: React.FC = () => (
  <svg
    className="mg-hotel-svg"
    viewBox="0 0 32 28"
    fill="none"
    aria-hidden="true"
  >
    {/* Contact shadow */}
    <ellipse cx="16" cy="24.5" rx="12.5" ry="2.6" fill="rgba(0,0,0,0.42)" />
    {/* Lower palace left facade */}
    <polygon
      points="4,13 16,18 16,24.5 4,19.5"
      fill="#DC2626"
      stroke="#7F1D1D"
      strokeWidth="0.95"
      strokeLinejoin="round"
    />
    {/* Lower palace right facade */}
    <polygon
      points="16,18 28,13 28,19.5 16,24.5"
      fill="#991B1B"
      stroke="#7F1D1D"
      strokeWidth="0.95"
      strokeLinejoin="round"
    />
    {/* Mid imperial gilded roof eave */}
    <polygon
      points="16,7.5 29.5,12.8 16,18.2 2.5,12.8"
      fill="#EF4444"
      stroke="#F3D98B"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    {/* Upper penthouse tower */}
    <polygon
      points="10,7.5 16,10.2 16,14.2 10,11.5"
      fill="#B91C1C"
      stroke="#7F1D1D"
      strokeWidth="0.8"
    />
    <polygon
      points="16,10.2 22,7.5 22,11.5 16,14.2"
      fill="#7F1D1D"
      stroke="#450A0A"
      strokeWidth="0.8"
    />
    {/* Top pagoda roof + golden spire */}
    <polygon
      points="16,3.5 23.5,7.4 16,10.4 8.5,7.4"
      fill="#F59E0B"
      stroke="#92400E"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <line
      x1="16"
      y1="1.2"
      x2="16"
      y2="4.2"
      stroke="#FEF08A"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="16" cy="1.5" r="1.2" fill="#FDE047" />
    {/* Warm illuminated windows */}
    <polygon points="7,16.2 9.5,17.3 9.5,19.4 7,18.3" fill="#FEF08A" />
    <polygon points="11.5,18.1 14,19.2 14,21.3 11.5,20.2" fill="#FEF08A" />
    <polygon points="18.2,19.1 20.6,18 20.6,20.1 18.2,21.2" fill="#FDE047" />
    <polygon points="22.6,17.2 25,16.1 25,18.2 22.6,19.3" fill="#FDE047" />
  </svg>
);

export const BoardBuildingSprites: React.FC<BoardBuildingSpritesProps> = ({
  houses,
  hotel,
  orientation = 'horizontal',
}) => {
  if (!hotel && houses <= 0) {
    return null;
  }

  const clampedHouses = Math.max(0, Math.min(4, Math.floor(houses)));

  return (
    <span
      className={`mg-buildings mg-buildings--${orientation} ${
        hotel ? 'mg-buildings--hotel' : ''
      }`}
      aria-label={hotel ? '1 Khách sạn' : `${clampedHouses} Nhà`}
    >
      {hotel ? (
        <IsometricHotelSvg />
      ) : (
        Array.from({ length: clampedHouses }, (_, idx) => (
          <IsometricHouseSvg key={idx} />
        ))
      )}
    </span>
  );
};
