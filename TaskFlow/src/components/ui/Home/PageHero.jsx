import React from "react";

export default function PageHero({ title, description }) {
  return (
    <div className="text-center mb-12 space-y-4">
      <h1 className="text-4xl sm:text-4xl font-semibold tracking-tight">
        {title}
      </h1>

      {description && (
        <>
          <p className="text-base sm:text-m text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>

          {/* Subtle divider */}
<div className="mx-auto mt-8 h-[2px] w-56 bg-muted-foreground/50" />

        </>
      )}
    </div>
  );
}
