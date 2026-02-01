"""
AI-Powered Customer Support Chatbot Service with Natural Language Understanding and Generation.
"""
from typing import Dict, List, Optional, Any, Tuple
import time
import re
import json
from datetime import datetime
from dataclasses import dataclass
from enum import Enum
import asyncio

import torch
import torch.nn as nn
from transformers import AutoTokenizer, AutoModelForSequenceClassification, AutoModelForCausalLM
from sentence_transformers import SentenceTransformer
from loguru import logger

@dataclass
class ChatMessage:
    """Represents a chat message."""
    message_id: str
    conversation_id: str
    user_id: Optional[str]
    content: str
    message_type: str  # 'user', 'bot', 'system'
    timestamp: datetime
    intent: Optional[str] = None
    entities: Optional[Dict[str, Any]] = None
    confidence: Optional[float] = None
    response: Optional[str] = None

@dataclass
class IntentClassification:
    """Result of intent classification."""
    intent: str
    confidence: float
    sub_intent: Optional[str] = None
    entities: Optional[Dict[str, Any]] = None

@dataclass
class ChatResponse:
    """Response from the chatbot."""
    response_text: str
    intent: str
    confidence: float
    entities: Optional[Dict[str, Any]]
    suggestions: List[str]
    escalation_needed: bool
    confidence_score: float

class ChatbotModel(nn.Module):
    """Simple neural network for intent classification."""
    
    def __init__(self, input_dim: int, num_intents: int, hidden_dim: int = 128):
        super(ChatbotModel, self).__init__()
        
        self.classifier = nn.Sequential(
            nn.Linear(input_dim, hidden_dim),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(hidden_dim, hidden_dim // 2),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(hidden_dim // 2, num_intents)
        )
    
    def forward(self, x):
        return self.classifier(x)

class SupportChatbot:
    """AI-powered customer support chatbot with NLU and NLG capabilities."""
    
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Chatbot using device: {self.device}")
        
        # Initialize models
        self._load_models()
        
        # Intent and entity patterns
        self._setup_intent_patterns()
        self._setup_entity_patterns()
        
        # Knowledge base
        self._setup_knowledge_base()
        
        # Conversation state
        self.conversations = {}
        self.user_sessions = {}
        
        # Performance tracking
        self.metrics = {
            'total_messages': 0,
            'escalation_rate': 0.0,
            'avg_response_time': 0.0,
            'user_satisfaction': 0.0
        }

    def _load_models(self):
        """Load pre-trained models for chatbot functionality."""
        try:
            # Load sentence transformer for semantic similarity
            self.sentence_model = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("Loaded sentence transformer for semantic understanding")
            
            # Try to load intent classification model
            try:
                self.intent_tokenizer = AutoTokenizer.from_pretrained("facebook/bart-large-mnli")
                self.intent_model = AutoModelForSequenceClassification.from_pretrained(
                    "facebook/bart-large-mnli"
                )
                self.intent_model.to(self.device)
                self.intent_model.eval()
                logger.info("Loaded BART model for intent classification")
            except:
                logger.warning("Could not load BART model, using pattern matching")
                self.intent_model = None
                self.intent_tokenizer = None
            
            # Try to load response generation model
            try:
                self.response_tokenizer = AutoTokenizer.from_pretrained("microsoft/DialoGPT-medium")
                self.response_model = AutoModelForCausalLM.from_pretrained(
                    "microsoft/DialoGPT-medium"
                )
                self.response_model.to(self.device)
                self.response_model.eval()
                logger.info("Loaded DialoGPT model for response generation")
            except:
                logger.warning("Could not load DialoGPT model, using template responses")
                self.response_model = None
                self.response_tokenizer = None
            
        except Exception as e:
            logger.error(f"Error loading models: {e}")
            self.sentence_model = None

    def _setup_intent_patterns(self):
        """Setup intent classification patterns for common support queries."""
        self.intent_patterns = {
            'return_policy': [
                r'\b(return|refund|exchange)\b',
                r'\b(how do i|process|policy)\b',
                r'\b(wrong item|damaged|defective)\b',
                r'\b(dead on arrival|DOA|not working)\b'
            ],
            'availability': [
                r'\b(in stock|available|stock)\b',
                r'\b(out of stock|back order|lead time)\b',
                r'\b(when will|delivery date|shipping)\b',
                r'\b(quantity|how many|bulk)\b'
            ],
            'pricing': [
                r'\b(price|cost|how much|quote)\b',
                r'\b(cheaper|expensive|discount|promotion)\b',
                r'\b(bulk pricing|volume discount|wholesale)\b',
                r'\b(comparison|competitor|best price)\b'
            ],
            'shipping': [
                r'\b(shipping|delivery|carrier)\b',
                r'\b(tracking|where is my order|status)\b',
                r'\b(address|wrong address|change)\b',
                r'\b(international|overnight|expedited)\b'
            ],
            'technical_specification': [
                r'\b(spec|specification|specs)\b',
                r'\b(datasheet|technical|manual)\b',
                r'\b(compatible|compatibility|works with)\b',
                r'\b(installation|how to|guide)\b'
            ],
            'account_management': [
                r'\b(account|profile|login|password)\b',
                r'\b(reset|forgot|change password)\b',
                r'\b(email|notification|preferences)\b',
                r'\b(history|orders|transactions)\b'
            ],
            'payment': [
                r'\b(payment|credit card|billing)\b',
                r'\b(invoice|receipt|tax|vat)\b',
                r'\b(methods|cards|accept|paypal)\b',
                r'\b(security|encrypted|protect)\b'
            ],
            'part_search': [
                r'\b(find|search|look for|need)\b',
                r'\b(part|component|item|replacement)\b',
                r'\b(part number|sku|catalog)\b',
                r'\b(alternative|similar|substitute)\b'
            ],
            'complaint': [
                r'\b(complaint|issue|problem)\b',
                r'\b(dissatisfied|unhappy|frustrated)\b',
                r'\b(speak to manager|supervisor|human)\b',
                r'\b(wrong|incorrect|error)\b'
            ],
            'greeting': [
                r'\b(hello|hi|hey|good morning|good afternoon)\b',
                r'\b(thanks|thank you|help|assist)\b',
                r'\b(what can you do|capabilities|features)\b',
                r'\b(contact|phone|email|chat)\b'
            ]
        }

    def _setup_entity_patterns(self):
        """Setup entity extraction patterns."""
        self.entity_patterns = {
            'order_number': [
                r'\b(order|ord|#)?\s*(\d{6,})\b',
                r'\b(order|ord)\s*number\s*[:\-]?\s*(\d+)\b'
            ],
            'part_number': [
                r'\b(part|item)\s*(number|#)?\s*[:\-]?\s*([A-Z0-9\-]+)\b',
                r'\b([A-Z]{2,}\d{2,}[A-Z0-9]*)\b'
            ],
            'company_name': [
                r'\b(company|organization|firm)\s*(name)?\s*[:\-]?\s*([A-Za-z0-9\s&]+)\b'
            ],
            'email': [
                r'\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b'
            ],
            'phone': [
                r'\b(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b'
            ],
            'amount': [
                r'\$?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)\b'
            ],
            'date': [
                r'\b(\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4})\b',
                r'\b(today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b'
            ]
        }

    def _setup_knowledge_base(self):
        """Setup knowledge base for responses."""
        self.knowledge_base = {
            'return_policy': {
                'response': "Our return policy allows returns within 30 days of purchase. Items must be in original condition and packaging. For defective items, we offer full refunds or exchanges. Would you like me to provide a return label or help you with the return process?",
                'escalation_threshold': 0.7
            },
            'availability': {
                'response': "I can check the availability of that item for you. Please provide the part number or description, and I'll look it up in our inventory system.",
                'escalation_threshold': 0.8
            },
            'pricing': {
                'response': "I can help you with pricing information. Please let me know which part you're interested in, and I can provide current pricing and any available discounts.",
                'escalation_threshold': 0.6
            },
            'shipping': {
                'response': "I can help with shipping information. We offer standard (3-5 business days), expedited (2 business days), and overnight shipping options. Please provide your order number for tracking information.",
                'escalation_threshold': 0.7
            },
            'technical_specification': {
                'response': "I can help you find technical specifications. Please provide the part number or describe the part you need specifications for.",
                'escalation_threshold': 0.8
            },
            'account_management': {
                'response': "I can help you with account-related questions. For security reasons, I can provide general information, but you'll need to log in to your account for specific account details.",
                'escalation_threshold': 0.9
            },
            'payment': {
                'response': "I can provide information about payment methods. We accept major credit cards, PayPal, and bank transfers. For billing questions, please have your order number ready.",
                'escalation_threshold': 0.8
            },
            'part_search': {
                'response': "I can help you find parts! Please describe what you're looking for or provide a part number. I can search our catalog and suggest alternatives if needed.",
                'escalation_threshold': 0.5
            },
            'complaint': {
                'response': "I'm sorry to hear you're having an issue. I'd like to help resolve this for you. Can you please provide more details about the problem you're experiencing?",
                'escalation_threshold': 0.6
            },
            'greeting': {
                'response': "Hello! I'm your AI support assistant. I can help you with questions about orders, parts, shipping, returns, and technical specifications. How can I assist you today?",
                'escalation_threshold': 0.9
            }
        }

    async def process_message(self, message: str, user_id: Optional[str] = None, 
                            conversation_id: Optional[str] = None) -> ChatResponse:
        """Process incoming message and generate response."""
        start_time = time.time()
        
        try:
            # Classify intent
            intent_classification = await self._classify_intent(message)
            
            # Extract entities
            entities = await self._extract_entities(message)
            
            # Generate response based on intent
            response_text = await self._generate_response(message, intent_classification, entities)
            
            # Check if escalation is needed
            escalation_needed = self._should_escalate(intent_classification, response_text)
            
            # Generate suggestions
            suggestions = self._generate_suggestions(intent_classification, entities)
            
            # Calculate confidence score
            confidence_score = self._calculate_confidence(intent_classification, entities)
            
            response_time = time.time() - start_time
            
            # Update metrics
            self.metrics['total_messages'] += 1
            self.metrics['avg_response_time'] = (
                (self.metrics['avg_response_time'] * (self.metrics['total_messages'] - 1) + response_time) 
                / self.metrics['total_messages']
            )
            
            return ChatResponse(
                response_text=response_text,
                intent=intent_classification.intent,
                confidence=intent_classification.confidence,
                entities=entities,
                suggestions=suggestions,
                escalation_needed=escalation_needed,
                confidence_score=confidence_score
            )
            
        except Exception as e:
            logger.error(f"Error processing message: {e}")
            
            return ChatResponse(
                response_text="I apologize, but I'm having trouble processing your request right now. Please try rephrasing your question or contact our support team directly.",
                intent="error",
                confidence=0.0,
                entities={},
                suggestions=["Try asking about orders, parts, shipping, or returns"],
                escalation_needed=True,
                confidence_score=0.0
            )

    async def _classify_intent(self, message: str) -> IntentClassification:
        """Classify the intent of the user message."""
        try:
            message_lower = message.lower().strip()
            
            # Score each intent based on pattern matching
            intent_scores = {}
            for intent, patterns in self.intent_patterns.items():
                score = 0
                for pattern in patterns:
                    matches = re.findall(pattern, message_lower)
                    score += len(matches)
                
                # Normalize score by message length
                normalized_score = score / max(len(message_lower.split()), 1)
                intent_scores[intent] = normalized_score
            
            # Find the intent with highest score
            if not intent_scores or max(intent_scores.values()) == 0:
                # Default to part search or greeting
                if any(greeting in message_lower for greeting in ['hello', 'hi', 'hey', 'help']):
                    best_intent = 'greeting'
                else:
                    best_intent = 'part_search'
                confidence = 0.5
            else:
                best_intent = max(intent_scores, key=intent_scores.get)
                confidence = min(intent_scores[best_intent], 1.0)
            
            # Determine sub-intent
            sub_intent = self._determine_sub_intent(best_intent, message_lower)
            
            return IntentClassification(
                intent=best_intent,
                confidence=confidence,
                sub_intent=sub_intent
            )
            
        except Exception as e:
            logger.error(f"Error classifying intent: {e}")
            return IntentClassification(intent="unknown", confidence=0.0)

    def _determine_sub_intent(self, intent: str, message: str) -> Optional[str]:
        """Determine sub-intent based on specific keywords."""
        try:
            sub_intents = {
                'return_policy': [
                    'refund_request', 'exchange_request', 'defective_item', 'wrong_item'
                ],
                'availability': [
                    'stock_check', 'backorder_inquiry', 'lead_time_question'
                ],
                'pricing': [
                    'price_inquiry', 'discount_request', 'bulk_pricing', 'price_comparison'
                ],
                'shipping': [
                    'tracking_request', 'address_change', 'shipping_options', 'delivery_status'
                ],
                'technical_specification': [
                    'datasheet_request', 'compatibility_check', 'installation_help'
                ],
                'account_management': [
                    'password_reset', 'profile_update', 'order_history'
                ],
                'payment': [
                    'payment_methods', 'billing_issue', 'invoice_request'
                ],
                'part_search': [
                    'part_lookup', 'alternative_search', 'specification_search'
                ]
            }
            
            intent_sub_intents = sub_intents.get(intent, [])
            
            # Check for sub-intent keywords
            sub_intent_keywords = {
                'refund_request': ['refund', 'money back'],
                'exchange_request': ['exchange', 'swap', 'replace'],
                'defective_item': ['broken', 'damaged', 'defective', 'not working'],
                'stock_check': ['in stock', 'available'],
                'backorder_inquiry': ['backorder', 'when will'],
                'price_inquiry': ['price', 'cost', 'how much'],
                'tracking_request': ['tracking', 'where is'],
                'part_lookup': ['part number', 'sku', 'find part']
            }
            
            for sub_intent, keywords in sub_intent_keywords.items():
                if any(keyword in message for keyword in keywords):
                    return sub_intent
            
            return None
            
        except Exception as e:
            logger.warning(f"Error determining sub-intent: {e}")
            return None

    async def _extract_entities(self, message: str) -> Dict[str, Any]:
        """Extract entities from the message."""
        try:
            entities = {}
            
            for entity_type, patterns in self.entity_patterns.items():
                for pattern in patterns:
                    matches = re.finditer(pattern, message, re.IGNORECASE)
                    for match in matches:
                        if entity_type not in entities:
                            entities[entity_type] = []
                        
                        entities[entity_type].append({
                            'text': match.group(),
                            'value': match.groups()[-1] if match.groups() else match.group(),
                            'start': match.start(),
                            'end': match.end()
                        })
            
            return entities
            
        except Exception as e:
            logger.error(f"Error extracting entities: {e}")
            return {}

    async def _generate_response(self, message: str, 
                               intent_classification: IntentClassification,
                               entities: Dict[str, Any]) -> str:
        """Generate response based on intent and entities."""
        try:
            intent = intent_classification.intent
            
            # Get base response from knowledge base
            if intent in self.knowledge_base:
                response_template = self.knowledge_base[intent]['response']
            else:
                response_template = "I understand you're asking about {intent}. Let me help you with that. Could you provide more specific details?"
            
            # Personalize response based on entities
            response_text = self._personalize_response(response_template, entities, intent_classification)
            
            # Enhance response with generative model if available
            if self.response_model and self.response_tokenizer:
                enhanced_response = await self._enhance_response_with_ai(response_text, message)
                if enhanced_response:
                    response_text = enhanced_response
            
            return response_text
            
        except Exception as e:
            logger.error(f"Error generating response: {e}")
            return "I apologize, but I'm having trouble understanding your request. Could you please rephrase it?"

    def _personalize_response(self, template: str, entities: Dict[str, Any], 
                            intent_classification: IntentClassification) -> str:
        """Personalize response based on extracted entities."""
        try:
            response = template
            
            # Replace placeholders with entity values
            if 'order_number' in entities and entities['order_number']:
                order_num = entities['order_number'][0]['value']
                response = response.replace('{order_number}', order_num)
            
            if 'part_number' in entities and entities['part_number']:
                part_num = entities['part_number'][0]['value']
                response = response.replace('{part_number}', part_num)
            
            if 'amount' in entities and entities['amount']:
                amount = entities['amount'][0]['value']
                response = response.replace('{amount}', amount)
            
            # Add specific responses based on entities
            if 'order_number' in entities and entities['order_number']:
                order_num = entities['order_number'][0]['value']
                if len(order_num) >= 6:
                    response += f" I can help you with order {order_num}. "
            
            if 'part_number' in entities and entities['part_number']:
                part_num = entities['part_number'][0]['value']
                response += f" Let me look up information about part {part_num}. "
            
            return response
            
        except Exception as e:
            logger.warning(f"Error personalizing response: {e}")
            return template

    async def _enhance_response_with_ai(self, base_response: str, 
                                     user_message: str) -> Optional[str]:
        """Enhance response using generative AI model."""
        try:
            if not self.response_model or not self.response_tokenizer:
                return None
            
            # Create conversation context
            conversation = f"Human: {user_message}\nAI: {base_response}\nHuman:"
            
            # Tokenize
            input_ids = self.response_tokenizer.encode(
                conversation, 
                return_tensors="pt", 
                max_length=512, 
                truncation=True
            ).to(self.device)
            
            # Generate response
            with torch.no_grad():
                output = self.response_model.generate(
                    input_ids,
                    max_length=input_ids.shape[1] + 50,
                    num_return_sequences=1,
                    temperature=0.7,
                    do_sample=True,
                    pad_token_id=self.response_tokenizer.eos_token_id
                )
            
            # Decode response
            generated_response = self.response_tokenizer.decode(
                output[0], 
                skip_special_tokens=True
            )
            
            # Extract the new part
            new_response = generated_response.split("Human:")[-1].strip()
            
            # Keep it concise
            if len(new_response) > 200:
                new_response = new_response[:200] + "..."
            
            return new_response if new_response else base_response
            
        except Exception as e:
            logger.warning(f"Error enhancing response with AI: {e}")
            return base_response

    def _should_escalate(self, intent_classification: IntentClassification, 
                        response: str) -> bool:
        """Determine if the conversation should be escalated to human support."""
        try:
            intent = intent_classification.intent
            
            # High-priority intents that should escalate
            high_priority_intents = ['complaint', 'account_management']
            if intent in high_priority_intents and intent_classification.confidence < 0.8:
                return True
            
            # Low confidence should escalate
            if intent_classification.confidence < 0.3:
                return True
            
            # Check escalation threshold in knowledge base
            if intent in self.knowledge_base:
                threshold = self.knowledge_base[intent].get('escalation_threshold', 0.7)
                if intent_classification.confidence < threshold:
                    return True
            
            # Keywords that indicate escalation needed
            escalation_keywords = [
                'speak to manager', 'supervisor', 'human', 'representative',
                'escalate', 'complaint', 'lawyer', 'attorney', 'sue'
            ]
            
            response_lower = response.lower()
            if any(keyword in response_lower for keyword in escalation_keywords):
                return True
            
            return False
            
        except Exception as e:
            logger.warning(f"Error checking escalation: {e}")
            return False

    def _generate_suggestions(self, intent_classification: IntentClassification,
                            entities: Dict[str, Any]) -> List[str]:
        """Generate helpful suggestions based on intent and entities."""
        try:
            suggestions = []
            intent = intent_classification.intent
            
            # Intent-specific suggestions
            intent_suggestions = {
                'return_policy': [
                    "Check return status",
                    "Print return label",
                    "Return policy details"
                ],
                'availability': [
                    "Check other sizes",
                    "See alternatives",
                    "Notify when in stock"
                ],
                'pricing': [
                    "Request quote",
                    "Compare prices",
                    "Bulk pricing"
                ],
                'shipping': [
                    "Track order",
                    "Change address",
                    "Shipping options"
                ],
                'technical_specification': [
                    "Download datasheet",
                    "Compatibility check",
                    "Installation guide"
                ],
                'part_search': [
                    "Search by part number",
                    "Browse by category",
                    "Upload image"
                ]
            }
            
            # Add intent-specific suggestions
            if intent in intent_suggestions:
                suggestions.extend(intent_suggestions[intent])
            
            # Add entity-specific suggestions
            if 'order_number' in entities:
                suggestions.extend([
                    "Track order status",
                    "View order details",
                    "Contact about order"
                ])
            
            if 'part_number' in entities:
                suggestions.extend([
                    "Check availability",
                    "View specifications",
                    "Find alternatives"
                ])
            
            # General suggestions
            if not suggestions:
                suggestions = [
                    "Browse our catalog",
                    "Contact support",
                    "Visit help center"
                ]
            
            return suggestions[:3]  # Limit to 3 suggestions
            
        except Exception as e:
            logger.warning(f"Error generating suggestions: {e}")
            return ["Browse our catalog", "Contact support"]

    def _calculate_confidence(self, intent_classification: IntentClassification,
                            entities: Dict[str, Any]) -> float:
        """Calculate overall confidence score."""
        try:
            confidence_factors = []
            
            # Intent confidence
            confidence_factors.append(intent_classification.confidence)
            
            # Entity extraction confidence
            if entities:
                entity_confidence = min(len(entities) * 0.2, 0.8)
                confidence_factors.append(entity_confidence)
            
            # Semantic similarity confidence (if sentence model available)
            if self.sentence_model:
                try:
                    # This would need actual reference queries
                    # For now, just add a base confidence
                    confidence_factors.append(0.7)
                except:
                    pass
            
            return min(sum(confidence_factors) / len(confidence_factors), 1.0)
            
        except Exception as e:
            logger.warning(f"Error calculating confidence: {e}")
            return intent_classification.confidence

    async def handle_conversation_context(self, conversation_id: str, 
                                        message: str, 
                                        user_id: Optional[str] = None) -> Dict[str, Any]:
        """Handle conversation context and multi-turn conversations."""
        try:
            # Initialize conversation if not exists
            if conversation_id not in self.conversations:
                self.conversations[conversation_id] = {
                    'messages': [],
                    'context': {},
                    'user_id': user_id,
                    'started_at': datetime.now(),
                    'last_activity': datetime.now()
                }
            
            conversation = self.conversations[conversation_id]
            
            # Add current message
            current_message = ChatMessage(
                message_id=f"msg_{len(conversation['messages']) + 1}",
                conversation_id=conversation_id,
                user_id=user_id,
                content=message,
                message_type='user',
                timestamp=datetime.now()
            )
            
            conversation['messages'].append(current_message)
            conversation['last_activity'] = datetime.now()
            
            # Update context based on message
            self._update_conversation_context(conversation, message)
            
            # Keep only last 20 messages for context
            if len(conversation['messages']) > 20:
                conversation['messages'] = conversation['messages'][-20:]
            
            return {
                'conversation_id': conversation_id,
                'context': conversation['context'],
                'message_count': len(conversation['messages']),
                'last_activity': conversation['last_activity']
            }
            
        except Exception as e:
            logger.error(f"Error handling conversation context: {e}")
            return {}

    def _update_conversation_context(self, conversation: Dict[str, Any], message: str):
        """Update conversation context with new information."""
        try:
            # Extract context from message
            entities = self.entity_patterns
            
            # Update context with new entities
            for entity_type, patterns in self.entity_patterns.items():
                for pattern in patterns:
                    matches = re.finditer(pattern, message, re.IGNORECASE)
                    for match in matches:
                        value = match.groups()[-1] if match.groups() else match.group()
                        conversation['context'][entity_type] = value
                        break
            
            # Track conversation topics
            if 'topics' not in conversation['context']:
                conversation['context']['topics'] = []
            
            # Add intent to topics
            intent = self._classify_intent(message).intent
            if intent not in conversation['context']['topics']:
                conversation['context']['topics'].append(intent)
            
        except Exception as e:
            logger.warning(f"Error updating conversation context: {e}")

    async def get_conversation_summary(self, conversation_id: str) -> Dict[str, Any]:
        """Get summary of conversation."""
        try:
            if conversation_id not in self.conversations:
                return {}
            
            conversation = self.conversations[conversation_id]
            
            # Analyze conversation
            total_messages = len(conversation['messages'])
            user_messages = [m for m in conversation['messages'] if m.message_type == 'user']
            bot_messages = [m for m in conversation['messages'] if m.message_type == 'bot']
            
            # Extract common intents
            intents = []
            for msg in user_messages:
                if msg.intent:
                    intents.append(msg.intent)
            
            intent_counts = {}
            for intent in intents:
                intent_counts[intent] = intent_counts.get(intent, 0) + 1
            
            # Extract common entities
            all_entities = {}
            for msg in conversation['messages']:
                if msg.entities:
                    for entity_type, entity_list in msg.entities.items():
                        if entity_type not in all_entities:
                            all_entities[entity_type] = []
                        all_entities[entity_type].extend(entity_list)
            
            return {
                'conversation_id': conversation_id,
                'total_messages': total_messages,
                'user_messages': len(user_messages),
                'bot_messages': len(bot_messages),
                'duration_minutes': (datetime.now() - conversation['started_at']).total_seconds() / 60,
                'common_intents': intent_counts,
                'extracted_entities': all_entities,
                'topics': conversation['context'].get('topics', []),
                'escalated': conversation['context'].get('escalated', False)
            }
            
        except Exception as e:
            logger.error(f"Error getting conversation summary: {e}")
            return {}

    def end_conversation(self, conversation_id: str, satisfaction_rating: Optional[int] = None):
        """End a conversation and update metrics."""
        try:
            if conversation_id in self.conversations:
                conversation = self.conversations[conversation_id]
                conversation['ended_at'] = datetime.now()
                
                # Update satisfaction metrics
                if satisfaction_rating:
                    total_ratings = self.metrics.get('total_ratings', 0)
                    current_satisfaction = self.metrics['user_satisfaction']
                    
                    new_avg = (
                        (current_satisfaction * total_ratings + satisfaction_rating) 
                        / (total_ratings + 1)
                    )
                    
                    self.metrics['user_satisfaction'] = new_avg
                    self.metrics['total_ratings'] = total_ratings + 1
                
                # Calculate escalation rate
                escalated_conversations = self.metrics.get('escalated_conversations', 0)
                total_conversations = self.metrics.get('total_conversations', 0)
                
                if conversation['context'].get('escalated'):
                    escalated_conversations += 1
                
                total_conversations += 1
                
                self.metrics['escalation_rate'] = escalated_conversations / total_conversations
                self.metrics['total_conversations'] = total_conversations
                self.metrics['escalated_conversations'] = escalated_conversations
                
        except Exception as e:
            logger.error(f"Error ending conversation: {e}")

    def get_chatbot_metrics(self) -> Dict[str, Any]:
        """Get current chatbot performance metrics."""
        try:
            return {
                'total_messages': self.metrics['total_messages'],
                'escalation_rate': self.metrics['escalation_rate'],
                'average_response_time_ms': self.metrics['avg_response_time'] * 1000,
                'user_satisfaction': self.metrics['user_satisfaction'],
                'active_conversations': len(self.conversations),
                'model_loaded': {
                    'sentence_transformer': self.sentence_model is not None,
                    'intent_classification': self.intent_model is not None,
                    'response_generation': self.response_model is not None
                }
            }
            
        except Exception as e:
            logger.error(f"Error getting chatbot metrics: {e}")
            return {}

# Global instance
support_chatbot = SupportChatbot()