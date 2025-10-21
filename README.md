# Health AI Assistant

An AI-powered health symptom analyzer and appointment scheduler built on Cloudflare Workers.

## Features

- AI-powered symptom analysis using Workers AI
- Smart appointment scheduling
- Patient history tracking
- Real-time chat interface

## Prerequisites

- Cloudflare account with Workers AI enabled
- Node.js 18+ installed
- Wrangler CLI installed

## Setup and Running

### Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start development server**:
   ```bash
   npm run dev
   ```
   The server will start and show a URL like `http://localhost:8787` in the terminal output.

3. **Access the application**:
   - Open the URL shown in the terminal output
   - If the port changes, use the URL that Wrangler displays

### Production Deployment

1. **Deploy to Cloudflare**:
   ```bash
   npm run deploy
   ```

2. **Access your deployed application**:
   - Live URL: https://health-ai-assistant.siddharthyadav555.workers.dev

## API Testing

### Live Deployment Testing

**Symptom Analysis**:
```bash
curl -X POST https://health-ai-assistant.siddharthyadav555.workers.dev/api/analyze-symptoms \
  -H "Content-Type: application/json" \
  -d '{"symptoms": "I have a headache and fever", "patientId": "test-patient"}'
```

**Appointment Scheduling**:
```bash
curl -X POST https://health-ai-assistant.siddharthyadav555.workers.dev/api/schedule-appointment \
  -H "Content-Type: application/json" \
  -d '{"patientId": "test-patient", "preferredDate": "2025-10-25", "urgency": "medium"}'
```

**Patient History**:
```bash
curl "https://health-ai-assistant.siddharthyadav555.workers.dev/api/patient-history?patientId=test-patient"
```

### Local Development Testing

Replace `YOUR_LOCALHOST_URL` with the actual URL shown when you run `npm run dev`:

**Symptom Analysis**:
```bash
curl -X POST YOUR_LOCALHOST_URL/api/analyze-symptoms \
  -H "Content-Type: application/json" \
  -d '{"symptoms": "I have a headache and fever", "patientId": "test-patient"}'
```

**Appointment Scheduling**:
```bash
curl -X POST YOUR_LOCALHOST_URL/api/schedule-appointment \
  -H "Content-Type: application/json" \
  -d '{"patientId": "test-patient", "preferredDate": "2025-10-25", "urgency": "medium"}'
```

**Patient History**:
```bash
curl "YOUR_LOCALHOST_URL/api/patient-history?patientId=test-patient"
```

## Project Structure

```
cf_ai_health_assistant/
├── src/
│   ├── index.ts                    # Main Worker
│   └── durable-objects/
│       └── PatientSession.ts       # Patient state management
├── wrangler.toml                   # Cloudflare configuration
├── package.json                    # Dependencies
├── README.md                       # This file
└── PROMPTS.md                      # AI prompts used
```

## Safety Notice

⚠️ **Important**: This application is for educational purposes only. It should not be used as a substitute for professional medical advice, diagnosis, or treatment. Always consult with qualified healthcare professionals for medical concerns.

## License

MIT License