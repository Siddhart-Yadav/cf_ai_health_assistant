/**
 * Patient Session Durable Object
 * Manages patient state, symptom history, and appointment scheduling
 */

export interface PatientData {
  id: string;
  symptoms: SymptomEntry[];
  appointments: Appointment[];
  preferences: PatientPreferences;
  createdAt: string;
  lastUpdated: string;
}

export interface SymptomEntry {
  id: string;
  symptoms: string;
  analysis: string;
  urgency: 'low' | 'medium' | 'high';
  timestamp: string;
  recommendations: string[];
}

export interface Appointment {
  id: string;
  scheduledDate: string;
  urgency: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes?: string;
}

export interface PatientPreferences {
  preferredTimeSlots: string[];
  preferredDoctors: string[];
  notificationSettings: {
    email: boolean;
    sms: boolean;
  };
}

import { DurableObject } from "cloudflare:workers";

export class PatientSession extends DurableObject {
  private patientData: PatientData | null = null;

  constructor(ctx: DurableObjectState, env: any) {
    super(ctx, env);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    
    switch (url.pathname) {
      case '/history':
        return new Response(JSON.stringify(await this.getHistory()));
      case '/symptoms':
        return new Response(JSON.stringify(await this.getSymptoms()));
      case '/appointments':
        return new Response(JSON.stringify(await this.getAppointments()));
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  async handleMessage(data: any, websocket: WebSocket): Promise<void> {
    try {
      switch (data.type) {
        case 'analyze_symptoms':
          await this.analyzeSymptoms(data.symptoms, websocket);
          break;
        case 'schedule_appointment':
          await this.scheduleAppointment(data.appointment, websocket);
          break;
        case 'get_history':
          await this.sendHistory(websocket);
          break;
        default:
          websocket.send(JSON.stringify({ error: 'Unknown message type' }));
      }
    } catch (error) {
      console.error('Error handling message:', error);
      websocket.send(JSON.stringify({ error: 'Failed to process message' }));
    }
  }

  async analyzeSymptoms(symptoms: string, websocket: WebSocket): Promise<void> {
    // Create symptom entry
    const symptomEntry: SymptomEntry = {
      id: crypto.randomUUID(),
      symptoms,
      analysis: '', // Will be filled by AI analysis
      urgency: 'low', // Will be determined by AI
      timestamp: new Date().toISOString(),
      recommendations: []
    };

    // Store in patient data
    await this.addSymptomEntry(symptomEntry);

    // Send response
    websocket.send(JSON.stringify({
      type: 'symptom_analysis',
      data: symptomEntry
    }));
  }

  async scheduleAppointment(appointmentData: any, websocket: WebSocket): Promise<void> {
    const appointment: Appointment = {
      id: crypto.randomUUID(),
      scheduledDate: appointmentData.date,
      urgency: appointmentData.urgency,
      status: 'scheduled',
      notes: appointmentData.notes
    };

    await this.addAppointment(appointment);

    websocket.send(JSON.stringify({
      type: 'appointment_scheduled',
      data: appointment
    }));
  }

  async sendHistory(websocket: WebSocket): Promise<void> {
    const history = await this.getHistory();
    websocket.send(JSON.stringify({
      type: 'patient_history',
      data: history
    }));
  }

  async getHistory(): Promise<PatientData> {
    if (!this.patientData) {
      this.patientData = await this.ctx.storage.get<PatientData>('patientData');
      if (!this.patientData) {
        this.patientData = {
          id: crypto.randomUUID(),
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
          lastUpdated: new Date().toISOString()
        };
        await this.savePatientData();
      }
    }
    return this.patientData;
  }

  async getSymptoms(): Promise<SymptomEntry[]> {
    const patientData = await this.getHistory();
    return patientData.symptoms;
  }

  async getAppointments(): Promise<Appointment[]> {
    const patientData = await this.getHistory();
    return patientData.appointments;
  }

  async addSymptomEntry(symptomEntry: SymptomEntry): Promise<void> {
    const patientData = await this.getHistory();
    patientData.symptoms.push(symptomEntry);
    patientData.lastUpdated = new Date().toISOString();
    await this.savePatientData();
  }

  async addAppointment(appointment: Appointment): Promise<void> {
    const patientData = await this.getHistory();
    patientData.appointments.push(appointment);
    patientData.lastUpdated = new Date().toISOString();
    await this.savePatientData();
  }

  private async savePatientData(): Promise<void> {
    if (this.patientData) {
      await this.ctx.storage.put('patientData', this.patientData);
    }
  }

  // Schedule methods for appointment reminders
  async scheduleReminder(appointmentId: string, reminderTime: string): Promise<void> {
    // In a real implementation, this would schedule a reminder
    console.log(`Scheduling reminder for appointment ${appointmentId} at ${reminderTime}`);
  }

  // Pattern analysis for health insights
  async analyzePatterns(): Promise<any> {
    const patientData = await this.getHistory();
    const symptoms = patientData.symptoms;
    
    if (symptoms.length < 2) {
      return { message: 'Not enough data for pattern analysis' };
    }

    // Simple pattern analysis
    const urgencyCounts = symptoms.reduce((acc, symptom) => {
      acc[symptom.urgency] = (acc[symptom.urgency] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalSymptoms: symptoms.length,
      urgencyBreakdown: urgencyCounts,
      mostRecentSymptom: symptoms[symptoms.length - 1],
      recommendations: this.generateRecommendations(symptoms)
    };
  }

  private generateRecommendations(symptoms: SymptomEntry[]): string[] {
    const recommendations = [];
    
    const highUrgencyCount = symptoms.filter(s => s.urgency === 'high').length;
    if (highUrgencyCount > 0) {
      recommendations.push('Consider scheduling an urgent appointment due to high-urgency symptoms');
    }
    
    if (symptoms.length > 5) {
      recommendations.push('You have multiple symptom entries. Consider discussing patterns with your healthcare provider');
    }
    
    return recommendations;
  }
}
