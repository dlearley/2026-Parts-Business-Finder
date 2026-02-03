import React, { useState } from "react";

type WizardStep = "vehicle" | "preferences" | "results";

type WizardState = {
  vehicleType: string;
  make: string;
  model: string;
  categories: string[];
};

const RecommendationWizard: React.FC = () => {
  const [step, setStep] = useState<WizardStep>("vehicle");
  const [state, setState] = useState<WizardState>({
    vehicleType: "",
    make: "",
    model: "",
    categories: [],
  });

  const updateState = (updates: Partial<WizardState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  };

  const nextStep = () => {
    setStep((prev) => (prev === "vehicle" ? "preferences" : "results"));
  };

  return (
    <section className="recommendation-wizard">
      <h3>Find the right parts</h3>
      {step === "vehicle" && (
        <div className="recommendation-wizard__step">
          <label>
            Vehicle type
            <input
              value={state.vehicleType}
              onChange={(event) => updateState({ vehicleType: event.target.value })}
            />
          </label>
          <label>
            Make
            <input value={state.make} onChange={(event) => updateState({ make: event.target.value })} />
          </label>
          <label>
            Model
            <input value={state.model} onChange={(event) => updateState({ model: event.target.value })} />
          </label>
          <button type="button" onClick={nextStep}>
            Continue
          </button>
        </div>
      )}
      {step === "preferences" && (
        <div className="recommendation-wizard__step">
          <label>
            Favorite categories
            <input
              value={state.categories.join(", ")}
              onChange={(event) => updateState({ categories: event.target.value.split(",").map((value) => value.trim()) })}
            />
          </label>
          <button type="button" onClick={nextStep}>
            See recommendations
          </button>
        </div>
      )}
      {step === "results" && (
        <div className="recommendation-wizard__results">
          <h4>Recommended parts</h4>
          <p>
            We found parts for a {state.vehicleType} {state.make} {state.model}.
          </p>
          <ul>
            {state.categories.map((category) => (
              <li key={category}>{category} essentials</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default RecommendationWizard;
