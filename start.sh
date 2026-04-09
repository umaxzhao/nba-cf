#!/bin/bash

# Define the ports for frontend and backend
FRONTEND_PORT=5020
BACKEND_PORT=5021

echo "🔍 Checking for existing processes on ports $FRONTEND_PORT and $BACKEND_PORT..."

# Function to safely kill processes on a specific port (Cross-platform)
kill_port_process() {
  local port=$1
  
  # Check for Windows (MSYS/Cygwin/Git Bash)
  if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" || "$OSTYPE" == "win32" ]]; then
    # Use netstat to find PID on Windows
    local pid=$(netstat -ano | grep ":$port" | grep "LISTENING" | awk '{print $5}' | head -n 1)
    if [ -n "$pid" ]; then
      echo "🚨 Killing Windows process on port $port (PID: $pid)..."
      taskkill //F //PID "$pid" 2>/dev/null
    else
      echo "✅ No active process found on port $port (Windows)."
    fi
  else
    # Unix/Linux/Mac logic
    local pids=$(lsof -t -i:"$port")
    if [ -n "$pids" ]; then
      echo "🚨 Killing process on port $port (PIDs: $pids)..."
      kill -9 $pids 2>/dev/null
    else
      echo "✅ No active process found on port $port."
    fi
  fi
}

# Execute the kill function for both ports
kill_port_process $FRONTEND_PORT
kill_port_process $BACKEND_PORT

echo "🚀 Starting NBA-Bot services via npx concurrently..."

# Use npx to ensure concurrently is found and run the dev scripts
npx concurrently "npm run dev:backend" "npm run dev:frontend"
