type RecommendationPayload = {
  userId: string;
  recommendations: Array<{ partId: string; score: number; confidence: number }>;
};

type TrendingPayload = {
  segment: string;
  recommendations: Array<{ partId: string; score: number; confidence: number }>;
};

type ClientCallback<T> = (payload: T) => void;

export class RecommendationGateway {
  private personalizedSubscribers = new Map<string, ClientCallback<RecommendationPayload>>();
  private trendingSubscribers = new Map<string, ClientCallback<TrendingPayload>>();

  subscribePersonalized(userId: string, callback: ClientCallback<RecommendationPayload>): void {
    this.personalizedSubscribers.set(userId, callback);
  }

  subscribeTrending(segment: string, callback: ClientCallback<TrendingPayload>): void {
    this.trendingSubscribers.set(segment, callback);
  }

  emitPersonalized(payload: RecommendationPayload): void {
    const callback = this.personalizedSubscribers.get(payload.userId);
    if (callback) {
      callback(payload);
    }
  }

  emitTrending(payload: TrendingPayload): void {
    const callback = this.trendingSubscribers.get(payload.segment);
    if (callback) {
      callback(payload);
    }
  }
}
