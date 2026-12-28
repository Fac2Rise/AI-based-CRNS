# Use NVIDIA CUDA base image for GPU inference support
FROM nvidia/cuda:11.8.0-cudnn8-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y \
    python3.10 python3-pip python3.10-venv python3-dev build-essential \
    libgl1-mesa-glx libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Default to pre-ceremony mode; override with -e APP_MODE=live for the ceremony
ENV APP_MODE=pre_ceremony

# Expose FastAPI port
EXPOSE 8000

# Run the vision worker
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]