#!/bin/bash
cd /home/ubuntu/ollivate-api

# Unzip artifacts
unzip -o artifacts.zip

npm install

# Kill existing app running on port 3000
sudo kill -9 $(sudo lsof -t -i:3000) || true

# Start the app in background
#sudo nohup npm start > /dev/null 2>&1 &
sudo systemctl restart ollivate-api.service
