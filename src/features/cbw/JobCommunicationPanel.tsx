import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { fetchJobMessages, sendJobMessage, type JobMessageRecord } from '../../lib/v2Api';
import { formatDateTime } from '../../lib/format';
import { useAutosaveDraft } from '../../lib/offlineSync';
import { emailNoticeSuffix, notifyCustomerStep } from '../../lib/emailApi';

interface JobCommunicationPanelProps {
  jobId: string;
  jobNumber: string;
  boeNumber?: string;
}

export const JobCommunicationPanel: React.FC<JobCommunicationPanelProps> = ({
  jobId,
  jobNumber,
  boeNumber,
}) => {
  const { currentUser } = useAuth();
  const [messages, setMessages] = useState<JobMessageRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { value: draft, setValue: setDraft, clearDraft } = useAutosaveDraft<string>(
    `msg:${jobId}`,
    ''
  );

  const load = useCallback(async () => {
    const rows = await fetchJobMessages(jobId);
    setMessages(rows);
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !currentUser) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const bodyText = draft.trim();
    try {
      await sendJobMessage({
        jobId,
        senderId: currentUser.id,
        senderName: currentUser.full_name,
        senderRole: currentUser.role,
        message: bodyText,
      });
      clearDraft();
      setDraft('');
      await load();
      if (currentUser.role !== 'customer') {
        const emailRes = await notifyCustomerStep(
          { id: jobId, jobNumber, boeNumber: boeNumber || jobNumber },
          'New Message from Gorod Desk',
          `${currentUser.full_name}: "${bodyText}"`
        );
        setNotice(`Message sent.${emailNoticeSuffix(emailRes, 'Customer')}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-4">
      <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-2">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#191919]">
          <MessageSquare className="h-3.5 w-3.5 text-[#852929]" />
          Customer &amp; Admin Communication · {jobNumber}
        </h4>
        <span className="text-[10px] text-[#7A7A7A]">Autosaved</span>
      </div>

      <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-xs text-[#7A7A7A]">No messages yet. Start a conversation below.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#191919]">
                  {m.senderName}{' '}
                  <span className="font-normal capitalize text-[#7A7A7A]">
                    ({m.senderRole.replace(/_/g, ' ')})
                  </span>
                </span>
                <span className="text-[10px] text-[#7A7A7A]">{formatDateTime(m.createdAt)}</span>
              </div>
              <p className="mt-1 text-[#191919]">{m.message}</p>
            </div>
          ))
        )}
      </div>

      {notice && <p className="mt-2 text-xs text-emerald-700">{notice}</p>}
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}

      <form onSubmit={(e) => void handleSend(e)} className="mt-3 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message customer / admin team..."
          className="h-8 flex-1 rounded border border-[#C1C1C1] px-2.5 text-xs"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded bg-[#852929] px-3 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Send className="h-3 w-3" />
          Send
        </button>
      </form>
    </div>
  );
};

