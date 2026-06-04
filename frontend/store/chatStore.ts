import { create } from 'zustand';

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

export type ChatHistory = {
  role: "user" | "model";
  parts: [{ text: string }];
};

interface ChatState {
  messages: Message[];
  chatHistory: ChatHistory[];
  hasStarted: boolean;
  setMessages: (messages: Message[] | ((prev: Message[]) => Message[])) => void;
  setChatHistory: (history: ChatHistory[] | ((prev: ChatHistory[]) => ChatHistory[])) => void;
  setHasStarted: (started: boolean) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  chatHistory: [],
  hasStarted: false,
  setMessages: (update) => set((state) => ({ 
    messages: typeof update === 'function' ? update(state.messages) : update 
  })),
  setChatHistory: (update) => set((state) => ({ 
    chatHistory: typeof update === 'function' ? update(state.chatHistory) : update 
  })),
  setHasStarted: (started) => set({ hasStarted: started })
}));
