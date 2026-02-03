import React, { useEffect, useState } from "react";
import RecommendationCarousel from "./RecommendationCarousel";

type Recommendation = {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  confidence: number;
  reason?: string;
};

type RecommendationSection = {
  title: string;
  recommendations: Recommendation[];
};

const mockRecommendations = (label: string): Recommendation[] =>
  Array.from({ length: 6 }).map((_, index) => ({
    id: `${label}-${index}`,
    name: `${label} Part ${index + 1}`,
    price: 199 + index * 10,
    confidence: 70 + index,
    reason: "Based on your vehicle profile",
  }));

const PersonalizedDashboard: React.FC = () => {
  const [sections, setSections] = useState<RecommendationSection[]>([]);
  const [engagements, setEngagements] = useState(0);

  useEffect(() => {
    const initialSections = [
      { title: "Personalized for you", recommendations: mockRecommendations("Personalized") },
      { title: "Trending in your area", recommendations: mockRecommendations("Trending") },
      { title: "Frequently bought together", recommendations: mockRecommendations("Bundle") },
    ];
    setSections(initialSections);
  }, []);

  const handlePartClick = (partId: string) => {
    setEngagements((prev) => prev + 1);
    console.info("Recommendation clicked", partId);
  };

  const handleAddToCart = (partId: string) => {
    setEngagements((prev) => prev + 1);
    console.info("Add to cart", partId);
  };

  return (
    <section className="personalized-dashboard">
      <header className="personalized-dashboard__header">
        <h2>Recommended for you</h2>
        <span className="personalized-dashboard__engagement">Engagements: {engagements}</span>
      </header>
      {sections.map((section) => (
        <div className="personalized-dashboard__section" key={section.title}>
          <h3>{section.title}</h3>
          <RecommendationCarousel
            recommendations={section.recommendations}
            onPartClick={handlePartClick}
            onAddToCart={handleAddToCart}
          />
        </div>
      ))}
    </section>
  );
};

export default PersonalizedDashboard;
