import React from "react";

type Recommendation = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  confidence: number;
  reason?: string;
};

type RecommendationCarouselProps = {
  recommendations: Recommendation[];
  onPartClick: (partId: string) => void;
  onAddToCart: (partId: string) => void;
};

const formatConfidence = (confidence: number) => `${Math.round(confidence)}% match`;

const RecommendationCarousel: React.FC<RecommendationCarouselProps> = ({
  recommendations,
  onPartClick,
  onAddToCart,
}) => {
  return (
    <div className="recommendation-carousel">
      <div className="recommendation-carousel__track">
        {recommendations.map((rec) => (
          <div className="recommendation-card" key={rec.id}>
            <button className="recommendation-card__image" onClick={() => onPartClick(rec.id)}>
              {rec.imageUrl ? <img src={rec.imageUrl} alt={rec.name} /> : <div className="image-placeholder" />}
              <span className="confidence-badge">{formatConfidence(rec.confidence)}</span>
            </button>
            <div className="recommendation-card__content">
              <div className="recommendation-card__title">{rec.name}</div>
              <div className="recommendation-card__price">${rec.price.toFixed(2)}</div>
              <div className="recommendation-card__actions">
                <button type="button" onClick={() => onAddToCart(rec.id)}>
                  Add to cart
                </button>
                {rec.reason ? <span className="recommendation-card__reason">{rec.reason}</span> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RecommendationCarousel;
