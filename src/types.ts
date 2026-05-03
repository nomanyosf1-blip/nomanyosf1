export interface SupportTicket {
  id: string;
  userId: string;
  username: string;
  channelId: string;
  subject: string;
  status: 'waiting' | 'in-progress' | 'resolved';
  type: 'text' | 'voice';
  createdAt: number;
  updatedAt: number;
}

export interface ServerToClientEvents {
  ticketCreated: (ticket: SupportTicket) => void;
  ticketUpdated: (ticket: SupportTicket) => void;
}

export interface ClientToServerEvents {
  resolveTicket: (ticketId: string) => void;
  claimTicket: (ticketId: string) => void;
}
