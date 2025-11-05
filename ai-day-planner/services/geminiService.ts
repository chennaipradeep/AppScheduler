import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { Activity } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const suggestTaskGrouping = async (tasks: Activity[]): Promise<string> => {
  const model = 'gemini-2.5-pro';
  const simplifiedTasks = tasks.map(t => ({ 
    title: t.title, 
    description: t.description, 
    duration: t.duration,
    priority: t.priority,
    deadline: t.deadline 
  }));
  
  const prompt = `
    You are a productivity expert. I have the following list of unallocated tasks.
    Analyze them and suggest logical groupings to help me be more efficient.
    For each group, provide a name and a brief rationale for why these tasks belong together.
    Consider context, estimated duration, priority, and upcoming deadlines.
    Present your suggestions in a clear, easy-to-read markdown format.

    Here are my tasks:
    ${JSON.stringify(simplifiedTasks, null, 2)}
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error('Error suggesting task grouping:', error);
    return 'Sorry, I had trouble generating suggestions. Please try again.';
  }
};

export const suggestSchedule = async (unallocatedTasks: Activity[], busySlots: {start: string, end: string}[]) => {
  const model = 'gemini-2.5-pro';
  const simplifiedTasks = unallocatedTasks.map(t => ({ 
    id: t.id,
    title: t.title,
    duration: t.duration,
    priority: t.priority,
    deadline: t.deadline
  }));

  const prompt = `You are a master scheduler. Your task is to intelligently schedule a list of unallocated tasks into a user's day, considering their existing appointments.

Here is the user's schedule for today, with their busy time slots:
${JSON.stringify(busySlots)}

Here is the list of tasks that need to be scheduled. They have titles, estimated durations in minutes, priorities, and some may have deadlines.
${JSON.stringify(simplifiedTasks)}

Your goal is to find the optimal start time for each task.
- Avoid scheduling over existing busy slots.
- Respect task deadlines if they are for today.
- Prioritize tasks with higher priority ('high' > 'medium' > 'low').
- Leave at least a 5-10 minute buffer between consecutive tasks if possible.
- The user's day is generally from 08:00 to 22:00.

Provide your output ONLY as a JSON array of objects. Each object must have the following structure:
{
  "id": "task_id_from_the_input",
  "suggestedStartTime": "HH:mm",
  "rationale": "A brief explanation for your scheduling decision."
}
If a task cannot be scheduled, omit it from the output. Only return the JSON array, with no other text or markdown formatting.`;

  try {
     const response = await ai.models.generateContent({
       model,
       contents: prompt,
       config: {
         responseMimeType: "application/json",
         responseSchema: {
           type: Type.ARRAY,
           items: {
             type: Type.OBJECT,
             properties: {
               id: { type: Type.STRING },
               suggestedStartTime: { type: Type.STRING },
               rationale: { type: Type.STRING },
             },
             required: ["id", "suggestedStartTime", "rationale"],
           }
         }
       }
     });
    const text = response.text.trim();
    // Sometimes the model might wrap the JSON in markdown backticks
    const cleanText = text.replace(/^```json\s*|```$/g, '');
    return JSON.parse(cleanText);
  } catch (error) {
    console.error('Error suggesting schedule:', error);
    return [];
  }
}

export const getChatResponse = async (history: { role: 'user' | 'model'; parts: { text: string }[] }[], newMessage: string): Promise<string> => {
  const model = 'gemini-2.5-flash';
  
  const chat = ai.chats.create({
    model: model,
    history: history,
    config: {
      systemInstruction: 'You are a helpful and encouraging productivity assistant integrated into a day planner app. Keep your responses concise and motivating.'
    }
  });

  try {
    const response = await chat.sendMessage({ message: newMessage });
    return response.text;
  } catch (error) {
    console.error('Error getting chat response:', error);
    return 'My circuits are a little busy right now. Please try again in a moment.';
  }
};
