import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  MagnifyingGlassIcon, 
  PhotoIcon, 
  SparklesIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import apiService from '../services/api';
import type { ParsedQuery, SearchResult } from '../types';

interface SearchFormData {
  query: string;
}

const IntelligentSearch: React.FC = () => {
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [parsedQuery, setParsedQuery] = useState<ParsedQuery | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const { register, handleSubmit, watch, setValue } = useForm<SearchFormData>({
    defaultValues: { query: '' }
  });

  const query = watch('query');

  // NLQ Search mutation
  const nlqSearchMutation = useMutation({
    mutationFn: async (searchQuery: string) => {
      return await apiService.searchWithNLQ(searchQuery);
    },
    onSuccess: (data) => {
      setParsedQuery(data.parsed_query);
      setSearchResults(data.search_results || []);
      setIsSearching(false);
      
      // Show confidence feedback
      if (data.parsed_query.confidence_score > 0.8) {
        toast.success(`High confidence match (${(data.parsed_query.confidence_score * 100).toFixed(0)}%)`);
      } else if (data.parsed_query.confidence_score > 0.6) {
        toast(`Moderate confidence match (${(data.parsed_query.confidence_score * 100).toFixed(0)}%)`, {
          icon: 'ℹ️'
        });
      } else {
        toast('Low confidence - try refining your query', { icon: '⚠️' });
      }
    },
    onError: (error: any) => {
      setIsSearching(false);
      toast.error(error.response?.data?.detail || 'Search failed');
    }
  });

  const onSubmit = async (data: SearchFormData) => {
    if (!data.query.trim()) return;
    
    setIsSearching(true);
    nlqSearchMutation.mutate(data.query);
  };

  // Auto-suggestions (simplified implementation)
  const suggestions = [
    'Arduino microcontroller 5V',
    'Raspberry Pi 4GB RAM',
    'ESP32 WiFi module',
    'LED strips 12V',
    'sensor temperature humidity',
    'relay 24V control',
    'capacitor 10µF electrolytic'
  ];

  const filteredSuggestions = suggestions.filter(s => 
    s.toLowerCase().includes(query.toLowerCase()) && s !== query
  );

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          AI-Powered Parts Search
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Search for electronic parts using natural language. Ask questions like 
          "relay switches with 5V input" or "Arduino alternatives under $30"
        </p>
      </div>

      {/* Search Form */}
      <div className="max-w-4xl mx-auto">
        <form onSubmit={handleSubmit(onSubmit)} className="relative">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <MagnifyingGlassIcon className="h-6 w-6 text-gray-400" />
            </div>
            
            <input
              {...register('query', { required: true })}
              type="text"
              placeholder="Ask me anything about electronic parts..."
              className="block w-full pl-12 pr-32 py-4 text-lg border border-gray-300 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={isSearching}
            />
            
            <div className="absolute inset-y-0 right-0 flex items-center space-x-2 pr-4">
              <button
                type="button"
                className="p-2 text-gray-400 hover:text-blue-500 transition-colors"
                title="Image Search"
              >
                <PhotoIcon className="h-6 w-6" />
              </button>
              
              <button
                type="submit"
                disabled={isSearching || !query.trim()}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
              >
                {isSearching ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-5 w-5" />
                    <span>Search</span>
                  </>
                )}
              </button>
            </div>
          </div>
          
          {/* Suggestions */}
          {filteredSuggestions.length > 0 && query && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
              <div className="p-2">
                <p className="text-sm text-gray-500 mb-2">Suggestions:</p>
                <div className="space-y-1">
                  {filteredSuggestions.slice(0, 5).map((suggestion, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setValue('query', suggestion)}
                      className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Query Analysis */}
      {parsedQuery && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-4xl mx-auto bg-white rounded-lg shadow p-6"
        >
          <div className="flex items-center space-x-2 mb-4">
            <SparklesIcon className="h-5 w-5 text-blue-500" />
            <h3 className="text-lg font-semibold">Query Analysis</h3>
            <div className="ml-auto flex items-center space-x-2">
              <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
                parsedQuery.confidence_score > 0.8 ? 'bg-green-100 text-green-800' :
                parsedQuery.confidence_score > 0.6 ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {parsedQuery.confidence_score > 0.8 ? (
                  <CheckCircleIcon className="h-4 w-4" />
                ) : (
                  <ExclamationTriangleIcon className="h-4 w-4" />
                )}
                <span>{Math.round(parsedQuery.confidence_score * 100)}% confidence</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Intent */}
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Detected Intent</h4>
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm font-medium text-blue-900">
                  {parsedQuery.intent.intent.replace('_', ' ').toUpperCase()}
                </p>
                {parsedQuery.intent.sub_intent && (
                  <p className="text-xs text-blue-700 mt-1">
                    Sub-intent: {parsedQuery.intent.sub_intent.replace('_', ' ')}
                  </p>
                )}
              </div>
            </div>

            {/* Entities */}
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Extracted Entities</h4>
              <div className="space-y-2">
                {parsedQuery.entities.map((entity, index) => (
                  <div key={index} className="flex items-center space-x-2 text-sm">
                    <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                      {entity.type}
                    </span>
                    <span className="text-gray-600">{entity.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Suggestions */}
          {parsedQuery.suggestions.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Suggestions</h4>
              <div className="space-y-1">
                {parsedQuery.suggestions.map((suggestion, index) => (
                  <p key={index} className="text-sm text-gray-600">
                    • {suggestion}
                  </p>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Search Results */}
      {searchResults.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-4xl mx-auto"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Search Results ({searchResults.length})
            </h3>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <ClockIcon className="h-4 w-4" />
              <span>Found in {parsedQuery?.processing_time_ms}ms</span>
            </div>
          </div>

          <div className="space-y-4">
            {searchResults.map((result, index) => (
              <motion.div
                key={result.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white p-6 rounded-lg shadow border hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900 mb-2">
                      {result.name}
                    </h4>
                    {result.description && (
                      <p className="text-gray-600 mb-3 line-clamp-2">
                        {result.description}
                      </p>
                    )}
                    
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                      <span className="flex items-center space-x-1">
                        <span className="font-medium">Manufacturer:</span>
                        <span>{result.manufacturer}</span>
                      </span>
                      {result.part_number && (
                        <span className="flex items-center space-x-1">
                          <span className="font-medium">Part #:</span>
                          <span>{result.part_number}</span>
                        </span>
                      )}
                      <span className="flex items-center space-x-1">
                        <span className="font-medium">Category:</span>
                        <span>{result.category}</span>
                      </span>
                    </div>
                  </div>
                  
                  <div className="text-right ml-6">
                    <div className="text-2xl font-bold text-gray-900">
                      ${result.price.toFixed(2)}
                    </div>
                    <div className="text-sm text-gray-500">
                      {result.currency}
                    </div>
                    <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium mt-2 ${
                      result.availability === 'in_stock' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {result.availability === 'in_stock' ? 'In Stock' : 'Limited'}
                    </div>
                  </div>
                </div>
                
                {result.explanation && (
                  <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                      <span className="font-medium">Why this match:</span> {result.explanation}
                    </p>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Empty State */}
      {!isSearching && searchResults.length === 0 && (
        <div className="max-w-4xl mx-auto text-center py-12">
          <MagnifyingGlassIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Start searching</h3>
          <p className="mt-1 text-sm text-gray-500">
            Ask me anything about electronic parts using natural language
          </p>
        </div>
      )}
    </div>
  );
};

export default IntelligentSearch;