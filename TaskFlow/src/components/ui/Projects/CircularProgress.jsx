import React, { useEffect, useState } from "react";

export default function CircularProgress({
  percent = 0,
  size = 100,          
  strokeWidth = 4,    
  color = "#3b82f6",
  bgColor = "#e5e7eb",
  animationDuration = 500
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let start = null;
    const initial = progress;

    const animate = (timestamp) => {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;
      const progressPercent = initial + (percent - initial) * Math.min(elapsed / animationDuration, 1);
      setProgress(progressPercent);
      if (elapsed < animationDuration) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [percent, animationDuration]);

  const offset = circumference * (1 - progress / 100);

  return (
    <svg width={size} height={size}>
      {/* Background Circle */}
      <circle
        stroke={bgColor}
        fill="transparent"
        strokeWidth={strokeWidth}
        r={radius}
        cx={size / 2}
        cy={size / 2}
        shapeRendering="geometricPrecision"
      />
      {/* Progress Circle */}
      <circle
        stroke={color}
        fill="transparent"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        r={radius}
        cx={size / 2}
        cy={size / 2}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{
          transition: `stroke-dashoffset ${animationDuration}ms ease-out`,
          shapeRendering: "geometricPrecision",
        }}
      />
      {/* Percentage Text */}
      <text
        x="50%"
        y="50%"
        dominantBaseline="middle"
        textAnchor="middle"
        fontSize={size * 0.25} 
        fontWeight="bold"
        fill="#111827"
      >
        {Math.round(progress)}%
      </text>
    </svg>
  );
}
