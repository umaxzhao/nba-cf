#!/bin/bash

# Define the ports for frontend and backend
FRONTEND_PORT=3000
BACKEND_PORT=3001

echo "🔍 Checking for existing processes on ports $FRONTEND_PORT and $BACKEND_PORT..."

# Function to safely kill processes on a specific port
kill_port_process() {
  local port=$1
  local pids=$(lsof -t -i:"$port")
  
  if [ -n "$pids" ]; then
    echo "🚨 Killing process on port $port (PIDs: $pids)..."
    kill -9 $pids 2>/dev/null
  else
    echo "✅ No active process found on port $port."
  fi
}

# Execute the kill function for both ports
kill_port_process $FRONTEND_PORT
kill_port_process $BACKEND_PORT

echo "🚀 Starting NBA-Bot services..."

# Use the root npm script to start everything concurrently
npm run dev
