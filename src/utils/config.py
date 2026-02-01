"""Configuration management for the AI/ML Analytics Platform."""

import os
from typing import Any, Dict, List, Optional
import yaml
from dotenv import load_dotenv


class Config:
    """Configuration manager with environment variable substitution."""
    
    _instance = None
    _config = None
    
    def __new__(cls, config_path: Optional[str] = None):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._load_config(config_path)
        return cls._instance
    
    def _load_config(self, config_path: Optional[str] = None):
        """Load configuration from YAML file with environment substitution."""
        load_dotenv()
        
        if config_path is None:
            config_path = os.path.join(
                os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
                "config", "config.yaml"
            )
        
        with open(config_path, 'r') as f:
            content = f.read()
            # Substitute environment variables
            content = os.path.expandvars(content)
            self._config = yaml.safe_load(content)
    
    def get(self, key: str, default: Any = None) -> Any:
        """Get configuration value using dot notation (e.g., 'database.postgres.host')."""
        keys = key.split('.')
        value = self._config
        
        for k in keys:
            if isinstance(value, dict) and k in value:
                value = value[k]
            else:
                return default
        
        return value
    
    def get_database_url(self) -> str:
        """Get PostgreSQL connection URL."""
        pg = self.get('database.postgres')
        return (
            f"postgresql://{pg['user']}:{pg['password']}"
            f"@{pg['host']}:{pg['port']}/{pg['name']}"
        )
    
    def get_all(self) -> Dict:
        """Get entire configuration dictionary."""
        return self._config.copy()


def get_config() -> Config:
    """Get singleton configuration instance."""
    return Config()
