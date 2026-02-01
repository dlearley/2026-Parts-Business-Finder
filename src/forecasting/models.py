"""Time series forecasting models for demand prediction."""

from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Tuple, Any
import numpy as np
import pandas as pd
from dataclasses import dataclass

from src.utils.logging import ModelLogger
from src.utils.metrics import Timer


@dataclass
class ForecastResult:
    """Container for forecast results."""
    dates: pd.DatetimeIndex
    point_forecast: np.ndarray
    lower_bound: Optional[np.ndarray] = None
    upper_bound: Optional[np.ndarray] = None
    confidence_level: Optional[float] = None
    model_name: str = ""
    
    @property
    def forecast_df(self) -> pd.DataFrame:
        """Convert to DataFrame."""
        data = {
            'date': self.dates,
            'forecast': self.point_forecast
        }
        if self.lower_bound is not None:
            data['lower_bound'] = self.lower_bound
        if self.upper_bound is not None:
            data['upper_bound'] = self.upper_bound
        return pd.DataFrame(data)


class BaseForecaster(ABC):
    """Base class for forecasting models."""
    
    def __init__(self, name: str, forecast_horizon: int = 28):
        self.name = name
        self.forecast_horizon = forecast_horizon
        self.is_trained = False
        self.model = None
        self.logger = ModelLogger(name)
    
    @abstractmethod
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'BaseForecaster':
        """Train the forecasting model."""
        pass
    
    @abstractmethod
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = 0.95
    ) -> ForecastResult:
        """Generate forecasts."""
        pass
    
    @abstractmethod
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate model performance."""
        pass
    
    def calculate_metrics(
        self,
        actual: np.ndarray,
        predicted: np.ndarray
    ) -> Dict[str, float]:
        """Calculate forecast accuracy metrics."""
        # RMSE
        rmse = np.sqrt(np.mean((actual - predicted) ** 2))
        
        # MAPE
        mape = np.mean(np.abs((actual - predicted) / actual)) * 100
        
        # MAE
        mae = np.mean(np.abs(actual - predicted))
        
        # Bias
        bias = np.mean(predicted - actual)
        
        return {
            'rmse': rmse,
            'mape': mape,
            'mae': mae,
            'bias': bias
        }


class ARIMAForecaster(BaseForecaster):
    """ARIMA time series forecasting model."""
    
    def __init__(self, forecast_horizon: int = 28, order: Tuple[int, int, int] = (5, 1, 0)):
        super().__init__("ARIMA", forecast_horizon)
        self.order = order
        self.fitted_model = None
    
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'ARIMAForecaster':
        """Train ARIMA model."""
        from statsmodels.tsa.arima.model import ARIMA
        
        self.logger.log_training_start({'order': self.order})
        
        with Timer("ARIMA training"):
            # Prepare data
            ts_data = data[target_col].values
            
            # Fit model
            self.model = ARIMA(ts_data, order=self.order)
            self.fitted_model = self.model.fit()
            
        self.is_trained = True
        self.logger.log_training_end({'aic': self.fitted_model.aic})
        
        return self
    
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = 0.95
    ) -> ForecastResult:
        """Generate forecasts using ARIMA."""
        if not self.is_trained:
            raise RuntimeError("Model must be trained before prediction")
        
        steps = steps or self.forecast_horizon
        
        # Generate forecast with confidence intervals
        forecast = self.fitted_model.get_forecast(steps=steps)
        forecast_mean = forecast.predicted_mean
        
        # Get confidence interval
        alpha = 1 - confidence_interval if confidence_interval else 0.05
        conf_int = forecast.conf_int(alpha=alpha)
        
        # Generate future dates
        last_date = pd.Timestamp.now()
        future_dates = pd.date_range(
            start=last_date + pd.Timedelta(days=1),
            periods=steps,
            freq='D'
        )
        
        return ForecastResult(
            dates=future_dates,
            point_forecast=forecast_mean.values,
            lower_bound=conf_int.iloc[:, 0].values,
            upper_bound=conf_int.iloc[:, 1].values,
            confidence_level=confidence_interval,
            model_name=self.name
        )
    
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate ARIMA model."""
        actual = test_data[target_col].values
        steps = len(actual)
        
        forecast = self.fitted_model.get_forecast(steps=steps)
        predicted = forecast.predicted_mean.values
        
        return self.calculate_metrics(actual, predicted)


class ProphetForecaster(BaseForecaster):
    """Facebook Prophet forecasting model."""
    
    def __init__(
        self,
        forecast_horizon: int = 28,
        seasonality_mode: str = 'multiplicative',
        yearly_seasonality: bool = True,
        weekly_seasonality: bool = True,
        daily_seasonality: bool = False
    ):
        super().__init__("Prophet", forecast_horizon)
        self.seasonality_mode = seasonality_mode
        self.yearly_seasonality = yearly_seasonality
        self.weekly_seasonality = weekly_seasonality
        self.daily_seasonality = daily_seasonality
    
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'ProphetForecaster':
        """Train Prophet model."""
        from prophet import Prophet
        
        self.logger.log_training_start({
            'seasonality_mode': self.seasonality_mode,
            'yearly_seasonality': self.yearly_seasonality
        })
        
        with Timer("Prophet training"):
            # Prepare data for Prophet (requires 'ds' and 'y' columns)
            df = data.copy()
            if 'date' in df.columns:
                df = df.rename(columns={'date': 'ds', target_col: 'y'})
            else:
                df['ds'] = pd.date_range(end=pd.Timestamp.now(), periods=len(df))
                df = df.rename(columns={target_col: 'y'})
            
            # Initialize and fit model
            self.model = Prophet(
                seasonality_mode=self.seasonality_mode,
                yearly_seasonality=self.yearly_seasonality,
                weekly_seasonality=self.weekly_seasonality,
                daily_seasonality=self.daily_seasonality
            )
            
            # Add country holidays if applicable
            self.model.add_country_holidays(country_name='US')
            
            self.model.fit(df)
        
        self.is_trained = True
        self.logger.log_training_end({'training_samples': len(df)})
        
        return self
    
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = 0.95
    ) -> ForecastResult:
        """Generate forecasts using Prophet."""
        if not self.is_trained:
            raise RuntimeError("Model must be trained before prediction")
        
        steps = steps or self.forecast_horizon
        
        # Create future dataframe
        future = self.model.make_future_dataframe(periods=steps)
        
        # Generate forecast
        forecast = self.model.predict(future)
        
        # Extract relevant rows
        forecast_subset = forecast.tail(steps)
        
        return ForecastResult(
            dates=pd.to_datetime(forecast_subset['ds'].values),
            point_forecast=forecast_subset['yhat'].values,
            lower_bound=forecast_subset['yhat_lower'].values,
            upper_bound=forecast_subset['yhat_upper'].values,
            confidence_level=confidence_interval,
            model_name=self.name
        )
    
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate Prophet model."""
        # Prepare test data
        df = test_data.copy()
        if 'date' in df.columns:
            df = df.rename(columns={'date': 'ds', target_col: 'y'})
        else:
            df['ds'] = pd.date_range(end=pd.Timestamp.now(), periods=len(df))
            df = df.rename(columns={target_col: 'y'})
        
        # Predict
        forecast = self.model.predict(df)
        
        actual = df['y'].values
        predicted = forecast['yhat'].values[-len(actual):]
        
        return self.calculate_metrics(actual, predicted)


class LSTMForecaster(BaseForecaster):
    """LSTM neural network forecaster."""
    
    def __init__(
        self,
        forecast_horizon: int = 28,
        lookback_window: int = 30,
        lstm_units: List[int] = [50, 50],
        dropout_rate: float = 0.2,
        epochs: int = 50,
        batch_size: int = 32
    ):
        super().__init__("LSTM", forecast_horizon)
        self.lookback_window = lookback_window
        self.lstm_units = lstm_units
        self.dropout_rate = dropout_rate
        self.epochs = epochs
        self.batch_size = batch_size
        self.scaler = None
    
    def _create_sequences(self, data: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """Create sequences for LSTM training."""
        X, y = [], []
        for i in range(len(data) - self.lookback_window):
            X.append(data[i:(i + self.lookback_window)])
            y.append(data[i + self.lookback_window])
        return np.array(X), np.array(y)
    
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'LSTMForecaster':
        """Train LSTM model."""
        from tensorflow.keras.models import Sequential
        from tensorflow.keras.layers import LSTM, Dense, Dropout
        from sklearn.preprocessing import MinMaxScaler
        
        self.logger.log_training_start({
            'lstm_units': self.lstm_units,
            'epochs': self.epochs
        })
        
        with Timer("LSTM training"):
            # Scale data
            ts_data = data[target_col].values.reshape(-1, 1)
            self.scaler = MinMaxScaler()
            scaled_data = self.scaler.fit_transform(ts_data)
            
            # Create sequences
            X, y = self._create_sequences(scaled_data.flatten())
            X = X.reshape((X.shape[0], X.shape[1], 1))
            
            # Build model
            self.model = Sequential()
            for i, units in enumerate(self.lstm_units):
                return_seq = i < len(self.lstm_units) - 1
                if i == 0:
                    self.model.add(LSTM(units, return_sequences=return_seq, 
                                       input_shape=(self.lookback_window, 1)))
                else:
                    self.model.add(LSTM(units, return_sequences=return_seq))
                self.model.add(Dropout(self.dropout_rate))
            
            self.model.add(Dense(1))
            self.model.compile(optimizer='adam', loss='mse')
            
            # Train
            history = self.model.fit(
                X, y,
                epochs=self.epochs,
                batch_size=self.batch_size,
                validation_split=0.2,
                verbose=0
            )
        
        self.is_trained = True
        self.logger.log_training_end({
            'final_loss': history.history['loss'][-1],
            'val_loss': history.history['val_loss'][-1]
        })
        
        return self
    
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = None
    ) -> ForecastResult:
        """Generate forecasts using LSTM."""
        if not self.is_trained:
            raise RuntimeError("Model must be trained before prediction")
        
        steps = steps or self.forecast_horizon
        
        # Iterative multi-step prediction
        predictions = []
        current_sequence = self.last_sequence.copy()
        
        for _ in range(steps):
            # Reshape for prediction
            X_pred = current_sequence.reshape((1, self.lookback_window, 1))
            pred = self.model.predict(X_pred, verbose=0)[0, 0]
            predictions.append(pred)
            
            # Update sequence
            current_sequence = np.roll(current_sequence, -1)
            current_sequence[-1] = pred
        
        # Inverse transform
        predictions = np.array(predictions).reshape(-1, 1)
        predictions = self.scaler.inverse_transform(predictions).flatten()
        
        # Generate future dates
        future_dates = pd.date_range(
            start=pd.Timestamp.now() + pd.Timedelta(days=1),
            periods=steps,
            freq='D'
        )
        
        return ForecastResult(
            dates=future_dates,
            point_forecast=predictions,
            model_name=self.name
        )
    
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate LSTM model."""
        # Create sequences from test data
        ts_data = test_data[target_col].values.reshape(-1, 1)
        scaled_data = self.scaler.transform(ts_data).flatten()
        
        X, y = self._create_sequences(scaled_data)
        X = X.reshape((X.shape[0], X.shape[1], 1))
        
        # Predict
        predictions = self.model.predict(X, verbose=0).flatten()
        
        # Inverse transform
        actual = self.scaler.inverse_transform(y.reshape(-1, 1)).flatten()
        predicted = self.scaler.inverse_transform(predictions.reshape(-1, 1)).flatten()
        
        return self.calculate_metrics(actual, predicted)


class XGBoostForecaster(BaseForecaster):
    """XGBoost-based time series forecaster with feature engineering."""
    
    def __init__(
        self,
        forecast_horizon: int = 28,
        lookback_window: int = 14,
        n_estimators: int = 100,
        max_depth: int = 6,
        learning_rate: float = 0.1
    ):
        super().__init__("XGBoost", forecast_horizon)
        self.lookback_window = lookback_window
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.learning_rate = learning_rate
    
    def _create_features(self, data: pd.DataFrame, target_col: str) -> pd.DataFrame:
        """Create time series features."""
        df = data.copy()
        
        # Lag features
        for lag in range(1, self.lookback_window + 1):
            df[f'lag_{lag}'] = df[target_col].shift(lag)
        
        # Rolling statistics
        df['rolling_mean_7'] = df[target_col].rolling(window=7).mean()
        df['rolling_mean_14'] = df[target_col].rolling(window=14).mean()
        df['rolling_std_7'] = df[target_col].rolling(window=7).std()
        
        # Time-based features
        if 'date' in df.columns:
            df['day_of_week'] = pd.to_datetime(df['date']).dt.dayofweek
            df['month'] = pd.to_datetime(df['date']).dt.month
            df['day_of_year'] = pd.to_datetime(df['date']).dt.dayofyear
        
        return df.dropna()
    
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'XGBoostForecaster':
        """Train XGBoost model."""
        import xgboost as xgb
        
        self.logger.log_training_start({
            'n_estimators': self.n_estimators,
            'max_depth': self.max_depth
        })
        
        with Timer("XGBoost training"):
            # Create features
            df_features = self._create_features(data, target_col)
            
            # Prepare X and y
            feature_cols = [c for c in df_features.columns if c != target_col and c != 'date']
            X = df_features[feature_cols]
            y = df_features[target_col]
            
            # Train model
            self.model = xgb.XGBRegressor(
                n_estimators=self.n_estimators,
                max_depth=self.max_depth,
                learning_rate=self.learning_rate,
                objective='reg:squarederror',
                random_state=42
            )
            self.model.fit(X, y)
            self.feature_names = feature_cols
        
        self.is_trained = True
        self.logger.log_training_end({'feature_count': len(feature_cols)})
        
        return self
    
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = None
    ) -> ForecastResult:
        """Generate forecasts using XGBoost."""
        if not self.is_trained:
            raise RuntimeError("Model must be trained before prediction")
        
        steps = steps or self.forecast_horizon
        
        # Iterative multi-step prediction
        predictions = []
        current_data = self.last_data.copy()
        
        for _ in range(steps):
            # Create features
            features = self._extract_features_for_prediction(current_data)
            pred = self.model.predict(features.reshape(1, -1))[0]
            predictions.append(pred)
            
            # Update data
            current_data = np.roll(current_data, -1)
            current_data[-1] = pred
        
        # Generate future dates
        future_dates = pd.date_range(
            start=pd.Timestamp.now() + pd.Timedelta(days=1),
            periods=steps,
            freq='D'
        )
        
        return ForecastResult(
            dates=future_dates,
            point_forecast=np.array(predictions),
            model_name=self.name
        )
    
    def _extract_features_for_prediction(self, data: np.ndarray) -> np.ndarray:
        """Extract features for prediction."""
        features = []
        # Lag features
        for lag in range(1, self.lookback_window + 1):
            features.append(data[-lag])
        # Rolling statistics (simplified)
        features.append(np.mean(data[-7:]))
        features.append(np.mean(data[-14:]))
        features.append(np.std(data[-7:]))
        # Time features (placeholders)
        features.extend([0, 0, 0])  # day_of_week, month, day_of_year
        return np.array(features)
    
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate XGBoost model."""
        # Create features
        df_features = self._create_features(test_data, target_col)
        
        feature_cols = [c for c in df_features.columns if c != target_col and c != 'date']
        X = df_features[feature_cols]
        y = df_features[target_col]
        
        # Predict
        predictions = self.model.predict(X)
        
        return self.calculate_metrics(y.values, predictions)


class EnsembleForecaster(BaseForecaster):
    """Ensemble forecaster combining multiple models."""
    
    def __init__(
        self,
        forecast_horizon: int = 28,
        models: Optional[List[BaseForecaster]] = None,
        weights: Optional[List[float]] = None
    ):
        super().__init__("Ensemble", forecast_horizon)
        self.models = models or []
        self.weights = weights
        self.model_performances: Dict[str, float] = {}
    
    def add_model(self, model: BaseForecaster):
        """Add a model to the ensemble."""
        self.models.append(model)
        return self
    
    def fit(self, data: pd.DataFrame, target_col: str = 'demand') -> 'EnsembleForecaster':
        """Train all ensemble models."""
        self.logger.log_training_start({'num_models': len(self.models)})
        
        for model in self.models:
            try:
                model.fit(data, target_col)
                self.model_performances[model.name] = 1.0
            except Exception as e:
                self.logger.log_error(e, f"Training {model.name}")
                self.model_performances[model.name] = 0.0
        
        # Calculate weights based on performance if not provided
        if self.weights is None:
            self._calculate_weights()
        
        self.is_trained = True
        self.logger.log_training_end({'models_trained': len(self.models)})
        
        return self
    
    def _calculate_weights(self):
        """Calculate ensemble weights based on individual model performance."""
        # Equal weights by default, can be overridden with validation performance
        n_models = len(self.models)
        self.weights = [1.0 / n_models] * n_models
    
    def predict(
        self,
        steps: Optional[int] = None,
        confidence_interval: Optional[float] = 0.95
    ) -> ForecastResult:
        """Generate ensemble forecast."""
        if not self.is_trained:
            raise RuntimeError("Model must be trained before prediction")
        
        steps = steps or self.forecast_horizon
        
        # Collect predictions from all models
        all_forecasts = []
        valid_models = []
        valid_weights = []
        
        for i, model in enumerate(self.models):
            if model.is_trained:
                try:
                    forecast = model.predict(steps, confidence_interval)
                    all_forecasts.append(forecast.point_forecast)
                    valid_models.append(model)
                    valid_weights.append(self.weights[i])
                except Exception as e:
                    self.logger.log_error(e, f"Prediction with {model.name}")
        
        if not all_forecasts:
            raise RuntimeError("No models available for prediction")
        
        # Normalize weights
        weight_sum = sum(valid_weights)
        valid_weights = [w / weight_sum for w in valid_weights]
        
        # Weighted average
        forecasts_array = np.array(all_forecasts)
        ensemble_forecast = np.average(forecasts_array, axis=0, weights=valid_weights)
        
        # Calculate prediction intervals from model spread
        lower_bound = np.percentile(forecasts_array, 2.5, axis=0)
        upper_bound = np.percentile(forecasts_array, 97.5, axis=0)
        
        return ForecastResult(
            dates=all_forecasts[0].dates if hasattr(all_forecasts[0], 'dates') else 
                  pd.date_range(start=pd.Timestamp.now() + pd.Timedelta(days=1), periods=steps, freq='D'),
            point_forecast=ensemble_forecast,
            lower_bound=lower_bound,
            upper_bound=upper_bound,
            confidence_level=confidence_interval,
            model_name=self.name
        )
    
    def evaluate(self, test_data: pd.DataFrame, target_col: str = 'demand') -> Dict[str, float]:
        """Evaluate ensemble model."""
        forecast = self.predict(steps=len(test_data))
        actual = test_data[target_col].values
        
        return self.calculate_metrics(actual, forecast.point_forecast)
