FROM python:3.12-slim AS base

# Oracle Instant Client dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libaio1 \
    unzip \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Oracle Instant Client Basic Lite
WORKDIR /tmp/oracle
RUN curl -o instantclient-basiclite.zip \
    "https://download.oracle.com/otn_software/linux/instantclient/instantclient-basiclite-linuxx64.zip" \
    && unzip instantclient-basiclite.zip -d /opt/oracle \
    && rm instantclient-basiclite.zip \
    && echo "/opt/oracle/instantclient_23_7" > /etc/ld.so.conf.d/oracle-instantclient.conf \
    && ldconfig

# Set Oracle environment variables
ENV LD_LIBRARY_PATH=/opt/oracle/instantclient_23_7:$LD_LIBRARY_PATH

# Set working directory
WORKDIR /app

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Expose port
EXPOSE 5174

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:5174/health || exit 1

# Run uvicorn directly (bypass run.py which is Windows-specific)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5174"]