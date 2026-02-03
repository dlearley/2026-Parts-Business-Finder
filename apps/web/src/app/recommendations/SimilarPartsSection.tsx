import React from "react";

type SimilarPart = {
  id: string;
  name: string;
  price: number;
  qualityScore: number;
  type: "OEM" | "Aftermarket";
};

type SimilarPartsSectionProps = {
  parts: SimilarPart[];
  onSelect: (partId: string) => void;
};

const SimilarPartsSection: React.FC<SimilarPartsSectionProps> = ({ parts, onSelect }) => {
  return (
    <section className="similar-parts">
      <h3>Similar parts</h3>
      <div className="similar-parts__list">
        {parts.map((part) => (
          <button key={part.id} className="similar-parts__item" onClick={() => onSelect(part.id)}>
            <div className="similar-parts__name">{part.name}</div>
            <div className="similar-parts__meta">
              <span>{part.type}</span>
              <span>${part.price.toFixed(2)}</span>
              <span>Quality {part.qualityScore}/10</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

export default SimilarPartsSection;
