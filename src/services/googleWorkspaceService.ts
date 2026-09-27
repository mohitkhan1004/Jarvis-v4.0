// Client-side helper service for Google Drive, Gmail, and Calendar APIs

// ==================== GOOGLE DRIVE ====================
export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  thumbnailLink?: string;
  modifiedTime?: string;
  size?: string;
}

export const fetchDriveFiles = async (token: string, query?: string): Promise<DriveItem[]> => {
  let q = "trashed=false";
  if (query && query.trim()) {
    const escaped = query.replace(/'/g, "\\'");
    q += ` and (name contains '${escaped}')`;
  }
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,webViewLink,thumbnailLink,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=25`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch Google Drive files (${res.status})`);
  }
  const data = await res.json();
  return data.files || [];
};

// ==================== GMAIL ====================
export interface GmailMessageItem {
  id: string;
  threadId: string;
  snippet?: string;
  subject?: string;
  from?: string;
  date?: string;
}

export const fetchRecentEmails = async (token: string, maxResults = 10): Promise<GmailMessageItem[]> => {
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=in:inbox`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch Gmail messages (${res.status})`);
  }
  const data = await res.json();
  const messages = data.messages || [];

  const detailedMessages: GmailMessageItem[] = [];
  for (const m of messages.slice(0, 5)) {
    try {
      const msgRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (msgRes.ok) {
        const msgData = await msgRes.json();
        const headers = msgData.payload?.headers || [];
        const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject');
        const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from');
        const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date');
        detailedMessages.push({
          id: m.id,
          threadId: m.threadId,
          snippet: msgData.snippet,
          subject: subjectHeader?.value || '(No Subject)',
          from: fromHeader?.value || 'Unknown Sender',
          date: dateHeader?.value || ''
        });
      }
    } catch (_) {}
  }
  return detailedMessages;
};

export const sendGmailMessage = async (token: string, to: string, subject: string, bodyText: string): Promise<any> => {
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const messageParts = [
    `To: ${to}`,
    'Content-Type: text/plain; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: ${utf8Subject}`,
    '',
    bodyText
  ];
  const message = messageParts.join('\n');
  const encodedMessage = btoa(unescape(encodeURIComponent(message)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw: encodedMessage })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to send email (${res.status})`);
  }
  return await res.json();
};

// ==================== GOOGLE CALENDAR ====================
export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
  location?: string;
}

export const fetchCalendarEvents = async (token: string, maxResults = 15): Promise<CalendarEventItem[]> => {
  const now = new Date().toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(now)}&singleEvents=true&orderBy=startTime&maxResults=${maxResults}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch Calendar events (${res.status})`);
  }
  const data = await res.json();
  return data.items || [];
};

export const createCalendarEvent = async (
  token: string,
  event: { summary: string; description?: string; startTime: string; endTime: string; location?: string }
): Promise<CalendarEventItem> => {
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description || '',
      location: event.location || '',
      start: { dateTime: new Date(event.startTime).toISOString() },
      end: { dateTime: new Date(event.endTime).toISOString() }
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create Calendar event (${res.status})`);
  }
  return await res.json();
};
