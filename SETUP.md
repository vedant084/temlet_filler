# Setup Instructions

## Quick Start

1. **Install all dependencies:**
   ```bash
   npm run install:all
   ```

2. **Configure environment variables:**
   
   Create a `.env` file in the `backend` directory:
   ```env
   PORT=3001
   MISTRAL_API_KEY=your_mistral_api_key_here
   MISTRAL_API_URL=https://api.mistral.ai/v1/chat/completions
   NODE_ENV=development
   ```
   
   **Note:** You need to get your Mistral API key from https://console.mistral.ai/

3. **Start the development servers:**
   ```bash
   npm run dev
   ```
   
   This will start:
   - Backend server on http://localhost:3001
   - Frontend app on http://localhost:3000

## Manual Setup

If you prefer to run servers separately:

**Terminal 1 - Backend:**
```bash
cd backend
npm install
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm install
npm start
```

## Mistral API Configuration

The application uses Mistral API for entity extraction. Make sure you:

1. Sign up at https://console.mistral.ai/
2. Get your API key
3. Add it to `backend/.env` as `MISTRAL_API_KEY`

**Model Note:** The code uses `mistral-tiny` model. You can change this in `backend/src/mistral.ts` if you want to use a different model:
- `mistral-tiny` (fastest, cheapest)
- `mistral-small` (better quality)
- `mistral-medium` (best quality)

## Troubleshooting

### PowerShell Execution Policy Error
If you see an error like "running scripts is disabled on this system" when running npm commands in PowerShell, you have several options:

**Option 1: Use Command Prompt (Easiest)**
- Open Command Prompt (cmd.exe) instead of PowerShell
- Run your npm commands there

**Option 2: Bypass Policy for Current Session (PowerShell)**
Run this command in PowerShell (no admin needed):
```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
```
Then run your npm commands. This only affects the current PowerShell session.

**Option 3: Change Execution Policy Permanently (Requires Admin)**
Open PowerShell as Administrator and run:
```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
```
This allows local scripts to run but requires downloaded scripts to be signed.

**Option 4: Use npx directly**
Instead of `npm run install:all`, you can install manually:
```bash
cd backend && npm install && cd ../frontend && npm install
```

### Port Already in Use
If port 3000 or 3001 is already in use:
- Backend: Change `PORT` in `backend/.env`
- Frontend: Set `PORT=3002` in `frontend/.env` (create if needed)

### API Errors
- Verify your Mistral API key is correct
- Check your API quota/limits
- Ensure you have internet connectivity

### PDF Generation Issues
- Ensure `backend/pdfs/` directory exists (created automatically)
- Check file permissions
- The app uses `vakalatnama.pdf` template from the root directory
- If template coordinates don't match, see `backend/TEMPLATE_COORDINATES.md` for adjustment instructions

## Production Build

To build for production:

```bash
npm run build
```

Then start the backend:
```bash
cd backend
npm start
```

Serve the frontend build from `frontend/build/` using a static file server or hosting service.

