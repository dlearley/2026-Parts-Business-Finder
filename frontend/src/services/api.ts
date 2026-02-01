import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: `${API_BASE_URL}/api/v1`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for authentication
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('auth_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          // Handle unauthorized access
          localStorage.removeItem('auth_token');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // Natural Language Query (NLQ) Search
  async searchWithNLQ(query: string, sessionId?: string, conversationTurn = 1) {
    const response = await this.api.post('/nlq/search', {
      query,
      session_id: sessionId,
      conversation_turn: conversationTurn,
    });
    return response.data;
  }

  async getSearchResults(queryId: string) {
    const response = await this.api.get(`/nlq/search/${queryId}`);
    return response.data;
  }

  async submitSearchFeedback(queryId: string, feedback: any) {
    const response = await this.api.post(`/nlq/search/${queryId}/feedback`, feedback);
    return response.data;
  }

  async getQuerySuggestions(partialQuery: string, limit = 10) {
    const response = await this.api.get('/nlq/suggestions', {
      params: { partial_query: partialQuery, limit },
    });
    return response.data;
  }

  async getNLQAnalytics(timeRange = '7d') {
    const response = await this.api.get('/nlq/analytics', {
      params: { time_range: timeRange },
    });
    return response.data;
  }

  // Image Search
  async searchByImage(file: File, userId?: string, maxResults = 5) {
    const formData = new FormData();
    formData.append('file', file);
    if (userId) formData.append('user_id', userId);
    if (maxResults) formData.append('max_results', maxResults.toString());

    const response = await this.api.post('/image/search', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async searchByBase64Image(imageData: string, filename?: string) {
    const response = await this.api.post('/image/search/base64', {
      image_base64: imageData,
      filename,
    });
    return response.data;
  }

  async extractTextFromImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.api.post('/image/extract-text', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async getImageSearchResults(searchId: string) {
    const response = await this.api.get(`/image/search/${searchId}`);
    return response.data;
  }

  async deleteImageSearch(searchId: string) {
    const response = await this.api.delete(`/image/search/${searchId}`);
    return response.data;
  }

  async validateImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.api.post('/image/validate', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  // Recommendations
  async getRecommendations(params: {
    userId?: string;
    currentPartId?: string;
    sessionId?: string;
    numRecommendations?: number;
    recommendationType?: string;
  }) {
    const response = await this.api.get('/recommendations/', { params });
    return response.data;
  }

  async submitRecommendationFeedback(feedbackData: {
    userId?: string;
    partId: string;
    rating?: number;
    clicked?: boolean;
    converted?: boolean;
  }) {
    const response = await this.api.post('/recommendations/feedback', feedbackData);
    return response.data;
  }

  async getSimilarItems(partId: string, similarityType?: string, limit = 10) {
    const response = await this.api.get(`/recommendations/similar/${partId}`, {
      params: { similarity_type: similarityType, limit },
    });
    return response.data;
  }

  async getTrendingRecommendations(category?: string, limit = 10) {
    const response = await this.api.get('/recommendations/trending', {
      params: { category, limit },
    });
    return response.data;
  }

  async getUserRecommendationHistory(userId: string, limit = 20) {
    const response = await this.api.get(`/recommendations/user/${userId}/history`, {
      params: { limit },
    });
    return response.data;
  }

  async trainRecommendationModel(trainingData?: any) {
    const response = await this.api.post('/recommendations/train', trainingData);
    return response.data;
  }

  async getRecommendationMetrics() {
    const response = await this.api.get('/recommendations/metrics');
    return response.data;
  }

  // Chatbot
  async sendChatMessage(messageData: {
    message: string;
    conversationId?: string;
  }) {
    const response = await this.api.post('/chatbot/message', messageData);
    return response.data;
  }

  async getConversationHistory(conversationId: string, limit = 50) {
    const response = await this.api.get(`/chatbot/conversation/${conversationId}`, {
      params: { limit },
    });
    return response.data;
  }

  async endConversation(
    conversationId: string,
    satisfactionRating?: number
  ) {
    const response = await this.api.post(`/chatbot/conversation/${conversationId}/end`, {
      satisfaction_rating: satisfactionRating,
    });
    return response.data;
  }

  async escalateToHuman(escalationData: {
    conversationId: string;
    reason?: string;
  }) {
    const response = await this.api.post('/chatbot/escalate', escalationData);
    return response.data;
  }

  async listConversations(params: {
    userId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }) {
    const response = await this.api.get('/chatbot/conversations', { params });
    return response.data;
  }

  async getChatbotAnalytics(timeRange = '7d') {
    const response = await this.api.get('/chatbot/analytics', {
      params: { time_range: timeRange },
    });
    return response.data;
  }

  async testChatbotResponse(testData: {
    message: string;
    expectedIntent?: string;
  }) {
    const response = await this.api.post('/chatbot/test', testData);
    return response.data;
  }

  // Parts Similarity
  async getSimilarParts(params: {
    partId: string;
    similarityType?: string;
    limit?: number;
    minConfidence?: number;
  }) {
    const response = await this.api.get(`/similarity/similar/${params.partId}`, {
      params: {
        similarity_type: params.similarityType,
        limit: params.limit,
        min_confidence: params.minConfidence,
      },
    });
    return response.data;
  }

  async compareParts(partA: any, partB: any) {
    const response = await this.api.post('/similarity/compare', {
      part_a: partA,
      part_b: partB,
    });
    return response.data;
  }

  async checkCompatibility(params: {
    partAId: string;
    partBId: string;
    partsDatabase?: any[];
  }) {
    const response = await this.api.post('/similarity/compatibility', {
      part_a_id: params.partAId,
      part_b_id: params.partBId,
      parts_database: params.partsDatabase,
    });
    return response.data;
  }

  async getCompatibilityNetwork(
    partId: string,
    maxDepth = 2,
    limit = 20
  ) {
    const response = await this.api.get(`/similarity/compatibility-network/${partId}`, {
      params: { max_depth: maxDepth, limit },
    });
    return response.data;
  }

  async getRelationshipTypes() {
    const response = await this.api.get('/similarity/relationship-types');
    return response.data;
  }

  async buildRelationshipGraph(
    partsDatabase: any[],
    similarityThreshold = 0.6
  ) {
    const response = await this.api.post('/similarity/build-graph', {
      parts_database: partsDatabase,
      similarity_threshold: similarityThreshold,
    });
    return response.data;
  }

  async createRelationship(relationshipData: {
    partAId: string;
    partBId: string;
    similarityType: string;
    similarityScore?: number;
    confidenceScore?: number;
    explanation?: string;
    isVerified?: boolean;
  }) {
    const response = await this.api.post('/similarity/relationship', relationshipData);
    return response.data;
  }

  async getPartRelationships(
    partId: string,
    relationshipType?: string,
    limit = 20
  ) {
    const response = await this.api.get(`/similarity/relationships/${partId}`, {
      params: { relationship_type: relationshipType, limit },
    });
    return response.data;
  }

  async getSimilarityAnalytics(timeRange = '30d') {
    const response = await this.api.get('/similarity/analytics', {
      params: { time_range: timeRange },
    });
    return response.data;
  }

  // Health checks
  async getHealthCheck() {
    const response = await this.api.get('/health');
    return response.data;
  }

  async getNLQHealth() {
    const response = await this.api.get('/nlq/health');
    return response.data;
  }

  async getImageSearchHealth() {
    const response = await this.api.get('/image/health');
    return response.data;
  }

  async getRecommendationHealth() {
    const response = await this.api.get('/recommendations/health');
    return response.data;
  }

  async getChatbotHealth() {
    const response = await this.api.get('/chatbot/health');
    return response.data;
  }

  async getSimilarityHealth() {
    const response = await this.api.get('/similarity/health');
    return response.data;
  }

  // General API utilities
  async get<T = any>(url: string, config?: AxiosRequestConfig) {
    const response = await this.api.get<T>(url, config);
    return response.data;
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig) {
    const response = await this.api.post<T>(url, data, config);
    return response.data;
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig) {
    const response = await this.api.put<T>(url, data, config);
    return response.data;
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig) {
    const response = await this.api.delete<T>(url, config);
    return response.data;
  }

  // File upload utility
  async uploadFile(
    url: string,
    file: File,
    onProgress?: (progress: number) => void
  ) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.api.post(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(progress);
        }
      },
    });

    return response.data;
  }
}

// Export singleton instance
export const apiService = new ApiService();
export default apiService;