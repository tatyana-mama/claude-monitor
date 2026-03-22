#!/bin/bash
cd "$(dirname "$0")/server"
echo "Starting Claude Monitor server..."
node index.js
