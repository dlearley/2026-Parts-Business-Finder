import React, { useState } from "react";

type RecommendationBannerProps = {
  message: string;
  onDismiss: () => void;
};

const RecommendationBanner: React.FC<RecommendationBannerProps> = ({ message, onDismiss }) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss();
  };

  return (
    <div className="recommendation-banner">
      <span>{message}</span>
      <button type="button" onClick={handleDismiss}>
        Dismiss
      </button>
    </div>
  );
};

export default RecommendationBanner;
