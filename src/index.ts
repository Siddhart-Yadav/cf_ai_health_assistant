/**
 * Health AI Assistant - Main Worker Entry Point
 * Handles HTTP requests and WebSocket connections for the health symptom analyzer
 */

import { PatientSession } from './durable-objects/PatientSession';

// Export the Durable Object class
export { PatientSession };

export interface Env {
  AI: Ai;
  PATIENT_SESSION: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    
    // Handle CORS for development
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    // Serve static files
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(getHTML(), {
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // API routes
    if (url.pathname.startsWith('/api/')) {
      return handleAPI(request, env);
    }

    // WebSocket upgrade for real-time chat
    if (url.pathname === '/chat' && request.headers.get('Upgrade') === 'websocket') {
      return handleWebSocket(request, env);
    }

    return new Response('Not Found', { status: 404 });
  },
};

async function handleAPI(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  
  try {
    switch (url.pathname) {
      case '/api/analyze-symptoms':
        return await analyzeSymptoms(request, env);
      case '/api/schedule-appointment':
        return await scheduleAppointment(request, env);
      case '/api/patient-history':
        return await getPatientHistory(request, env);
      default:
        return new Response('API endpoint not found', { status: 404 });
    }
  } catch (error) {
    console.error('API Error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

async function handleWebSocket(request: Request, env: Env): Promise<Response> {
  const { 0: client, 1: server } = new WebSocketPair();
  
  // Get or create patient session
  const sessionId = crypto.randomUUID();
  const patientSession = env.PATIENT_SESSION.get(env.PATIENT_SESSION.idFromName(sessionId));
  
  // Accept the WebSocket connection
  server.accept();
  
  // Handle WebSocket messages
  server.addEventListener('message', async (event) => {
    try {
      const data = JSON.parse(event.data);
      await patientSession.handleMessage(data, server);
    } catch (error) {
      console.error('WebSocket message error:', error);
      server.send(JSON.stringify({ error: 'Failed to process message' }));
    }
  });

  return new Response(null, {
    status: 101,
    webSocket: client,
  });
}

async function analyzeSymptoms(request: Request, env: Env): Promise<Response> {
  const { symptoms, patientId } = await request.json();
  
  try {
    // Use Workers AI to analyze symptoms
    const analysis = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        {
          role: 'system',
          content: `You are a medical AI assistant. Analyze the following symptoms and provide:
          1. Possible conditions (with confidence levels)
          2. Recommended next steps
          3. Urgency level (low, medium, high)
          4. Whether immediate medical attention is needed
          
          Be helpful but always remind users to consult with healthcare professionals.`
        },
        {
          role: 'user',
          content: `Patient symptoms: ${symptoms}`
        }
      ]
    });

    return new Response(JSON.stringify({
      analysis: analysis.response,
      timestamp: new Date().toISOString(),
      patientId
    }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('AI Analysis Error:', error);
    
    // Fallback response when AI is not available
    return new Response(JSON.stringify({
      analysis: `Based on your symptoms: "${symptoms}", I recommend consulting with a healthcare professional for proper evaluation. This is a general response as the AI service is currently unavailable.`,
      urgency: 'medium',
      recommendations: [
        'Consult with a healthcare professional',
        'Monitor symptoms and seek immediate care if they worsen',
        'Keep a symptom diary for your next appointment'
      ],
      timestamp: new Date().toISOString(),
      patientId,
      note: 'AI service temporarily unavailable - using fallback response'
    }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

async function scheduleAppointment(request: Request, env: Env): Promise<Response> {
  const { patientId, preferredDate, urgency } = await request.json();
  
  // In a real implementation, you'd integrate with a calendar system
  // For now, we'll simulate appointment scheduling
  const appointment = {
    id: crypto.randomUUID(),
    patientId,
    scheduledDate: preferredDate,
    urgency,
    status: 'scheduled',
    createdAt: new Date().toISOString()
  };

  return new Response(JSON.stringify(appointment), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function getPatientHistory(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const patientId = url.searchParams.get('patientId');
  
  if (!patientId) {
    return new Response(JSON.stringify({ error: 'Patient ID required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    // Get patient session to retrieve history
    const patientSession = env.PATIENT_SESSION.get(env.PATIENT_SESSION.idFromName(patientId));
    const history = await patientSession.getHistory();

    return new Response(JSON.stringify(history), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Patient History Error:', error);
    
    // Return mock history for testing
    return new Response(JSON.stringify({
      id: patientId,
      symptoms: [],
      appointments: [],
      preferences: {
        preferredTimeSlots: [],
        preferredDoctors: [],
        notificationSettings: {
          email: true,
          sms: false
        }
      },
      createdAt: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
      note: 'Mock data - Durable Object not fully initialized'
    }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

function getHTML(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Health AI Assistant</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            border-radius: 20px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
            color: white;
            padding: 30px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 2.5em;
            font-weight: 300;
        }
        .header p {
            margin: 10px 0 0 0;
            opacity: 0.9;
        }
        .chat-container {
            height: 500px;
            overflow-y: auto;
            padding: 20px;
            background: #f8f9fa;
        }
        .message {
            margin: 15px 0;
            padding: 15px;
            border-radius: 15px;
            max-width: 80%;
        }
        .user-message {
            background: #007bff;
            color: white;
            margin-left: auto;
        }
        .ai-message {
            background: white;
            border: 1px solid #e9ecef;
        }
        .input-container {
            padding: 20px;
            background: white;
            border-top: 1px solid #e9ecef;
        }
        .input-group {
            display: flex;
            gap: 10px;
        }
        input[type="text"] {
            flex: 1;
            padding: 15px;
            border: 2px solid #e9ecef;
            border-radius: 25px;
            font-size: 16px;
            outline: none;
            transition: border-color 0.3s;
        }
        input[type="text"]:focus {
            border-color: #007bff;
        }
        button {
            padding: 15px 30px;
            background: #007bff;
            color: white;
            border: none;
            border-radius: 25px;
            cursor: pointer;
            font-size: 16px;
            transition: background 0.3s;
        }
        button:hover {
            background: #0056b3;
        }
        .symptom-analysis {
            background: #e8f5e8;
            border-left: 4px solid #28a745;
            padding: 15px;
            margin: 10px 0;
        }
        .urgency-high {
            background: #ffe6e6;
            border-left-color: #dc3545;
        }
        .urgency-medium {
            background: #fff3cd;
            border-left-color: #ffc107;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏥 Health AI Assistant</h1>
            <p>Describe your symptoms and get AI-powered health insights</p>
        </div>
        
        <div class="chat-container" id="chatContainer">
            <div class="message ai-message">
                <strong>AI Assistant:</strong> Hello! I'm your health AI assistant. Please describe your symptoms and I'll help analyze them and suggest next steps. Remember, I'm here to assist but always consult with healthcare professionals for medical advice.
            </div>
        </div>
        
        <div class="input-container">
            <div class="input-group">
                <input type="text" id="symptomInput" placeholder="Describe your symptoms..." />
                <button onclick="sendMessage()">Send</button>
            </div>
        </div>
    </div>

    <script>
        const chatContainer = document.getElementById('chatContainer');
        const symptomInput = document.getElementById('symptomInput');
        
        function addMessage(content, isUser = false) {
            const messageDiv = document.createElement('div');
            messageDiv.className = \`message \${isUser ? 'user-message' : 'ai-message'}\`;
            messageDiv.innerHTML = content;
            chatContainer.appendChild(messageDiv);
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }
        
        async function sendMessage() {
            const symptoms = symptomInput.value.trim();
            if (!symptoms) return;
            
            // Add user message
            addMessage(\`<strong>You:</strong> \${symptoms}\`, true);
            symptomInput.value = '';
            
            // Show loading
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'message ai-message';
            loadingDiv.innerHTML = '<strong>AI Assistant:</strong> Analyzing your symptoms...';
            chatContainer.appendChild(loadingDiv);
            chatContainer.scrollTop = chatContainer.scrollHeight;
            
            try {
                // Analyze symptoms
                const response = await fetch('/api/analyze-symptoms', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ symptoms, patientId: 'demo-patient' })
                });
                
                const data = await response.json();
                
                // Remove loading message
                chatContainer.removeChild(loadingDiv);
                
                // Add AI response
                const analysisHTML = \`
                    <div class="symptom-analysis">
                        <h4>🔍 Symptom Analysis</h4>
                        <p>\${data.analysis}</p>
                        <p><small>Analysis completed at \${new Date(data.timestamp).toLocaleString()}</small></p>
                    </div>
                \`;
                addMessage(\`<strong>AI Assistant:</strong> \${analysisHTML}\`);
                
            } catch (error) {
                chatContainer.removeChild(loadingDiv);
                addMessage('<strong>AI Assistant:</strong> Sorry, I encountered an error. Please try again.');
            }
        }
        
        // Allow Enter key to send message
        symptomInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    </script>
</body>
</html>`;
}
