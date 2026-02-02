from __future__ import annotations

import os
from datetime import datetime, timedelta

from airflow import DAG
from airflow.operators.python import PythonOperator


def _extract_transform_load() -> None:
    """Reference ETL task.

    This is intentionally lightweight for Phase 16.1: it validates connectivity and
    demonstrates the pattern for incremental extracts.

    The transactional schema will be wired in once the application DB is available.
    """

    import clickhouse_connect
    import psycopg2

    pg_dsn = os.getenv("APP_POSTGRES_DSN", "postgresql://app:app@postgres:5432/parts")

    ch_host = os.getenv("CLICKHOUSE_HOST", "clickhouse")
    ch_port = int(os.getenv("CLICKHOUSE_PORT", "8123"))
    ch_user = os.getenv("CLICKHOUSE_USER", "analytics")
    ch_password = os.getenv("CLICKHOUSE_PASSWORD", "analytics")
    ch_db = os.getenv("CLICKHOUSE_DATABASE", "analytics")

    with psycopg2.connect(pg_dsn) as pg_conn:
        with pg_conn.cursor() as cur:
            cur.execute("SELECT 1")
            cur.fetchone()

    ch = clickhouse_connect.get_client(
        host=ch_host,
        port=ch_port,
        username=ch_user,
        password=ch_password,
        database=ch_db,
    )

    ch.command("SELECT 1")


with DAG(
    dag_id="daily_data_pipeline",
    start_date=datetime(2026, 1, 1),
    schedule="0 2 * * *",
    catchup=False,
    default_args={
        "retries": 3,
        "retry_delay": timedelta(minutes=5),
        "owner": "analytics",
    },
    tags=["analytics", "etl"],
) as dag:
    extract_transform_load = PythonOperator(
        task_id="extract_transform_load",
        python_callable=_extract_transform_load,
    )

    extract_transform_load
