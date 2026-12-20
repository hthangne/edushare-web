import React from 'react';

export default function QrCodeSvg({ seed = 'momo' }) {
  // Deterministic crisp pattern slightly adapted per wallet
  const accentColor =
    seed === 'momo' ? '#0F172A' : seed === 'zalopay' ? '#0F172A' : '#0F172A';

  const cells = [
    [6, 0], [8, 0],
    [6, 1], [7, 1],
    [7, 2], [8, 2],
    [6, 4], [7, 4],
    [0, 6], [2, 6], [4, 6], [6, 6], [8, 6], [10, 6], [12, 6], [14, 6],
    [1, 7], [5, 7], [7, 7], [9, 7], [11, 7], [13, 7],
    [0, 8], [3, 8], [6, 8], [8, 8], [10, 8], [14, 8],
    [6, 9], [7, 9], [9, 9], [11, 9], [13, 9],
    [6, 10], [8, 10], [10, 10], [12, 10], [14, 10],
    [7, 11], [9, 11], [11, 11], [13, 11],
    [6, 12], [8, 12], [11, 12], [14, 12],
    [7, 13], [10, 13], [12, 13], [13, 13],
    [6, 14], [9, 14], [11, 14], [14, 14],
  ];

  // Slight visual tweak per wallet so QR visibly updates when switching wallets
  const extra =
    seed === 'zalopay'
      ? [[8, 4], [12, 8], [9, 12]]
      : seed === 'vnpay'
      ? [[7, 3], [12, 7], [10, 12]]
      : [[8, 3], [11, 8], [8, 13]];

  const allCells = [...cells, ...extra];

  return (
    <div className="bg-white p-3 rounded-2xl border border-slate-200/90 inline-block shadow-xs">
      <svg
        viewBox="0 0 15 15"
        className="w-[152px] h-[152px] sm:w-[164px] sm:h-[164px]"
        shapeRendering="crispEdges"
        aria-label={`Mã QR thanh toán ${seed}`}
      >
        <rect width="15" height="15" fill="#FFFFFF" />
        {/* Top-left finder */}
        <rect x="0" y="0" width="5" height="5" fill={accentColor} />
        <rect x="1" y="1" width="3" height="3" fill="#FFFFFF" />
        <rect x="2" y="2" width="1" height="1" fill={accentColor} />
        {/* Top-right finder */}
        <rect x="10" y="0" width="5" height="5" fill={accentColor} />
        <rect x="11" y="1" width="3" height="3" fill="#FFFFFF" />
        <rect x="12" y="2" width="1" height="1" fill={accentColor} />
        {/* Bottom-left finder */}
        <rect x="0" y="10" width="5" height="5" fill={accentColor} />
        <rect x="1" y="11" width="3" height="3" fill="#FFFFFF" />
        <rect x="2" y="12" width="1" height="1" fill={accentColor} />
        {/* Data modules */}
        {allCells.map(([x, y], idx) => (
          <rect key={idx} x={x} y={y} width="1" height="1" fill={accentColor} />
        ))}
      </svg>
    </div>
  );
}
