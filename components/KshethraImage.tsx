"use client";

import React, { useState } from "react";

interface KshethraImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const KshethraImage: React.FC<KshethraImageProps> = ({
  src,
  alt,
  className = "",
}) => {
  const [imgSrc, setImgSrc] = useState(src);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imgSrc !== "/images/ramayana-bg.jpg") {
          setImgSrc("/images/ramayana-bg.jpg");
        }
      }}
      className={className}
    />
  );
};
