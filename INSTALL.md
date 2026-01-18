# Quick Install Guide for Windows PowerShell

## Problem
PowerShell execution policy prevents npm from running by default on Windows.

## Solutions

### Solution 1: Use Command Prompt (Recommended - Easiest)
1. Press `Win + R`
2. Type `cmd` and press Enter
3. Navigate to project directory: `cd "C:\Templet filling"`
4. Run: `npm run install:all`

### Solution 2: Bypass Policy in PowerShell (Current Session Only)
Run this command first in PowerShell:
```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
```
Then run your npm commands normally.

### Solution 3: Use PowerShell with Bypass Flag
Prefix your npm commands with:
```powershell
powershell -ExecutionPolicy Bypass -Command "npm install"
```

### Solution 4: Change Policy Permanently (Requires Admin)
1. Open PowerShell as Administrator (Right-click → Run as Administrator)
2. Run: `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`
3. Type `Y` when prompted
4. Now npm will work in all PowerShell sessions

## Quick Install Commands

**Using Command Prompt (cmd.exe):**
```cmd
cd "C:\Templet filling"
npm run install:all
```

**Using PowerShell (with bypass):**
```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
npm run install:all
```

**Or install manually:**
```powershell
cd backend
npm install
cd ../frontend
npm install
```

