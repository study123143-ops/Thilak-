import React, { useState } from 'react';
import { Cpu } from 'lucide-react';

interface DeviceImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const DeviceImage: React.FC<DeviceImageProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full bg-[#EFEFEA] flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-12 h-12 rounded-xl border border-zinc-300 bg-white/80 flex items-center justify-center text-zinc-500 mb-3">
          <Cpu className="w-6 h-6 stroke-[1.5]" />
        </div>
        <span className="text-xs font-medium text-zinc-600 line-clamp-2 max-w-[20ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
